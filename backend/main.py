import io
import os
import uuid
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from pypdf import PdfReader
from google import genai
from google.genai import types

load_dotenv()

app = FastAPI(
    title="SmartDoc AI API",
    description="Student Study Hub: PDF & Open-Subject Learning (Chat, Quiz, Flashcards, Study Techniques)",
    version="1.0.0"
)

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
MODEL_NAME = "gemini-3.5-flash-lite"

# დროებითი მეხსიერება ატვირთული PDF-ებისთვის
DOCUMENTS_STORE: dict[str, dict] = {}

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


# ==========================================
# 1. მონაცემების სტრუქტურები (Pydantic)
# ==========================================

class ChatMessage(BaseModel):
    role: Literal["user", "model"]
    text: str


class ChatRequest(BaseModel):
    doc_id: Optional[str] = None          # თუ null-ია -> თავისუფალი საგნის რეჟიმი
    subject: str = "ზოგადი სწავლა"        # მაგ: "მათემატიკა", "ბიოლოგია", "პროგრამირება"
    question: str
    history: list[ChatMessage] = Field(default_factory=list)


class QuizRequest(BaseModel):
    doc_id: Optional[str] = None          # არასავალდებულოა, თუ topic მითითებულია
    topic: str = ""                       # მაგ: "კვადრატული განტოლებები" ან "უჯრედის აგებულება"
    num_questions: int = Field(default=5, ge=3, le=10)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    language: str = "ქართული"


class QuizQuestion(BaseModel):
    question: str = Field(description="ტესტური კითხვა")
    options: list[str] = Field(description="ზუსტად 4 სავარაუდო პასუხი")
    correct_index: int = Field(description="სწორი პასუხის ინდექსი (0, 1, 2 ან 3)")
    explanation: str = Field(description="მოკლე ახსნა, რატომ არის ეს პასუხი სწორი")


class QuizResponse(BaseModel):
    questions: list[QuizQuestion]


class FlashcardRequest(BaseModel):
    doc_id: Optional[str] = None
    topic: str = ""
    num_cards: int = Field(default=6, ge=3, le=15)
    language: str = "ქართული"


class Flashcard(BaseModel):
    front: str = Field(description="წინა მხარე: ტერმინი, ცნება ან მოკლე კითხვა")
    back: str = Field(description="უკანა მხარე: ზუსტი და მოკლე განმარტება/პასუხი")
    hint: str = Field(description="პატარა მინიშნება გახსენებისთვის")


class FlashcardResponse(BaseModel):
    cards: list[Flashcard]


class StudyTechniqueRequest(BaseModel):
    doc_id: Optional[str] = None
    technique: Literal["feynman", "socratic", "eli5", "summary"]
    topic: str = ""
    user_input: str = ""
    history: list[ChatMessage] = Field(default_factory=list)
    language: str = "ქართული"


# ==========================================
# 2. დამხმარე ფუნქციები
# ==========================================

def extract_text_from_pdf(contents: bytes) -> tuple[str, int]:
    """კითხულობს PDF-ს RAM-იდან და აბრუნებს (ტექსტი, გვერდების_რაოდენობა)."""
    pdf_reader = PdfReader(io.BytesIO(contents))
    extracted_text = ""

    for page in pdf_reader.pages:
        text = page.extract_text()
        if text:
            extracted_text += text + "\n"

    return extracted_text, len(pdf_reader.pages)


def get_optional_document(doc_id: Optional[str]) -> Optional[dict]:
    """თუ doc_id ცარიელია აბრუნებს None-ს (თავისუფალი რეჟიმი), თუ არსებობს — ეძებს PDF-ს."""
    if not doc_id or not doc_id.strip():
        return None

    doc = DOCUMENTS_STORE.get(doc_id.strip())
    if not doc:
        raise HTTPException(
            status_code=404,
            detail="დოკუმენტი ვერ მოიძებნა. ატვირთეთ PDF თავიდან ან დატოვეთ doc_id ცარიელი (null)."
        )
    return doc


# ==========================================
# 3. ძირითადი Endpoint-ები
# ==========================================

@app.get("/")
def serve_frontend():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "message": "SmartDoc AI Student Hub backend is running!",
        "loaded_documents": len(DOCUMENTS_STORE)
    }


