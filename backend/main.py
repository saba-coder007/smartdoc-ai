import io
import json
import os
import sqlite3
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from pypdf import PdfReader

# ==========================================
# 1. Configuration & Paths
# ==========================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
FRONTEND_DIR = os.path.join(PROJECT_ROOT, "frontend")
DB_PATH = os.getenv("SMARTDOC_DB_PATH") or os.path.join(BASE_DIR, "smartdoc.db")

load_dotenv(os.path.join(BASE_DIR, ".env"))
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
DEFAULT_MODEL = "gemini-3.5-flash-lite"
MODEL_NAME = (os.getenv("GEMINI_MODEL") or DEFAULT_MODEL).strip()

# Backup models, tried in order when the main model is overloaded ("high demand"),
# rate-limited or unavailable. Example .env line:
#   GEMINI_FALLBACK_MODELS=model-two,model-three
FALLBACK_MODELS = [m.strip() for m in os.getenv("GEMINI_FALLBACK_MODELS", "").split(",") if m.strip()]
MODEL_CHAIN = list(dict.fromkeys([MODEL_NAME, *FALLBACK_MODELS]))
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB, matches the limit shown in the UI

client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None

app = FastAPI(title="SmartDoc AI", version="2.0.0")

# The frontend is served by this same app, so only local origins need access.
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:8000,http://127.0.0.1:8000").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if os.path.isdir(FRONTEND_DIR):
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


def get_gemini_client() -> genai.Client:
    if client is None:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is missing in your .env file.",
        )
    return client


# Errors that mean "this model can't answer right now, try the next one".
_RETRYABLE_CODES = {404, 429, 500, 503, 504}
_RETRYABLE_TEXT = ("unavailable", "overloaded", "high demand", "resource_exhausted", "not found", "deadline")


def _is_retryable(error: Exception) -> bool:
    code = getattr(error, "code", None) or getattr(error, "status_code", None)
    if isinstance(code, int) and code in _RETRYABLE_CODES:
        return True
    message = str(error).lower()
    return any(word in message for word in _RETRYABLE_TEXT)


def generate_with_fallback(ai_client: genai.Client, contents, config):
    """Call Gemini with MODEL_NAME, then each fallback model if it is busy or unavailable."""
    last_error: Optional[Exception] = None
    for model in MODEL_CHAIN:
        try:
            return ai_client.models.generate_content(model=model, contents=contents, config=config)
        except Exception as e:
            last_error = e
            if not _is_retryable(e):
                raise
            print(f"[SmartDoc] Model '{model}' failed ({e}); trying next model...")
    raise last_error if last_error else RuntimeError("No Gemini model configured.")


# ==========================================
# 2. SQLite Database (Documents & Chats)
# ==========================================

def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                pages_count INTEGER NOT NULL,
                size_label TEXT DEFAULT '',
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS chats (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                subject TEXT DEFAULT '',
                doc_id TEXT DEFAULT '',
                doc_name TEXT DEFAULT '',
                messages TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)
        try:
            conn.execute("ALTER TABLE chats ADD COLUMN doc_id TEXT DEFAULT ''")
        except sqlite3.OperationalError:
            pass
        conn.commit()


init_db()


