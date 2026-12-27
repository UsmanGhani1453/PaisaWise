from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.api.v1 import auth
from app.main import app
from app.services.email import WelcomeEmailError

client = TestClient(app)


def test_register_login_profile_and_profile_update():
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Test User",
            "email": "test@example.com",
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )
    assert registration.status_code == 201
    user = registration.json()
    assert user["email"] == "test@example.com"
    assert user["base_currency"] == "PKR"
    assert user["welcome_email_queued"] is False

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "strong-password"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    profile = client.get("/api/v1/users/me", headers=headers)
    assert profile.status_code == 200
    assert profile.json()["name"] == "Test User"

    updated = client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"name": "Updated User", "base_currency": "USD"},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Updated User"
    assert updated.json()["base_currency"] == "USD"


def test_duplicate_registration_and_invalid_login():
    payload = {
        "name": "Duplicate User",
        "email": "duplicate@example.com",
        "password": "strong-password",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409

    invalid = client.post(
        "/api/v1/auth/login",
        json={"email": "duplicate@example.com", "password": "wrong-password"},
    )
    assert invalid.status_code == 401


def test_registration_sends_welcome_email(monkeypatch: pytest.MonkeyPatch):
    send_email = AsyncMock()
    monkeypatch.setattr(auth, "send_welcome_email", send_email)

    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Welcome User",
            "email": "welcome@example.com",
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )

    assert response.status_code == 201
    assert response.json()["welcome_email_queued"] is True
    send_email.assert_awaited_once_with("welcome@example.com", "Welcome User")


def test_registration_succeeds_when_welcome_email_delivery_fails(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    send_email = AsyncMock(side_effect=WelcomeEmailError("SMTP unavailable"))
    monkeypatch.setattr(auth, "send_welcome_email", send_email)

    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Mail Failure User",
            "email": "mail-failure@example.com",
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )

    assert response.status_code == 201
    # Delivery happens after the response, so the API only reports that it was queued.
    assert response.json()["welcome_email_queued"] is True
    send_email.assert_awaited_once_with("mail-failure@example.com", "Mail Failure User")
    assert "Welcome email was not delivered" in caplog.text
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "mail-failure@example.com", "password": "strong-password"},
    ).status_code == 200


def test_profile_requires_valid_token():
    assert client.get("/api/v1/users/me").status_code == 401
    assert client.get(
        "/api/v1/users/me",
        headers={"Authorization": "Bearer invalid-token"},
    ).status_code == 401


def test_base_currency_cannot_change_after_transactions_exist():
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Currency Snapshot User",
            "email": "currency-snapshot@example.com",
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )
    assert registration.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "currency-snapshot@example.com", "password": "strong-password"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    created = client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "type": "expense",
            "description": "Historical purchase",
            "amount": "100",
            "currency": "PKR",
            "category": "Shopping",
            "transaction_date": "2026-11-20",
        },
    )
    assert created.status_code == 201

    response = client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"base_currency": "USD"},
    )
    assert response.status_code == 409
    assert client.get("/api/v1/users/me", headers=headers).json()["base_currency"] == "PKR"


def test_base_currency_cannot_change_after_budgets_or_goals_exist():
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Budget Currency User",
            "email": "budget-currency@example.com",
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "budget-currency@example.com", "password": "strong-password"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    budget = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={"month": "2026-11", "category": "Groceries", "limit_amount": "5000"},
    )
    assert budget.status_code == 201
    assert client.patch(
        "/api/v1/users/me", headers=headers, json={"base_currency": "USD"}
    ).status_code == 409