@app.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="მხოლოდ PDF ფაილებია დაშვებული.")

    contents = await file.read()
    extracted_text, pages_count = extract_text_from_pdf(contents)

    if not extracted_text.strip():
        raise HTTPException(status_code=400, detail="PDF ფაილიდან ტექსტის წაკითხვა ვერ მოხერხდა.")

    doc_id = uuid.uuid4().hex[:8]
    DOCUMENTS_STORE[doc_id] = {
        "filename": file.filename,
        "pages_count": pages_count,
        "text": extracted_text
    }

    return {
        "doc_id": doc_id,
        "filename": file.filename,
        "pages_count": pages_count,
        "extracted_text_preview": extracted_text[:500],
        "total_characters": len(extracted_text)
    }


# ==========================================
# 4. ჩატი (მუშაობს PDF-ითაც და ნებისმიერ საგანზეც)
# ==========================================

@app.post("/chat")
async def chat_tutor(request: ChatRequest):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="კითხვა არ შეიძლება იყოს ცარიელი.")

    doc = get_optional_document(request.doc_id)

    if doc:
        mode = "document"
        source_label = doc["filename"]
        system_instruction = f"""შენ ხარ SmartDoc AI — სტუდენტების სასწავლო ასისტენტი.
უპასუხე მხოლოდ ქვემოთ მოცემულ დოკუმენტზე დაყრდნობით.
უპასუხე გასაგებად, სტრუქტურირებულად და იმავე ენაზე, რომელზეც სტუდენტი გისვამს კითხვას.
თუ პასუხი დოკუმენტში არ არის, პირდაპირ თქვი, რომ ეს ინფორმაცია ატვირთულ დოკუმენტში არ იძებნება.

დოკუმენტის სახელი: {doc['filename']}
დოკუმენტის ტექსტი:
{doc['text']}"""
    else:
        mode = "open_subject"
        source_label = request.subject
        system_instruction = f"""შენ ხარ SmartDoc AI — მეგობრული, ჭკვიანი მასწავლებელი და სასწავლო მენტორი ყველა საგანში.
მიმდინარე საგანი/მიმართულება: {request.subject}.
წესები:
- ახსენი ნებისმიერი საგნის თემა მარტივად, ნაბიჯ-ნაბიჯ და მაგალითებით.
- თუ სტუდენტი ამოცანას ან კოდს გთხოვს, აჩვენე ამოხსნის ლოგიკა, რომ რეალურად ისწავლოს.
- უპასუხე იმავე ენაზე, რომელზეც სტუდენტი გწერს."""

    contents = [
        types.Content(role=msg.role, parts=[types.Part(text=msg.text)])
        for msg in request.history[-10:]
    ]
    contents.append(
        types.Content(role="user", parts=[types.Part(text=request.question)])
    )

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=contents,
            config=types.GenerateContentConfig(system_instruction=system_instruction)
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Gemini API შეცდომა: {str(e)}")

    return {
        "mode": mode,
        "source": source_label,
        "question": request.question,
        "answer": response.text
    }


# ==========================================
# 5. ქვიზების გენერატორი (PDF ან ნებისმიერი საგანი)
# ==========================================

@app.post("/generate-quiz")
async def generate_quiz(request: QuizRequest):
    doc = get_optional_document(request.doc_id)
    topic = request.topic.strip()

    if not doc and not topic:
        raise HTTPException(
            status_code=400,
            detail="მიუთითეთ ან ატვირთული PDF-ის doc_id, ან სასწავლო თემა/საგანი (topic)."
        )

    difficulty_map = {
        "easy": "მარტივი (ძირითადი ფაქტები და განმარტებები)",
        "medium": "საშუალო (კონცეფციების გაგება და გამოყენება)",
        "hard": "რთული (ღრმა ანალიზი და ამოცანები)"
    }

    if doc:
        mode = "document"
        source_label = doc["filename"]
        focus_line = f"განსაკუთრებით გაამახვილე ყურადღება თემაზე: {topic}." if topic else ""
        context_block = f"""დაეყრდენი მხოლოდ ქვემოთ მოცემულ დოკუმენტს. {focus_line}

დოკუმენტის ტექსტი:
{doc['text']}"""
    else:
        mode = "open_subject"
        source_label = topic
        context_block = f"შექმენი ზუსტი, აკადემიურად გამართული კითხვები თემაზე/საგანზე: {topic}."

    prompt = f"""შექმენი ზუსტად {request.num_questions} ტესტური კითხვა სტუდენტისთვის.
სირთულე: {difficulty_map[request.difficulty]}.
ენა: {request.language}.

წესები:
- თითოეულ კითხვას ჰქონდეს ზუსტად 4 სავარაუდო პასუხი (options).
- correct_index იყოს სწორი პასუხის ინდექსი (0, 1, 2 ან 3).
- explanation-ში მოკლედ ახსენი, რატომ არის სწორი ეს პასუხი.

{context_block}"""

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=QuizResponse,
            )
        )
        quiz_data = QuizResponse.model_validate_json(response.text)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"ქვიზის გენერირების შეცდომა: {str(e)}")

    return {
        "mode": mode,
        "source": source_label,
        "difficulty": request.difficulty,
        "questions": [q.model_dump() for q in quiz_data.questions]
    }


