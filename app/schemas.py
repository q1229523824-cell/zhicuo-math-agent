from __future__ import annotations

from pydantic import BaseModel, Field


class DiagnoseRequest(BaseModel):
    student_id: str = Field(default="demo-student", min_length=1, max_length=80)
    question: str = Field(min_length=3, max_length=500)
    student_answer: str = Field(min_length=1, max_length=200)
    student_work: str = Field(default="", max_length=2000)


class RetestRequest(BaseModel):
    student_id: str = Field(default="demo-student", min_length=1, max_length=80)
    question: str = Field(min_length=3, max_length=500)
    student_answer: str = Field(min_length=1, max_length=200)
    student_work: str = Field(default="复测", max_length=2000)

