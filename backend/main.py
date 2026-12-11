import io
import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pypdf import PdfReader
from google import genai

load_dotenv()

app = FastAPI(
    title="SmartDoc AI API",
    description="Backend API for document Q&A and task extraction",
    version="0.4.0"
)

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

# ვპოულობთ frontend საქაღალდის ზუსტ მისამართს და ვუერთებთ სერვერს
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


@app.get("/")
def serve_frontend():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "message": "SmartDoc AI backend is running!"
    }


@app.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="მხოლოდ PDF ფაილებია დაშვებული.")

    contents = await file.read()
    pdf_reader = PdfReader(io.BytesIO(contents))

    extracted_text = ""
    for page in pdf_reader.pages:
        text = page.extract_text()
        if text:
            extracted_text += text + "\n"

    return {
        "filename": file.filename,
        "pages_count": len(pdf_reader.pages),
        "extracted_text_preview": extracted_text[:500],
        "total_characters": len(extracted_text)
    }


@app.post("/ask-pdf")
async def ask_pdf(
    file: UploadFile = File(...),
    question: str = Form(...)
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="მხოლოდ PDF ფაილებია დაშვებული.")

    contents = await file.read()
    pdf_reader = PdfReader(io.BytesIO(contents))

    extracted_text = ""
    for page in pdf_reader.pages:
        text = page.extract_text()
        if text:
            extracted_text += text + "\n"

    if not extracted_text.strip():
        raise HTTPException(status_code=400, detail="PDF ფაილიდან ტექსტის წაკითხვა ვერ მოხერხდა.")

    prompt = f"""შენ ხარ SmartDoc AI ასისტენტი. უპასუხე მომხმარებლის კითხვას მხოლოდ ქვემოთ მოცემულ დოკუმენტზე დაყრდნობით.
თუ პასუხი დოკუმენტში არ არის, პირდაპირ თქვი, რომ დოკუმენტში ეს ინფორმაცია არ იძებნება.

დოკუმენტის ტექსტი:
{extracted_text}

კითხვა: {question}"""

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Gemini API შეცდომა: {str(e)}")

    return {
        "filename": file.filename,
        "question": question,
        "answer": response.text
    }