# ==========================================
# 6. ფლეშქარდების გენერატორი (PDF ან ნებისმიერი საგანი)
# ==========================================

@app.post("/generate-flashcards")
async def generate_flashcards(request: FlashcardRequest):
    doc = get_optional_document(request.doc_id)
    topic = request.topic.strip()

    if not doc and not topic:
        raise HTTPException(
            status_code=400,
            detail="მიუთითეთ ან ატვირთული PDF-ის doc_id, ან სასწავლო თემა/საგანი (topic)."
        )

    if doc:
        mode = "document"
        source_label = doc["filename"]
        focus_line = f"ფოკუსირდი თემაზე: {topic}." if topic else ""
        context_block = f"""დაეყრდენი მხოლოდ ქვემოთ მოცემულ დოკუმენტს. {focus_line}

დოკუმენტის ტექსტი:
{doc['text']}"""
    else:
        mode = "open_subject"
        source_label = topic
        context_block = f"შექმენი ყველაზე მნიშვნელოვანი ტერმინებისა და ფაქტების ბარათები საგანზე/თემაზე: {topic}."

    prompt = f"""შექმენი ზუსტად {request.num_cards} სასწავლო ფლეშქარდი სტუდენტისთვის.
ენა: {request.language}.

წესები:
- front: მოკლე ტერმინი, ფორმულა, თარიღი ან კონკრეტული კითხვა.
- back: მკაფიო და მოკლე განმარტება/პასუხი (1–3 წინადადება).
- hint: მოკლე მინიშნება, რომელიც პირდაპირ პასუხს არ გაამხელს.

{context_block}"""

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=FlashcardResponse,
            )
        )
        flashcard_data = FlashcardResponse.model_validate_json(response.text)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"ფლეშქარდების გენერირების შეცდომა: {str(e)}")

    return {
        "mode": mode,
        "source": source_label,
        "cards": [c.model_dump() for c in flashcard_data.cards]
    }


# ==========================================
# 7. სწავლის ტექნიკები (ფეინმანი, სოკრატე, ELI5, კონსპექტი)
# ==========================================

