# SmartDoc AI — Student Study Hub

[![Tests](https://github.com/saba-coder007/smartdoc-ai/actions/workflows/tests.yml/badge.svg)](https://github.com/saba-coder007/smartdoc-ai/actions/workflows/tests.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini_API-4285F4?logo=google&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

An AI-powered study assistant: upload your lecture PDFs and get a tutor that answers questions about them, generates practice quizzes and flashcards, and coaches you with proven study techniques — in **English or Georgian (ქართული)**.

<!--
Screenshots: add 2–3 images to docs/screenshots/ and uncomment these lines.
![Chat tutor](docs/screenshots/chat.png)
![Practice quiz](docs/screenshots/quiz.png)
-->

## Features

| Tool | What it does |
| :--- | :--- |
| **Chat Tutor** | Ask questions about your PDF (with `[Page X]` citations) or any subject. Remembers the conversation for follow-up questions. |
| **Practice Quiz** | Generates 5/10/15 questions at three difficulty levels. *Multiple Choice* or *Mixed* (MCQ + True/False) formats, instant feedback with explanations, and a results screen with score. |
| **Flashcards** | Active-recall cards with hints and a "Needs Review / Almost / Got It" self-rating flow. |
| **Study Techniques** | Guided **Feynman**, **Socratic**, **ELI5** and **Smart Summary** sessions. |
| **Document Library** | Uploaded PDFs are parsed once and stored, so you can switch between them, reuse them in any tool, or delete them. |
| **Saved Chats** | Every conversation is saved together with its linked PDF in a "Recent Chats" sidebar. |
| **Google Sign-In** | Optional OAuth 2.0 login; each user only sees their own documents and chats. |
| **Bilingual UI** | Full English / Georgian interface. AI answers follow the selected language. |

## Engineering Highlights

- **Model fallback chain** — if the main Gemini model is overloaded or rate-limited, requests automatically retry on backup models (`GEMINI_FALLBACK_MODELS`); real errors such as an invalid key still fail fast.
- **Structured AI output** — quizzes and flashcards use Gemini's JSON response schema (Pydantic models), and invalid questions are filtered out server-side before they reach the UI.
- **Per-user data isolation** — every document and chat query is scoped to its owner; users can't read, link or overwrite another user's data.
- **In-memory PDF parsing** — `pypdf` + `io.BytesIO` extracts text page by page without writing temporary files; 50 MB upload limit.
- **No-framework frontend** — a responsive single-page app in plain HTML, CSS (Tailwind) and vanilla JavaScript, with HTML escaping on all rendered content.
- **Automated tests** — 15 pytest tests run on every push via GitHub Actions, using a fake Gemini client so no API key or network is needed.

## Tech Stack

- **Backend:** Python 3.12, FastAPI, Uvicorn, SQLite, Pydantic, pypdf, python-dotenv
- **AI:** Google Gen AI SDK (Gemini API)
- **Frontend:** HTML5, Tailwind CSS, vanilla JavaScript, Google Identity Services
- **Testing / CI:** pytest, GitHub Actions

## Architecture

```text
Browser (index.html + script.js)
   │  fetch() JSON / multipart
   ▼
FastAPI (backend/main.py)
   ├── /upload-pdf ──► pypdf text extraction ──► SQLite (documents)
   ├── /chats/*    ──────────────────────────► SQLite (chats)
   └── /chat, /generate-quiz, /generate-flashcards, /study-technique
             │  document text + prompt
             ▼
        Gemini API  (main model → fallback models)
```

## Project Structure

```text
smartdoc-ai/
├── backend/
│   ├── main.py              # FastAPI routes, PDF extraction, SQLite, Gemini logic
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── index.html           # UI layout (5 views, responsive desktop + mobile)
│   ├── style.css            # Theme and layout styles
│   └── script.js            # State, i18n (EN/GE), API calls, rendering
├── tests/                   # pytest suite with a fake Gemini client
├── .github/workflows/       # CI: runs the tests on every push
├── .env.example             # Template for backend/.env
└── README.md
```

## Running Locally

1. **Clone the repo**
   ```bash
   git clone https://github.com/saba-coder007/smartdoc-ai.git
   cd smartdoc-ai
   ```

2. **Create a virtual environment and install dependencies**
   ```bash
   python -m venv .venv
   # Windows (PowerShell): .venv\Scripts\activate
   # macOS / Linux:        source .venv/bin/activate
   pip install -r backend/requirements.txt
   ```

3. **Configure your keys** — copy `.env.example` to `backend/.env` and add your
   [Gemini API key](https://aistudio.google.com/apikey). `GOOGLE_CLIENT_ID` is only needed for Google Sign-In.

4. **Start the server**
   ```bash
   cd backend
   uvicorn main:app --reload
   ```
   Then open **http://127.0.0.1:8000** in your browser.

## Configuration

| Variable | Required | Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | ✅ | Gemini API key |
| `GEMINI_MODEL` | | Main model (default `gemini-3.5-flash-lite`) |
| `GEMINI_FALLBACK_MODELS` | | Comma-separated backup models |
| `GOOGLE_CLIENT_ID` | | Enables Google Sign-In |

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Web interface |
| `GET` | `/health` | Health check and active model chain |
| `POST` | `/upload-pdf` | Upload and parse a PDF |
| `GET` / `DELETE` | `/documents`, `/documents/{id}` | List or delete a user's PDFs |
| `GET` / `POST` / `DELETE` | `/chats`, `/chats/save`, `/chats/{id}` | Saved chat history |
| `POST` | `/chat` | Tutor answer (with conversation history) |
| `POST` | `/generate-quiz` | Practice quiz (MCQ or Mixed) |
| `POST` | `/generate-flashcards` | Flashcard deck |
| `POST` | `/study-technique` | Feynman / Socratic / ELI5 / Summary |
| `POST` | `/auth/google` | Verify a Google sign-in |
| `GET` | `/docs` | Interactive Swagger documentation |

## Running Tests

```bash
pip install -r backend/requirements.txt -r requirements-dev.txt
pytest -v tests
```

## Notes

This is a portfolio project designed to run locally. Before deploying it publicly, it would need server-side session tokens (currently the browser sends the user ID), rate limiting, and a production database.

## Roadmap

- OCR for scanned, image-only PDFs
- Asking questions across multiple PDFs at once
- Spaced-repetition scheduling for flashcards

## License

[MIT](LICENSE)
