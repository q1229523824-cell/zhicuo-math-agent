from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from typing import Any, Iterator

from app.config import DB_PATH


SCHEMA = """
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    grade TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL REFERENCES students(id),
    question TEXT NOT NULL,
    student_answer TEXT NOT NULL,
    student_work TEXT NOT NULL DEFAULT '',
    correct_answer TEXT,
    is_correct INTEGER NOT NULL,
    knowledge_point TEXT NOT NULL,
    misconception_code TEXT,
    misconception_label TEXT,
    feedback TEXT NOT NULL,
    practice_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mastery (
    student_id TEXT NOT NULL REFERENCES students(id),
    knowledge_point TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_attempts INTEGER NOT NULL,
    correct_attempts INTEGER NOT NULL,
    last_misconception TEXT,
    next_review_at TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY(student_id, knowledge_point)
);

CREATE TABLE IF NOT EXISTS uploads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL REFERENCES students(id),
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    status TEXT NOT NULL,
    extracted_json TEXT,
    created_at TEXT NOT NULL
);
"""


def utc_now() -> str:
    return datetime.now(UTC).isoformat()


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys=ON")
    try:
        yield connection
        connection.commit()
    finally:
        connection.close()


def init_db() -> None:
    with connect() as connection:
        connection.executescript(SCHEMA)
        connection.execute(
            "INSERT OR IGNORE INTO students(id, name, grade, created_at) VALUES (?, ?, ?, ?)",
            ("demo-student", "小明", "初一", utc_now()),
        )


def ensure_student(student_id: str, name: str = "体验学生", grade: str = "初一") -> None:
    with connect() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO students(id, name, grade, created_at) VALUES (?, ?, ?, ?)",
            (student_id, name, grade, utc_now()),
        )


def save_attempt(student_id: str, result: dict[str, Any], student_work: str) -> int:
    ensure_student(student_id)
    now = utc_now()
    with connect() as connection:
        cursor = connection.execute(
            """
            INSERT INTO attempts(
                student_id, question, student_answer, student_work, correct_answer,
                is_correct, knowledge_point, misconception_code,
                misconception_label, feedback, practice_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                student_id,
                result["question"],
                result["student_answer"],
                student_work,
                result.get("correct_answer"),
                int(result["is_correct"]),
                result["knowledge_point"],
                result.get("misconception_code"),
                result.get("misconception_label"),
                result["feedback"],
                json.dumps(result["practice"], ensure_ascii=False),
                now,
            ),
        )

        row = connection.execute(
            "SELECT * FROM mastery WHERE student_id=? AND knowledge_point=?",
            (student_id, result["knowledge_point"]),
        ).fetchone()
        old_score = row["score"] if row else 50
        total = (row["total_attempts"] if row else 0) + 1
        correct = (row["correct_attempts"] if row else 0) + int(result["is_correct"])
        if result["is_correct"]:
            delta, review_days = 8, 3
        elif result.get("misconception_code") in {"concept", "sign_when_transposing", "distribution"}:
            delta, review_days = -10, 1
        else:
            delta, review_days = -5, 1
        score = max(0, min(100, old_score + delta))
        next_review = (datetime.now(UTC) + timedelta(days=review_days)).isoformat()
        connection.execute(
            """
            INSERT INTO mastery(
                student_id, knowledge_point, score, total_attempts, correct_attempts,
                last_misconception, next_review_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(student_id, knowledge_point) DO UPDATE SET
                score=excluded.score,
                total_attempts=excluded.total_attempts,
                correct_attempts=excluded.correct_attempts,
                last_misconception=COALESCE(excluded.last_misconception, mastery.last_misconception),
                next_review_at=excluded.next_review_at,
                updated_at=excluded.updated_at
            """,
            (
                student_id,
                result["knowledge_point"],
                score,
                total,
                correct,
                result.get("misconception_label"),
                next_review,
                now,
            ),
        )
        return int(cursor.lastrowid)


def dashboard(student_id: str) -> dict[str, Any]:
    ensure_student(student_id)
    with connect() as connection:
        student = connection.execute("SELECT * FROM students WHERE id=?", (student_id,)).fetchone()
        mastery_rows = connection.execute(
            "SELECT * FROM mastery WHERE student_id=? ORDER BY score ASC", (student_id,)
        ).fetchall()
        attempt_rows = connection.execute(
            "SELECT * FROM attempts WHERE student_id=? ORDER BY id DESC LIMIT 10", (student_id,)
        ).fetchall()

    attempts = []
    for row in attempt_rows:
        item = dict(row)
        item["is_correct"] = bool(item["is_correct"])
        item["practice"] = json.loads(item.pop("practice_json"))
        attempts.append(item)
    return {
        "student": dict(student),
        "mastery": [dict(row) for row in mastery_rows],
        "recent_attempts": attempts,
    }


def save_upload(
    student_id: str,
    original_name: str,
    stored_name: str,
    status: str,
    extracted: dict[str, Any] | None,
) -> int:
    ensure_student(student_id)
    with connect() as connection:
        cursor = connection.execute(
            """INSERT INTO uploads(student_id, original_name, stored_name, status, extracted_json, created_at)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (
                student_id,
                original_name,
                stored_name,
                status,
                json.dumps(extracted, ensure_ascii=False) if extracted else None,
                utc_now(),
            ),
        )
        return int(cursor.lastrowid)
