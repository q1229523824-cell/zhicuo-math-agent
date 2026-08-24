from pathlib import Path

from fastapi.testclient import TestClient

from app import config


def test_diagnosis_api(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "test.db")
    import app.database as database

    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    from app.main import app

    with TestClient(app) as client:
        response = client.post(
            "/api/diagnose",
            json={
                "student_id": "test-student",
                "question": "2*x + 3 = 11",
                "student_answer": "x = 7",
                "student_work": "2x = 8, x = 7",
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["correct_answer"] == "x = 4"
        assert data["is_correct"] is False

        dashboard = client.get("/api/dashboard/test-student")
        assert dashboard.status_code == 200
        assert len(dashboard.json()["recent_attempts"]) == 1

        correct_response = client.post(
            "/api/retest",
            json={
                "student_id": "test-student",
                "question": "x + 4 = 10",
                "student_answer": "x = 6",
                "student_work": "引导题复测",
            },
        )
        assert correct_response.status_code == 200

        updated_mastery = client.get("/api/dashboard/test-student").json()["mastery"][0]
        assert updated_mastery["last_misconception"] == data["misconception_label"]
