from fastapi import FastAPI

app = FastAPI(
    title="SmartDoc AI API",
    description="Backend API for document Q&A and task extraction",
    version="0.1.0"
)


@app.get("/")
def health_check():
    return {
        "status": "ok",
        "message": "SmartDoc AI backend is running!"
    }