def save_document_to_db(
    doc_id: str,
    user_id: str,
    filename: str,
    pages_count: int,
    content: str,
    size_bytes: int = 0,
) -> str:
    if size_bytes >= 1024 * 1024:
        size_label = f"{size_bytes / (1024 * 1024):.1f} MB"
    elif size_bytes > 0:
        size_label = f"{max(1, size_bytes // 1024)} KB"
    else:
        size_label = "PDF"

    now = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO documents (id, user_id, filename, pages_count, size_label, content, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                filename = excluded.filename,
                pages_count = excluded.pages_count,
                size_label = excluded.size_label,
                content = excluded.content
            """,
            (doc_id, user_id or "guest", filename, pages_count, size_label, content, now),
        )
        conn.commit()
    return size_label


def get_document_from_db(doc_id: Optional[str], user_id: Optional[str] = None):
    """Return a document row, but only if it belongs to user_id (when given)."""
    if not doc_id:
        return None
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            """
            SELECT id, user_id, filename, pages_count, size_label, content
            FROM documents
            WHERE id = ?
            """,
            (doc_id,),
        ).fetchone()
    if not row:
        return None
    if user_id is not None and row["user_id"] != (user_id or "guest"):
        return None
    return dict(row)


def build_source_context(doc_id: Optional[str], fallback_topic: str = "", user_id: str = "guest"):
    doc = get_document_from_db(doc_id, user_id)
    if doc:
        trimmed_text = doc["content"][:120000]
        return doc["filename"], trimmed_text, True
    topic = (fallback_topic or "").strip() or "General Study"
    return topic, "", False


# ==========================================
# 3. Pydantic Models
# ==========================================

class GoogleAuthRequest(BaseModel):
    access_token: str


class HistoryItem(BaseModel):
    role: str
    text: str


class ChatRequest(BaseModel):
    user_id: str = "guest"
    doc_id: Optional[str] = None
    subject: Optional[str] = "General Study / Any Subject"
    question: str
    history: List[HistoryItem] = Field(default_factory=list)


class QuizRequest(BaseModel):
    user_id: str = "guest"
    doc_id: Optional[str] = None
    topic: Optional[str] = ""
    num_questions: int = 5
    difficulty: str = "medium"
    format: str = "MCQ"  # "MCQ" = only 4-option questions, "Mixed" = MCQ + True/False
    language: str = "English"


class QuizQuestionSchema(BaseModel):
    question: str
    options: List[str]
    correct_index: int
    explanation: str


class QuizResponseSchema(BaseModel):
    questions: List[QuizQuestionSchema]


class FlashcardsRequest(BaseModel):
    user_id: str = "guest"
    doc_id: Optional[str] = None
    topic: Optional[str] = ""
    num_cards: int = 8
    language: str = "English"


class FlashcardSchema(BaseModel):
    front: str
    back: str
    hint: str


class FlashcardsResponseSchema(BaseModel):
    cards: List[FlashcardSchema]


class StudyTechniqueRequest(BaseModel):
    user_id: str = "guest"
    doc_id: Optional[str] = None
    technique: str = "feynman"
    topic: Optional[str] = ""
    user_input: Optional[str] = ""
    history: List[HistoryItem] = Field(default_factory=list)
    language: str = "English"


class ChatMessageItem(BaseModel):
    role: str
    text: str
    source: Optional[str] = ""


class SaveChatRequest(BaseModel):
    chat_id: Optional[str] = None
    user_id: str = "guest"
    title: str
    subject: Optional[str] = ""
    doc_id: Optional[str] = ""
    doc_name: Optional[str] = ""
    messages: List[ChatMessageItem]


# ==========================================
# 4. Google OAuth Endpoints
# ==========================================

@app.get("/auth/config")
def get_auth_config():
    return {
        "google_client_id": os.getenv("GOOGLE_CLIENT_ID", "").strip()
    }


@app.post("/auth/google")
def verify_google_login(payload: GoogleAuthRequest):
    if not payload.access_token.strip():
        raise HTTPException(status_code=400, detail="Invalid access token.")

    req = urllib.request.Request(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        headers={"Authorization": f"Bearer {payload.access_token.strip()}"},
    )

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            user_info = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError:
        raise HTTPException(status_code=401, detail="Google authentication could not be verified.")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Google server connection error: {str(e)}")

    if not user_info.get("email"):
        raise HTTPException(status_code=401, detail="Google account email not found.")

    return {
        "sub": user_info.get("sub", ""),
        "name": user_info.get("name", user_info["email"].split("@")[0]),
        "email": user_info["email"],
        "picture": user_info.get("picture", ""),
    }


# ==========================================
# 5. Saved Documents & Chats Endpoints
# ==========================================

@app.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...), user_id: str = "guest"):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a valid PDF file.")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="The uploaded PDF file is empty.")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="PDF is too large. The maximum size is 50 MB.")

    try:
        reader = PdfReader(io.BytesIO(contents))
        pages_count = len(reader.pages)
        page_texts = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                page_texts.append(f"[Page {idx}]\n{text}")
        extracted_text = "\n\n".join(page_texts)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read PDF: {str(e)}")

    if not extracted_text.strip():
        raise HTTPException(
            status_code=400,
            detail="No selectable text could be extracted from this PDF (it may be a scanned image).",
        )

    doc_id = uuid.uuid4().hex[:12]
    size_label = save_document_to_db(
        doc_id=doc_id,
        user_id=user_id,
        filename=file.filename,
        pages_count=pages_count,
        content=extracted_text,
        size_bytes=len(contents),
    )

    return {
        "doc_id": doc_id,
        "filename": file.filename,
        "pages_count": pages_count,
        "size_label": size_label,
    }


@app.get("/documents")
def list_documents(user_id: str = "guest"):
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT id, filename, pages_count, size_label, created_at
            FROM documents
            WHERE user_id = ?
            ORDER BY created_at DESC
            """,
            (user_id,),
        ).fetchall()
    return {
        "documents": [
            {
                "id": r["id"],
                "name": r["filename"],
                "pages": r["pages_count"],
                "size": r["size_label"] or "PDF",
            }
            for r in rows
        ]
    }


