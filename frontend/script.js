const form = document.getElementById("qa-form");
const fileInput = document.getElementById("pdf-file");
const dropZone = document.getElementById("drop-zone");
const fileNameDisplay = document.getElementById("file-name");
const fileMetaDisplay = document.getElementById("file-meta");
const questionInput = document.getElementById("question-input");
const submitBtn = document.getElementById("submit-btn");
const loadingBox = document.getElementById("loading");
const errorBox = document.getElementById("error-box");
const resultBox = document.getElementById("result-box");
const answerText = document.getElementById("answer-text");
const copyBtn = document.getElementById("copy-btn");
const chips = document.querySelectorAll(".chip");

let rawAnswer = "";

function updateSelectedFile(file) {
    const sizeKB = (file.size / 1024).toFixed(0);
    fileNameDisplay.textContent = file.name;
    fileMetaDisplay.textContent = `მზადაა ანალიზისთვის (${sizeKB} KB)`;
    dropZone.classList.add("has-file");
}

fileInput.addEventListener("change", () => {
    if (fileInput.files.length > 0) {
        updateSelectedFile(fileInput.files[0]);
    }
});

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
        updateSelectedFile(fileInput.files[0]);
    }
});

// სწრაფი კითხვის ღილაკები
chips.forEach((chip) => {
    chip.addEventListener("click", () => {
        questionInput.value = chip.dataset.prompt;
        questionInput.focus();
    });
});

// ფიფქების (**bold**) სუფთა გამუქებად გადაქცევა
function formatAnswer(text) {
    const escaped = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const file = fileInput.files[0];
    const question = questionInput.value.trim();

    if (!file || !question) {
        showError("გთხოვ, აირჩიე PDF ფაილი და ჩაწერე კითხვა.");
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
            throw new Error(data.detail || "დაფიქსირდა შეცდომა.");
        }

        rawAnswer = data.answer;
        answerText.innerHTML = formatAnswer(rawAnswer);
        resultBox.classList.remove("hidden");
    } catch (err) {
        showError(err.message);
    } finally {
        loadingBox.classList.add("hidden");
        submitBtn.disabled = false;
    }
});

copyBtn.addEventListener("click", async () => {
    const cleanText = rawAnswer.replace(/\*\*/g, "");
    await navigator.clipboard.writeText(cleanText);
    copyBtn.textContent = "დაკოპირდა ✓";
    setTimeout(() => {
        copyBtn.textContent = "კოპირება";
    }, 2000);
});

function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
}