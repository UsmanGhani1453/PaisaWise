from unittest.mock import AsyncMock

from fastapi.testclient import TestClient

from app.api.v1 import assistant
from app.main import app
from app.services.assistant import AIServiceUnavailable

client = TestClient(app)


def _auth_headers(email: str) -> dict[str, str]:
    client.post("/api/v1/auth/register", json={
        "name": "Assistant Test", "email": email,
        "password": "strong-password", "base_currency": "PKR",
    })
    login = client.post("/api/v1/auth/login", json={
        "email": email, "password": "strong-password",
    })
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_assistant_uses_model_service_and_returns_answer(monkeypatch):
    headers = _auth_headers("assistant-test@example.com")
    generate = AsyncMock(return_value="Review your top expense category first.")
    monkeypatch.setattr(assistant, "generate_financial_answer", generate)
    response = client.post("/api/v1/assistant/ask", headers=headers, json={
        "question": "How can I reduce spending?",
    })
    assert response.status_code == 200
    assert response.json()["answer"] == "Review your top expense category first."
    generate.assert_awaited_once()


def test_assistant_requires_authentication():
    response = client.post("/api/v1/assistant/ask", json={
        "question": "Summarize my expenses",
    })
    assert response.status_code == 401


def test_assistant_reports_unavailable_model(monkeypatch):
    headers = _auth_headers("assistant-offline@example.com")
    generate = AsyncMock(side_effect=AIServiceUnavailable("offline"))
    monkeypatch.setattr(assistant, "generate_financial_answer", generate)
    response = client.post("/api/v1/assistant/ask", headers=headers, json={
        "question": "Summarize my expenses",
    })
    assert response.status_code == 503
