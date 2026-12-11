import io
from fastapi import FastAPI, UploadFile, File, HTTPException
from pypdf import PdfReader

app = FastAPI(
    title="SmartDoc AI API",
    description="Backend API for document Q&A and task extraction",
    version="0.2.0"
)


@app.get("/")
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