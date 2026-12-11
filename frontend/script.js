const form = document.getElementById("qa-form");
const fileInput = document.getElementById("pdf-file");
const dropZone = document.getElementById("drop-zone");
const fileNameDisplay = document.getElementById("file-name");
const questionInput = document.getElementById("question-input");
const submitBtn = document.getElementById("submit-btn");
const loadingBox = document.getElementById("loading");
const errorBox = document.getElementById("error-box");
const resultBox = document.getElementById("result-box");
const answerText = document.getElementById("answer-text");
const copyBtn = document.getElementById("copy-btn");

// არჩეული ფაილის სახელის ჩვენება
fileInput.addEventListener("change", () => {
    if (fileInput.files.length > 0) {
        fileNameDisplay.textContent = `Selected: ${fileInput.files[0].name}`;
    }
});

// Drag & Drop მხარდაჭერა
dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files.length > 0) {
        fileInput.files = e.dataTransfer.files;
        fileNameDisplay.textContent = `Selected: ${fileInput.files[0].name}`;
    }
});

// ფორმის გაგზავნა FastAPI-ს /ask-pdf მისამართზე
form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const file = fileInput.files[0];
    const question = questionInput.value.trim();

    if (!file || !question) {
        showError("Please select a PDF file and enter your question.");
        return;
    }

    errorBox.classList.add("hidden");
    resultBox.classList.add("hidden");
    loadingBox.classList.remove("hidden");
    submitBtn.disabled = true;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("question", question);

    try {
        const response = await fetch("/ask-pdf", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Something went wrong.");
        }

        answerText.textContent = data.answer;
        resultBox.classList.remove("hidden");
    } catch (err) {
        showError(err.message);
    } finally {
        loadingBox.classList.add("hidden");
        submitBtn.disabled = false;
    }
});

// პასუხის დაკოპირების ღილაკი
copyBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(answerText.textContent);
    copyBtn.textContent = "Copied!";
    setTimeout(() => {
        copyBtn.textContent = "Copy";
    }, 2000);
});

function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
}