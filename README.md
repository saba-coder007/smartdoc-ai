# SmartDoc AI

A web app for uploading PDF documents and asking questions about their contents in **English** or **Georgian**. Built with FastAPI on the backend, Google's Gemini API for Q&A, and a lightweight vanilla HTML/CSS/JS frontend.

## How It Works

- **In-memory PDF parsing:** Uses `pypdf` and `io.BytesIO` to read multi-page PDFs directly in memory without saving temporary files to disk.
- **Document-only answers:** Sends the extracted text and your question to `gemini-3.5-flash-lite` with instructions to stick strictly to the PDF's contents rather than guessing from outside knowledge.
- **English & Georgian support:** Handles documents and questions in both languages.
- **No-framework frontend:** Drag-and-drop file upload, loading states, and one-click answer copying built in plain HTML, CSS, and JavaScript.
- **API docs out of the box:** Exposes clean REST endpoints with interactive Swagger documentation at `/docs`.

## Tech Stack

- **Backend:** Python, FastAPI, Uvicorn, `pypdf`, `python-dotenv`
- **AI:** Google GenAI SDK (`gemini-3.5-flash-lite`)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript

## Project Structure

```text
smartdoc-ai/
├── backend/
│   ├── main.py              # FastAPI routes, PDF extraction & Gemini logic
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── index.html           # Main UI
│   ├── style.css            # Styling and layout
│   └── script.js            # Drag-and-drop & API requests
├── .gitignore
└── README.md
```

## Running Locally

1. **Clone the repo**
   ```bash
   git clone [https://github.com/saba-coder007/smartdoc-ai.git](https://github.com/saba-coder007/smartdoc-ai.git)
   cd smartdoc-ai
   ```

2. **Create and activate a virtual environment**
   ```bash
   python -m venv .venv

   # Windows (PowerShell)
   .venv\Scripts\activate

   # macOS / Linux
   source .venv/bin/activate
   ```

3. **Install backend dependencies**
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

4. **Add your API key**
   Create a `.env` file inside `backend/` and add your Gemini key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

5. **Start the server**
   From inside `backend/`, run:
   ```bash
   uvicorn main:app --reload
   ```

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the web interface (`index.html`) |
| `GET` | `/health` | Basic server health check |
| `POST` | `/upload-pdf` | Returns page count and a text preview of an uploaded PDF |
| `POST` | `/ask-pdf` | Takes a PDF and a question, returns an answer from Gemini |
| `GET` | `/docs` | FastAPI interactive Swagger UI |

## What's Next

- Conversation memory for follow-up questions on the same document
- OCR support for scanned, image-only PDFs
- Multi-PDF uploads to compare information across files