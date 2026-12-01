from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def authenticated_user(name: str, email: str) -> dict[str, str]:
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "strong-password",
            "base_currency": "PKR",
        },
    )
    assert registered.status_code in (201, 409)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "strong-password"},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_create_usd_expense_uses_fixed_conversion_snapshot():
    headers = authenticated_user("Transaction One", "transaction-one@example.com")
    response = client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "type": "expense",
            "description": "Online shopping",
            "amount": "50.00",
            "currency": "USD",
            "category": "Shopping",
            "transaction_date": "2026-11-29",
        },
    )
    assert response.status_code == 201
    transaction = response.json()
    assert transaction["amount"] == "50.00"
    assert transaction["currency"] == "USD"
    assert transaction["base_currency"] == "PKR"
    assert transaction["exchange_rate_to_base"] == "280.000000"
    assert transaction["amount_in_base_currency"] == "14000.00"


def test_list_filter_update_and_delete_transaction():
    headers = authenticated_user("Transaction Two", "transaction-two@example.com")
    created = client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "type": "expense",
            "description": "Carrefour groceries",
            "amount": "12500.50",
            "currency": "PKR",
            "category": "Groceries",
            "transaction_date": "2026-11-28",
        },
    )
    assert created.status_code == 201
    transaction_id = created.json()["id"]

    listed = client.get(
        "/api/v1/transactions",
        headers=headers,
        params={"type": "expense", "category": "Groceries", "search": "Carrefour"},
    )
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    updated = client.patch(
        f"/api/v1/transactions/{transaction_id}",
        headers=headers,
        json={"amount": "15000.25", "description": "Updated groceries"},
    )
    assert updated.status_code == 200
    assert updated.json()["amount"] == "15000.25"
    assert updated.json()["amount_in_base_currency"] == "15000.25"
    assert updated.json()["description"] == "Updated groceries"

    deleted = client.delete(
        f"/api/v1/transactions/{transaction_id}",
        headers=headers,
    )
    assert deleted.status_code == 204
    assert client.get(
        f"/api/v1/transactions/{transaction_id}",
        headers=headers,
    ).status_code == 404


def test_transaction_owner_isolation():
    owner_headers = authenticated_user("Owner", "transaction-owner@example.com")
    other_headers = authenticated_user("Other", "transaction-other@example.com")
    created = client.post(
        "/api/v1/transactions",
        headers=owner_headers,
        json={
            "type": "income",
            "description": "Salary",
            "amount": "100000",
            "currency": "PKR",
            "category": "Income",
            "transaction_date": "2026-11-29",
        },
    )
    assert created.status_code == 201
    transaction_id = created.json()["id"]

    assert client.get(
        f"/api/v1/transactions/{transaction_id}",
        headers=other_headers,
    ).status_code == 404
    assert client.patch(
        f"/api/v1/transactions/{transaction_id}",
        headers=other_headers,
        json={"amount": "1"},
    ).status_code == 404
    assert client.delete(
        f"/api/v1/transactions/{transaction_id}",
        headers=other_headers,
    ).status_code == 404


def test_transaction_requires_authentication():
    assert client.get("/api/v1/transactions").status_code == 401
    assert client.post(
        "/api/v1/transactions",
        json={
            "type": "expense",
            "description": "Test",
            "amount": "10",
            "currency": "PKR",
            "category": "Shopping",
            "transaction_date": "2026-11-29",
        },
    ).status_code == 401


def test_search_treats_regex_metacharacters_as_literal_text():
    headers = authenticated_user("Regex Search User", "transaction-regex@example.com")
    for description in ("Coffee shop", "CoffeeXshop", "Coffee shop (work)"):
        response = client.post(
            "/api/v1/transactions",
            headers=headers,
            json={
                "type": "expense",
                "description": description,
                "amount": "100",
                "currency": "PKR",
                "category": "Food",
                "transaction_date": "2026-11-20",
            },
        )
        assert response.status_code == 201

    results = client.get(
        "/api/v1/transactions",
        headers=headers,
        params={"search": "Coffee.shop"},
    )
    assert results.status_code == 200
    assert results.json() == []
