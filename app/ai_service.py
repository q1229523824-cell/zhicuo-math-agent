from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from typing import Any

from app.config import OPENAI_MODEL


def ai_available() -> bool:
    return bool(os.getenv("OPENAI_API_KEY"))


def extract_homework(image_path: Path, content_type: str) -> dict[str, Any]:
    """Extract homework with the Responses API. Caller must confirm the result."""
    if not ai_available():
        return {
            "status": "needs_manual_entry",
            "message": "图片已保存。配置 OPENAI_API_KEY 后可自动识别；当前请手动录入题目和答案。",
            "questions": [],
        }

    from openai import OpenAI

    encoded = base64.b64encode(image_path.read_bytes()).decode("ascii")
    data_url = f"data:{content_type};base64,{encoded}"
    client = OpenAI()
    response = client.responses.create(
        model=OPENAI_MODEL,
        instructions=(
            "你是数学作业转录助手。只做客观转录，不批改。识别每道一元一次方程、"
            "学生最终答案和可见步骤。无法确认的字符写入 uncertainties。"
        ),
        input=[
            {
                "role": "user",
                "content": [
                    {"type": "input_text", "text": "请提取图片中的数学作业，返回 JSON。"},
                    {"type": "input_image", "image_url": data_url},
                ],
            }
        ],
        text={
            "format": {
                "type": "json_schema",
                "name": "homework_extraction",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {
                        "questions": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "question": {"type": "string"},
                                    "student_answer": {"type": "string"},
                                    "student_work": {"type": "string"},
                                    "uncertainties": {"type": "array", "items": {"type": "string"}},
                                },
                                "required": ["question", "student_answer", "student_work", "uncertainties"],
                                "additionalProperties": False,
                            },
                        }
                    },
                    "required": ["questions"],
                    "additionalProperties": False,
                },
            }
        },
        store=False,
    )
    extracted = json.loads(response.output_text)
    extracted["status"] = "needs_confirmation"
    extracted["message"] = "识别完成，请学生逐题确认后再提交诊断。"
    return extracted

