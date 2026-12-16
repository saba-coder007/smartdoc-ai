"""Shared test setup: a temporary database and a fake Gemini client (no API key or network needed)."""
import io
import json
import os
import sys
import tempfile

import pytest

BACKEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
sys.path.insert(0, BACKEND_DIR)

# Must be set before main.py is imported.
os.environ["SMARTDOC_DB_PATH"] = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["GEMINI_API_KEY"] = "test-key"
os.environ["GEMINI_MODEL"] = "main-model"
os.environ["GEMINI_FALLBACK_MODELS"] = "backup-model"

import main  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from reportlab.pdfgen import canvas  # noqa: E402


class FakeError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


class FakeResponse:
    def __init__(self, text):
        self.text = text


class FakeModels:
    """Records every call and returns canned answers instead of calling Gemini."""

    def __init__(self):
        self.calls = []
        self.busy_models = set()
        self.quiz_payload = None

    def generate_content(self, model, contents, config):
        self.calls.append({"model": model, "contents": contents, "config": config})
        if model in self.busy_models:
            raise FakeError(503, "The model is overloaded. UNAVAILABLE")
        if config.response_schema is main.QuizResponseSchema:
            return FakeResponse(json.dumps(self.quiz_payload or {"questions": []}))
        if config.response_schema is main.FlashcardsResponseSchema:
            return FakeResponse(json.dumps({"cards": [{"front": "ATP", "back": "Energy molecule", "hint": "Adenosine"}]}))
        return FakeResponse("**Answer** from the tutor")


class FakeClient:
    def __init__(self):
        self.models = FakeModels()


@pytest.fixture
def fake_gemini(monkeypatch):
    fake = FakeClient()
    monkeypatch.setattr(main, "client", fake)
    return fake.models


@pytest.fixture
def api(fake_gemini):
    with main.sqlite3.connect(main.DB_PATH) as conn:
        conn.execute("DELETE FROM documents")
        conn.execute("DELETE FROM chats")
    return TestClient(main.app)


def make_pdf(text: str) -> bytes:
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf)
    pdf.drawString(72, 720, text)
    pdf.save()
    return buf.getvalue()


@pytest.fixture
def uploaded_doc(api):
    res = api.post(
        "/upload-pdf?user_id=alice",
        files={"file": ("notes.pdf", make_pdf("Mitochondria produce ATP"), "application/pdf")},
    )
    assert res.status_code == 200, res.text
    return res.json()["doc_id"]