@app.delete("/documents/{doc_id}")
def delete_document(doc_id: str, user_id: str = "guest"):
    user_id = user_id or "guest"
    with sqlite3.connect(DB_PATH) as conn:
        cur = conn.execute(
            "DELETE FROM documents WHERE id = ? AND user_id = ?",
            (doc_id, user_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Document not found.")
        # Saved chats keep their messages but no longer point at the deleted PDF.
        conn.execute(
            "UPDATE chats SET doc_id = '', doc_name = '' WHERE doc_id = ? AND user_id = ?",
            (doc_id, user_id),
        )
        conn.commit()
    return {"deleted": True}


@app.get("/chats")
def list_chats(user_id: str = "guest"):
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT id, title, subject, doc_id, doc_name, updated_at
            FROM chats
            WHERE user_id = ?
            ORDER BY updated_at DESC
            """,
            (user_id,),
        ).fetchall()
    return {"chats": [dict(row) for row in rows]}


@app.get("/chats/{chat_id}")
def get_chat(chat_id: str, user_id: str = "guest"):
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            """
            SELECT id, title, subject, doc_id, doc_name, messages, updated_at
            FROM chats
            WHERE id = ? AND user_id = ?
            """,
            (chat_id, user_id),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Chat not found.")

    data = dict(row)
    data["messages"] = json.loads(data["messages"])
    data["document"] = None

    if data.get("doc_id"):
        doc = get_document_from_db(data["doc_id"], user_id)
        if doc:
            data["document"] = {
                "id": doc["id"],
                "name": doc["filename"],
                "pages": doc["pages_count"],
                "size": doc["size_label"] or "PDF",
            }

    return data


@app.post("/chats/save")
def save_chat(payload: SaveChatRequest):
    chat_id = payload.chat_id or uuid.uuid4().hex[:12]
    now = datetime.now(timezone.utc).isoformat()
    user_id = payload.user_id or "guest"

    doc_id = payload.doc_id or ""
    doc_name = payload.doc_name or ""
    if doc_id and not get_document_from_db(doc_id, user_id):
        doc_id, doc_name = "", ""

    with sqlite3.connect(DB_PATH) as conn:
        owner = conn.execute("SELECT user_id FROM chats WHERE id = ?", (chat_id,)).fetchone()
    if owner and owner[0] != user_id:
        raise HTTPException(status_code=404, detail="Chat not found.")
    messages_list = [
        m.model_dump() if hasattr(m, "model_dump") else m.dict()
        for m in payload.messages
    ]
    messages_json = json.dumps(messages_list, ensure_ascii=False)

    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO chats (id, user_id, title, subject, doc_id, doc_name, messages, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                subject = excluded.subject,
                doc_id = excluded.doc_id,
                doc_name = excluded.doc_name,
                messages = excluded.messages,
                updated_at = excluded.updated_at
            """,
            (
                chat_id,
                user_id,
                payload.title.strip() or "New Chat",
                payload.subject or "",
                doc_id,
                doc_name,
                messages_json,
                now,
            ),
        )
        conn.commit()

    return {"id": chat_id, "title": payload.title.strip() or "New Chat", "updated_at": now}


@app.delete("/chats/{chat_id}")
def delete_chat(chat_id: str, user_id: str = "guest"):
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "DELETE FROM chats WHERE id = ? AND user_id = ?",
            (chat_id, user_id),
        )
        conn.commit()
    return {"deleted": True}


# ==========================================
# 6. Core AI Study Endpoints
# ==========================================