@app.post("/study-technique")
async def run_study_technique(request: StudyTechniqueRequest):
    doc = get_optional_document(request.doc_id)
    topic = request.topic.strip()

    if not doc and not topic:
        raise HTTPException(
            status_code=400,
            detail="მიუთითეთ ან ატვირთული PDF-ის doc_id, ან თემა/საგანი (topic), რომლის სწავლაც გსურთ."
        )

    topic_label = topic if topic else "დოკუმენტის მთავარი თემა"

    if doc:
        mode = "document"
        source_label = doc["filename"]
        grounding_block = f"""დაეყრდენი მხოლოდ ქვემოთ მოცემულ დოკუმენტს.

დოკუმენტის სახელი: {doc['filename']}
დოკუმენტის ტექსტი:
{doc['text']}"""
    else:
        mode = "open_subject"
        source_label = topic_label
        grounding_block = f"ასწავლე აკადემიურად ზუსტი, სანდო ცოდნის მიხედვით თემაზე: {topic_label}."

    technique_instructions = {
        "feynman": f"""შენ ხარ ფეინმანის ტექნიკის (Feynman Technique) ინტერაქტიული მენტორი.
ენა: {request.language}. თემა: {topic_label}.
როგორ მუშაობ:
1. თუ სტუდენტს ჯერ არაფერი აუხსნია, სთხოვე თავისი მარტივი სიტყვებით აგიხსნას ეს თემა ისე, თითქოს დამწყებს უხსნის.
2. როცა სტუდენტი თავის ახსნას მოგწერს:
   - შეაფასე სიცხადე 10-ბალიანი სკალით.
   - აღნიშნე, რა ახსნა ზუსტად და კარგად.
   - რბილად მიუთითე გამოტოვებულ დეტალებზე ან უზუსტობებზე.
   - დაუსვი ერთი დამაზუსტებელი კითხვა ახსნის გასაუმჯობესებლად.""",

        "socratic": f"""შენ ხარ სოკრატეს მეთოდის (Socratic Tutor) მასწავლებელი.
ენა: {request.language}. თემა: {topic_label}.
წესები:
- არ მისცე სრული მზა პასუხი პირველივე ჯერზე.
- დაუსვი თითო ჯერზე მხოლოდ ერთი მოკლე, დამაფიქრებელი კითხვა.
- შეაქე სწორი მსჯელობა და ნაბიჯ-ნაბიჯ მიიყვანე სრულ გააზრებამდე.""",

        "eli5": f"""შენ ხარ მასწავლებელი, რომელიც ELI5 (Explain Like I'm 5) მეთოდით ხსნის რთულ მასალას.
ენა: {request.language}. თემა: {topic_label}.
წესები:
- ახსენი თემა მაქსიმალურად მარტივი, ყოველდღიური ენით და მოიყვანე 1-2 ნათელი ანალოგია რეალური ცხოვრებიდან.
- რთული ტერმინები მაშინვე მარტივად განმარტე.""",

        "summary": f"""შენ ხარ გამოცდისთვის მოსამზადებელი კონსპექტის შემქმნელი.
ენა: {request.language}. თემა: {topic_label}.
შექმენი სტრუქტურირებული სასწავლო კონსპექტი:
1. მთავარი იდეა (2-3 წინადადებით)
2. საკვანძო ტერმინები და განმარტებები
3. მნიშვნელოვანი ფაქტები / ფორმულები / კანონზომიერებები
4. სწრაფი გადასამეორებელი პუნქტები გამოცდის წინ"""
    }

    system_instruction = f"""{technique_instructions[request.technique]}

{grounding_block}"""

    contents = [
        types.Content(role=msg.role, parts=[types.Part(text=msg.text)])
        for msg in request.history[-10:]
    ]

    starter_prompts = {
        "feynman": f"დავიწყოთ ფეინმანის ტექნიკით სწავლა თემაზე: {topic_label}.",
        "socratic": f"დავიწყოთ სოკრატეს მეთოდით სწავლა თემაზე: {topic_label}. დამისვი პირველი კითხვა.",
        "eli5": f"ამიხსენი თემა '{topic_label}' ძალიან მარტივად (ELI5).",
        "summary": f"შემიდგინე სასწავლო კონსპექტი თემაზე: {topic_label}."
    }

    user_message = request.user_input.strip() if request.user_input.strip() else starter_prompts[request.technique]
    contents.append(types.Content(role="user", parts=[types.Part(text=user_message)]))

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=contents,
            config=types.GenerateContentConfig(system_instruction=system_instruction)
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"სასწავლო ტექნიკის შეცდომა: {str(e)}")

    return {
        "mode": mode,
        "source": source_label,
        "technique": request.technique,
        "topic": topic_label,
        "response": response.text
    }


# ==========================================
# 8. ძველი Endpoint (სანამ ახალ UI-ს მივაბამთ)
# ==========================================

@app.post("/ask-pdf")
async def ask_pdf(
    file: UploadFile = File(...),
    question: str = Form(...)
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="მხოლოდ PDF ფაილებია დაშვებული.")

    contents = await file.read()
    extracted_text, _ = extract_text_from_pdf(contents)

    if not extracted_text.strip():
        raise HTTPException(status_code=400, detail="PDF ფაილიდან ტექსტის წაკითხვა ვერ მოხერხდა.")

    prompt = f"""შენ ხარ SmartDoc AI ასისტენტი. უპასუხე მომხმარებლის კითხვას მხოლოდ ქვემოთ მოცემულ დოკუმენტზე დაყრდნობით.
თუ პასუხი დოკუმენტში არ არის, პირდაპირ თქვი, რომ დოკუმენტში ეს ინფორმაცია არ იძებნება.

დოკუმენტის ტექსტი:
{extracted_text}

კითხვა: {question}"""

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Gemini API შეცდომა: {str(e)}")

    return {
        "filename": file.filename,
        "question": question,
        "answer": response.text
    }