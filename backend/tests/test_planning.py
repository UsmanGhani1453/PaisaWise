from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def create_account(email: str) -> dict[str, str]:
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Planning User",
            "email": email,
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )
    assert registration.status_code in (201, 409)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "strong-password"},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_budget_calculates_spend_remaining_and_alerts():
    headers = create_account("planning-budget@example.com")
    budget = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={"month": "2026-11", "category": "Groceries", "limit_amount": "10000"},
    )
    assert budget.status_code == 201
    budget_id = budget.json()["id"]
    assert budget.json()["alert_status"] == "on_track"
    assert budget.json()["spent_amount"] == "0.00"

    expense = client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "type": "expense",
            "description": "Grocery run",
            "amount": "8500.50",
            "currency": "PKR",
            "category": "Groceries",
            "transaction_date": "2026-11-20",
        },
    )
    assert expense.status_code == 201

    approaching = client.get(
        "/api/v1/budgets",
        headers=headers,
        params={"month": "2026-11"},
    ).json()[0]
    assert approaching["spent_amount"] == "8500.50"
    assert approaching["remaining_amount"] == "1499.50"
    assert approaching["percent_used"] == "85.01"
    assert approaching["alert_status"] == "approaching"

    client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "type": "expense",
            "description": "More groceries",
            "amount": "2000",
            "currency": "PKR",
            "category": "Groceries",
            "transaction_date": "2026-11-21",
        },
    )
    exceeded = client.get("/api/v1/budgets", headers=headers).json()[0]
    assert exceeded["spent_amount"] == "10500.50"
    assert exceeded["remaining_amount"] == "-500.50"
    assert exceeded["alert_status"] == "exceeded"

    changed = client.patch(
        f"/api/v1/budgets/{budget_id}",
        headers=headers,
        json={"limit_amount": "14000"},
    )
    assert changed.status_code == 200
    assert changed.json()["alert_status"] == "on_track"
    assert client.delete(f"/api/v1/budgets/{budget_id}", headers=headers).status_code == 204


def test_budget_duplicate_and_owner_isolation():
    owner_headers = create_account("planning-owner@example.com")
    other_headers = create_account("planning-other@example.com")
    created = client.post(
        "/api/v1/budgets",
        headers=owner_headers,
        json={"month": "2026-11", "category": "Bills", "limit_amount": "5000"},
    )
    assert created.status_code == 201
    duplicate = client.post(
        "/api/v1/budgets",
        headers=owner_headers,
        json={"month": "2026-11", "category": "bills", "limit_amount": "6000"},
    )
    assert duplicate.status_code == 409
    assert client.patch(
        f"/api/v1/budgets/{created.json()['id']}",
        headers=other_headers,
        json={"limit_amount": "1"},
    ).status_code == 404
    assert client.delete(
        f"/api/v1/budgets/{created.json()['id']}",
        headers=other_headers,
    ).status_code == 404


def test_saving_goal_progress_crud_and_owner_isolation():
    owner_headers = create_account("planning-goal@example.com")
    other_headers = create_account("planning-goal-other@example.com")
    created = client.post(
        "/api/v1/goals",
        headers=owner_headers,
        json={
            "name": "Emergency fund",
            "target_amount": "100000",
            "saved_amount": "25000",
            "target_date": "2027-06-01",
        },
    )
    assert created.status_code == 201
    goal = created.json()
    goal_id = goal["id"]
    assert goal["remaining_amount"] == "75000.00"
    assert goal["percent_complete"] == "25.00"
    assert goal["currency"] == "PKR"
    assert client.get(f"/api/v1/goals/{goal_id}", headers=owner_headers).status_code == 200

    updated = client.patch(
        f"/api/v1/goals/{goal_id}",
        headers=owner_headers,
        json={"saved_amount": "110000"},
    )
    assert updated.status_code == 200
    assert updated.json()["remaining_amount"] == "0.00"
    assert updated.json()["percent_complete"] == "100.00"

    assert client.get(f"/api/v1/goals/{goal_id}", headers=other_headers).status_code == 404
    assert client.patch(
        f"/api/v1/goals/{goal_id}",
        headers=other_headers,
        json={"name": "Hijacked"},
    ).status_code == 404
    assert client.delete(f"/api/v1/goals/{goal_id}", headers=other_headers).status_code == 404
    assert client.delete(f"/api/v1/goals/{goal_id}", headers=owner_headers).status_code == 204


def test_planning_endpoints_require_authentication():
    assert client.get("/api/v1/budgets").status_code == 401
    assert client.post(
        "/api/v1/goals",
        json={"name": "Trip", "target_amount": "1000"},
    ).status_code == 401