@app.get("/")
def serve_frontend():
    index_path = os.path.join(FRONTEND_DIR, "index.html")
    if not os.path.exists(index_path):
        raise HTTPException(status_code=404, detail="frontend/index.html not found.")
    return FileResponse(index_path)


@app.get("/health")
def health_check():
    return {"status": "ok", "models": MODEL_CHAIN, "gemini_configured": client is not None}


@app.post("/chat")
def chat_with_tutor(req: ChatRequest):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    ai_client = get_gemini_client()
    source_name, doc_text, has_doc = build_source_context(req.doc_id, req.subject or "General Study", req.user_id)

    if has_doc:
        system_instruction = (
            "You are SmartDoc Tutor, a clear, encouraging academic tutor. "
            "Ground your answers primarily in the provided PDF document, citing page numbers like [Page X] when relevant. "
            "If the user asks something outside the PDF, mention that briefly and still help accurately. "
            "Always reply in the same language the student uses (Georgian or English). "
            "Use clean formatting with short paragraphs, bold key terms, and bullet points where helpful.\n\n"
            f"--- DOCUMENT ({source_name}) ---\n{doc_text}"
        )
    else:
        system_instruction = (
            f"You are SmartDoc Tutor, a clear, encouraging academic tutor helping a student study: {source_name}. "
            "Always reply in the same language the student uses (Georgian or English). "
            "Use clean formatting with short paragraphs, bold key terms, and bullet points where helpful."
        )

    contents: List[types.Content] = []
    for item in req.history[-16:]:
        if item.text and item.text.strip():
            role = "model" if item.role == "model" else "user"
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=item.text)]))
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=req.question.strip())]))

    try:
        response = generate_with_fallback(
            ai_client,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.4,
            ),
        )
        answer = (response.text or "").strip()
        if not answer:
            raise ValueError("Empty response from Gemini.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {str(e)}")

    return {"answer": answer, "source": source_name}


def _quiz_format_rules(quiz_format: str, language: str) -> str:
    if (quiz_format or "").strip().lower() == "mixed":
        return (
            "Mix two question types (roughly half each): "
            "(1) multiple-choice questions with exactly 4 distinct options, and "
            f"(2) True/False statements with exactly 2 options: the words for 'True' and 'False' in {language}, "
            "in that order. Every question needs a valid 0-based correct_index for its own options list "
            "and a concise, helpful explanation."
        )
    return (
        "Each question must have exactly 4 distinct options, a valid 0-based correct_index (0, 1, 2, or 3), "
        "and a concise, helpful explanation."
    )


def _clean_quiz_questions(questions: list) -> list:
    """Drop malformed questions so the frontend never receives a broken one."""
    cleaned = []
    for q in questions:
        options = [str(o).strip() for o in (q.get("options") or []) if str(o).strip()]
        idx = q.get("correct_index")
        if not str(q.get("question", "")).strip():
            continue
        if len(options) not in (2, 4) or not isinstance(idx, int) or not 0 <= idx < len(options):
            continue
        cleaned.append(
            {
                "question": str(q["question"]).strip(),
                "options": options,
                "correct_index": idx,
                "explanation": str(q.get("explanation", "")).strip(),
            }
        )
    return cleaned


@app.post("/generate-quiz")
def generate_quiz(req: QuizRequest):
    ai_client = get_gemini_client()
    count = min(15, max(3, req.num_questions))
    source_name, doc_text, has_doc = build_source_context(req.doc_id, req.topic or "General Science", req.user_id)
    format_rules = _quiz_format_rules(req.format, req.language)

    if has_doc:
        focus_note = f" Focus especially on: {req.topic}." if (req.topic or "").strip() else ""
        prompt = (
            f"Generate {count} study questions based on the document below.{focus_note}\n"
            f"Difficulty: {req.difficulty}.\n"
            f"Language: {req.language} (write every question, option, and explanation strictly in {req.language}).\n"
            f"{format_rules}\n\n"
            f"--- DOCUMENT ({source_name}) ---\n{doc_text}"
        )
    else:
        prompt = (
            f"Generate {count} study questions on the topic: '{source_name}'.\n"
            f"Difficulty: {req.difficulty}.\n"
            f"Language: {req.language} (write every question, option, and explanation strictly in {req.language}).\n"
            f"{format_rules}"
        )

    try:
        response = generate_with_fallback(
            ai_client,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=QuizResponseSchema,
                temperature=0.5,
            ),
        )
        parsed = json.loads(response.text)
        questions = _clean_quiz_questions(parsed.get("questions", []))
        if not questions:
            raise ValueError("No valid questions returned.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Quiz generation failed: {str(e)}")

    return {"questions": questions, "source": source_name}


