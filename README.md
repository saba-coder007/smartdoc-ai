# 📄 SmartDoc AI — Intelligent PDF Q&A Assistant

A full-stack AI-powered web application that allows users to upload PDF documents and ask questions in **Georgian** or **English**, receiving accurate, context-grounded answers powered by Google Gemini AI.

---

## ✨ Key Features

- **In-Memory PDF Text Extraction:** Parses multi-page PDF documents directly in RAM using `pypdf` and `io.BytesIO` without cluttering server storage.
- **Context-Grounded AI Q&A:** Integrates Google's `gemini-3.5-flash-lite` model with strict prompt grounding so answers rely solely on the uploaded document.
- **Bilingual Document Analysis:** Supports uploading and querying documents in both Georgian and English.
- **Clean, Responsive Web Interface:** Built with Vanilla HTML, CSS, and JavaScript featuring Drag & Drop file upload, real-time loading indicators, clear error states, and one-click answer copying.
- **RESTful API & Interactive Docs:** Exposes structured endpoints with automatic OpenAPI/Swagger documentation available at `/docs`.
- **Secure Configuration:** Manages sensitive API keys via `.env` environment variables excluded from version control.

---

## 🛠️ Tech Stack

- **Backend:** Python, FastAPI, Uvicorn, `pypdf`, `python-dotenv`
- **AI Integration:** Google GenAI SDK (`gemini-3.5-flash-lite`)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`Fetch API`, `FormData`)

---

## 📁 Project Structure

```text
smartdoc-ai/
├── backend/
│   ├── main.py             
│   └── requirements.txt     
├── frontend/
│   ├── index.html           
│   ├── style.css            
│   └── script.js            
├── .gitignore             
└── README.md                
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the main web interface (`index.html`) |
| `GET` | `/health` | Health check endpoint verifying server status |
| `POST` | `/upload-pdf` | Extracts text preview and page count from an uploaded PDF |
| `POST` | `/ask-pdf` | Accepts a PDF file and a question, returning a Gemini-generated answer |
| `GET` | `/docs` | Interactive Swagger UI API documentation |

---

## 🚀 Local Setup & Installation

### 1. Clone the Repository
```bash
git clone [https://github.com/saba-coder007/smartdoc-ai.git](https://github.com/saba-coder007/smartdoc-ai.git)
cd smartdoc-ai
```

### 2. Create and Activate a Virtual Environment
```bash
python -m venv .venv

# Windows (PowerShell):
.venv\Scripts\activate

# macOS / Linux:
source .venv/bin/activate
```

### 3. Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Create a `.env` file inside the `backend/` directory and add your Google Gemini API key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 5. Run the Application
From inside the `backend/` directory, start the Uvicorn server:
```bash
uvicorn main:app --reload
```

---

## 🗺️ Planned Improvements

- Multi-turn conversational memory for follow-up questions on the same document
- OCR support for scanned, image-based PDFs
- Multi-document upload and cross-document comparison