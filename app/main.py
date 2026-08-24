from __future__ import annotations

import mimetypes
import re
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.ai_service import ai_available, extract_homework
from app.config import MAX_UPLOAD_BYTES, ROOT_DIR, UPLOAD_DIR
from app.database import dashboard, init_db, save_attempt, save_upload
from app.equation_engine import diagnose
from app.schemas import DiagnoseRequest, RetestRequest


ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    init_db()
    yield


app = FastAPI(
    title="数学学习诊断 Agent",
    version="0.1.0",
    description="一元一次方程作业诊断、补弱和复测 MVP",
    lifespan=lifespan,
)
app.mount("/static", StaticFiles(directory=ROOT_DIR / "app" / "static"), name="static")


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(ROOT_DIR / "app" / "static" / "index.html")


@app.get("/api/health")
def health() -> dict[str, object]:
    return {"status": "ok", "ai_image_extraction": ai_available()}


@app.get("/api/dashboard/{student_id}")
def get_dashboard(student_id: str) -> dict[str, object]:
    return dashboard(student_id)


def run_diagnosis(payload: DiagnoseRequest | RetestRequest) -> dict[str, object]:
    try:
        result = diagnose(payload.question, payload.student_answer, payload.student_work)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    attempt_id = save_attempt(payload.student_id, result, payload.student_work)
    result["attempt_id"] = attempt_id
    result["mastery"] = dashboard(payload.student_id)["mastery"]
    return result


@app.post("/api/diagnose")
def create_diagnosis(payload: DiagnoseRequest) -> dict[str, object]:
    return run_diagnosis(payload)


@app.post("/api/retest")
def create_retest(payload: RetestRequest) -> dict[str, object]:
    return run_diagnosis(payload)


@app.post("/api/uploads")
async def upload_homework(
    student_id: str = Form(default="demo-student"),
    image: UploadFile = File(...),
) -> dict[str, object]:
    content_type = image.content_type or mimetypes.guess_type(image.filename or "")[0] or ""
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=415, detail="仅支持 JPG、PNG 或 WebP 作业图片。")
    content = await image.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="图片超过上传大小限制。")
    safe_suffix = Path(image.filename or "homework.jpg").suffix.lower()
    if not re.fullmatch(r"\.(jpg|jpeg|png|webp)", safe_suffix):
        safe_suffix = ".jpg"
    stored_name = f"{uuid.uuid4().hex}{safe_suffix}"
    path = UPLOAD_DIR / stored_name
    path.write_bytes(content)
    try:
        extracted = extract_homework(path, content_type)
        status = str(extracted["status"])
    except Exception as exc:
        extracted = {
            "status": "recognition_failed",
            "message": "图片已保存，但自动识别失败，请手动录入并检查模型配置。",
            "questions": [],
            "technical_detail": type(exc).__name__,
        }
        status = "recognition_failed"
    upload_id = save_upload(
        student_id,
        image.filename or "homework",
        stored_name,
        status,
        extracted,
    )
    return {"upload_id": upload_id, **extracted}