@app.post("/generate-flashcards")
def generate_flashcards(req: FlashcardsRequest):
    ai_client = get_gemini_client()
    count = min(20, max(3, req.num_cards))
    source_name, doc_text, has_doc = build_source_context(req.doc_id, req.topic or "General Science", req.user_id)

    if has_doc:
        focus_note = f" Focus especially on: {req.topic}." if (req.topic or "").strip() else ""
        prompt = (
            f"Create {count} active-recall study flashcards from the document below.{focus_note}\n"
            f"Language: {req.language} (write front, back, and hint strictly in {req.language}).\n"
            "Keep 'front' as a sharp question or key term, 'back' as a clear concise answer, "
            "and 'hint' as a short memory nudge without giving away the full answer.\n\n"
            f"--- DOCUMENT ({source_name}) ---\n{doc_text}"
        )
    else:
        prompt = (
            f"Create {count} active-recall study flashcards for the topic: '{source_name}'.\n"
            f"Language: {req.language} (write front, back, and hint strictly in {req.language}).\n"
            "Keep 'front' as a sharp question or key term, 'back' as a clear concise answer, "
            "and 'hint' as a short memory nudge without giving away the full answer."
        )

    try:
        response = generate_with_fallback(
            ai_client,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=FlashcardsResponseSchema,
                temperature=0.5,
            ),
        )
        parsed = json.loads(response.text)
        cards = parsed.get("cards", [])
        if not cards:
            raise ValueError("No flashcards returned.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Flashcard generation failed: {str(e)}")

    return {"cards": cards, "source": source_name}


@app.post("/study-technique")
def run_study_technique(req: StudyTechniqueRequest):
    ai_client = get_gemini_client()
    technique = (req.technique or "feynman").lower().strip()
    source_name, doc_text, has_doc = build_source_context(req.doc_id, req.topic or "General Study", req.user_id)

    technique_instructions = {
        "feynman": (
            "Use the Feynman Technique. If the student gave an explanation, praise what they got right, "
            "gently pinpoint any gaps or jargon, and ask them to refine one weak spot in simpler words. "
            "If their input is empty, pick one core concept from the source and invite them to explain it simply."
        ),
        "socratic": (
            "Use the Socratic Method. Do not dump the full answer at once. Guide the student step by step "
            "with short feedback and 1-2 targeted, thought-provoking questions that help them discover the concept themselves."
        ),
        "eli5": (
            "Use ELI5 (Explain Like I'm 5). Break the concept down using warm, intuitive everyday analogies "
            "and simple concrete examples, avoiding heavy jargon."
        ),
        "summary": (
            "Create a clean, structured Smart Summary with Key Takeaways, Core Definitions, and Exam-Ready Points "
            "using bullet points and bold terms."
        ),
    }

    method_prompt = technique_instructions.get(technique, technique_instructions["feynman"])

    system_instruction = (
        f"You are SmartDoc Tutor. Respond strictly in {req.language}.\n"
        f"{method_prompt}\n"
        + (
            f"\n--- DOCUMENT ({source_name}) ---\n{doc_text}"
            if has_doc
            else f"\nActive Study Subject: {source_name}"
        )
    )

    contents: List[types.Content] = []
    for item in req.history[-12:]:
        if item.text and item.text.strip():
            role = "model" if item.role == "model" else "user"
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=item.text)]))

    user_prompt = (req.user_input or "").strip()
    if not user_prompt:
        user_prompt = (
            f"Start a {technique} session for {source_name}"
            + (f" focusing on {req.topic}." if (req.topic or "").strip() else ".")
        )

    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=user_prompt)]))

    try:
        response = generate_with_fallback(
            ai_client,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.5,
            ),
        )
        reply = (response.text or "").strip()
        if not reply:
            raise ValueError("Empty response from Gemini.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Study technique error: {str(e)}")

    return {
        "response": reply,
        "source": source_name,
        "technique": technique,
    }
