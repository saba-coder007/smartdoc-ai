import main
from conftest import make_pdf


def test_health(api):
    res = api.get("/health")
    assert res.status_code == 200
    assert res.json()["models"] == ["main-model", "backup-model"]


# ---------- PDF upload & documents ----------

def test_upload_extracts_text_with_page_markers(api, uploaded_doc):
    doc = main.get_document_from_db(uploaded_doc, "alice")
    assert doc["filename"] == "notes.pdf"
    assert "[Page 1]" in doc["content"]
    assert "Mitochondria" in doc["content"]


def test_upload_rejects_non_pdf(api):
    res = api.post("/upload-pdf", files={"file": ("notes.txt", b"hello", "text/plain")})
    assert res.status_code == 400


def test_upload_rejects_oversized_file(api, monkeypatch):
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", 100)
    res = api.post("/upload-pdf", files={"file": ("big.pdf", make_pdf("x"), "application/pdf")})
    assert res.status_code == 413


def test_documents_are_listed_per_user(api, uploaded_doc):
    assert [d["id"] for d in api.get("/documents?user_id=alice").json()["documents"]] == [uploaded_doc]
    assert api.get("/documents?user_id=bob").json()["documents"] == []


def test_delete_document_only_by_owner_and_unlinks_chats(api, uploaded_doc):
    chat_id = api.post(
        "/chats/save",
        json={"user_id": "alice", "title": "Bio", "doc_id": uploaded_doc, "doc_name": "notes.pdf",
              "messages": [{"role": "user", "text": "hi"}]},
    ).json()["id"]

    assert api.delete(f"/documents/{uploaded_doc}?user_id=bob").status_code == 404
    assert api.delete(f"/documents/{uploaded_doc}?user_id=alice").status_code == 200

    chat = api.get(f"/chats/{chat_id}?user_id=alice").json()
    assert chat["doc_id"] == "" and chat["document"] is None


# ---------- Ownership checks ----------

def test_other_users_cannot_use_my_document(api, uploaded_doc, fake_gemini):
    mine = api.post("/chat", json={"user_id": "alice", "doc_id": uploaded_doc, "question": "What is ATP?"})
    assert mine.json()["source"] == "notes.pdf"

    theirs = api.post("/chat", json={"user_id": "bob", "doc_id": uploaded_doc, "question": "What is ATP?"})
    assert theirs.json()["source"] != "notes.pdf"
    prompt = fake_gemini.calls[-1]["config"].system_instruction
    assert "Mitochondria" not in prompt


def test_other_users_cannot_overwrite_my_chat(api):
    chat_id = api.post(
        "/chats/save", json={"user_id": "alice", "title": "Mine", "messages": [{"role": "user", "text": "hi"}]}
    ).json()["id"]
    res = api.post(
        "/chats/save",
        json={"chat_id": chat_id, "user_id": "bob", "title": "Hijacked", "messages": [{"role": "user", "text": "x"}]},
    )
    assert res.status_code == 404
    assert api.get(f"/chats/{chat_id}?user_id=alice").json()["title"] == "Mine"


# ---------- AI features ----------

def test_chat_sends_history_and_document(api, uploaded_doc, fake_gemini):
    res = api.post(
        "/chat",
        json={"user_id": "alice", "doc_id": uploaded_doc, "question": "And then?",
              "history": [{"role": "user", "text": "What is ATP?"}, {"role": "model", "text": "Energy."}]},
    )
    assert res.status_code == 200
    call = fake_gemini.calls[-1]
    assert [c.role for c in call["contents"]] == ["user", "model", "user"]
    assert "Mitochondria" in call["config"].system_instruction


def test_quiz_mixed_format_and_invalid_questions_are_dropped(api, uploaded_doc, fake_gemini):
    fake_gemini.quiz_payload = {"questions": [
        {"question": "Q1", "options": ["a", "b", "c", "d"], "correct_index": 1, "explanation": "e"},
        {"question": "True or false?", "options": ["True", "False"], "correct_index": 0, "explanation": "e"},
        {"question": "Bad index", "options": ["a", "b", "c", "d"], "correct_index": 9, "explanation": "e"},
        {"question": "Three options", "options": ["a", "b", "c"], "correct_index": 0, "explanation": "e"},
    ]}
    res = api.post("/generate-quiz", json={"user_id": "alice", "doc_id": uploaded_doc, "format": "Mixed"})
    assert res.status_code == 200
    assert [q["question"] for q in res.json()["questions"]] == ["Q1", "True or false?"]
    assert "True/False" in fake_gemini.calls[-1]["contents"]


def test_quiz_mcq_format_has_no_true_false_instruction(api, fake_gemini):
    fake_gemini.quiz_payload = {"questions": [
        {"question": "Q1", "options": ["a", "b", "c", "d"], "correct_index": 0, "explanation": "e"},
    ]}
    api.post("/generate-quiz", json={"topic": "Biology"})
    assert "True/False" not in fake_gemini.calls[-1]["contents"]


def test_flashcards(api):
    res = api.post("/generate-flashcards", json={"topic": "Biology"})
    assert res.status_code == 200
    assert res.json()["cards"][0]["front"] == "ATP"


def test_study_technique(api):
    res = api.post("/study-technique", json={"technique": "socratic", "topic": "Biology"})
    assert res.status_code == 200
    assert res.json()["technique"] == "socratic"


# ---------- Fallback models ----------

def test_falls_back_when_main_model_is_busy(api, fake_gemini):
    fake_gemini.busy_models = {"main-model"}
    res = api.post("/chat", json={"question": "hi"})
    assert res.status_code == 200
    assert [c["model"] for c in fake_gemini.calls] == ["main-model", "backup-model"]


def test_reports_error_when_all_models_are_busy(api, fake_gemini):
    fake_gemini.busy_models = {"main-model", "backup-model"}
    res = api.post("/chat", json={"question": "hi"})
    assert res.status_code == 500
