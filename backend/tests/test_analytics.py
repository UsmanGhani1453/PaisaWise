from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def create_user_and_login(email: str, name: str = "Analytics User") -> dict[str, str]:
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "name": name,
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


def test_dashboard_and_category_analytics_use_stored_conversions():
    headers = create_user_and_login("analytics-conversions@example.com")
    transactions = [
        ("income", "Salary", "100000", "PKR", "Income", "2026-11-01"),
        ("expense", "Groceries", "10000", "PKR", "Groceries", "2026-11-10"),
        ("expense", "Online purchase", "50", "USD", "Shopping", "2026-11-20"),
    ]
    for type_name, description, amount, currency, category, transaction_date in transactions:
        response = client.post(
            "/api/v1/transactions",
            headers=headers,
            json={
                "type": type_name,
                "description": description,
                "amount": amount,
                "currency": currency,
                "category": category,
                "transaction_date": transaction_date,
            },
        )
        assert response.status_code == 201

    summary = client.get(
        "/api/v1/dashboard/summary",
        headers=headers,
        params={"month": "2026-11"},
    )
    assert summary.status_code == 200
    assert summary.json() == {
        "base_currency": "PKR",
        "income": "100000.00",
        "expenses": "24000.00",
        "balance": "76000.00",
        "savings": "76000.00",
    }

    categories = client.get(
        "/api/v1/analytics/categories",
        headers=headers,
        params={"month": "2026-11"},
    )
    assert categories.status_code == 200
    assert categories.json()[0] == {
        "category": "Shopping",
        "amount": "14000.00",
        "percentage": "58.33",
    }
    assert categories.json()[1]["category"] == "Groceries"


def test_trends_are_grouped_by_transaction_month():
    headers = create_user_and_login("analytics-trends@example.com")
    for month, amount in (("2026-09", "3000"), ("2026-10", "4000"), ("2026-11", "5000")):
        response = client.post(
            "/api/v1/transactions",
            headers=headers,
            json={
                "type": "expense",
                "description": f"Expense {month}",
                "amount": amount,
                "currency": "PKR",
                "category": "Bills",
                "transaction_date": f"{month}-15",
            },
        )
        assert response.status_code == 201

    trends = client.get(
        "/api/v1/analytics/trends",
        headers=headers,
        params={"months": 3},
    )
    assert trends.status_code == 200
    assert trends.json() == [
        {"month": "Sep", "year_month": "2026-09", "income": 0.0, "expense": 3000.0},
        {"month": "Oct", "year_month": "2026-10", "income": 0.0, "expense": 4000.0},
        {"month": "Nov", "year_month": "2026-11", "income": 0.0, "expense": 5000.0},
    ]


def test_analytics_requires_authentication():
    assert client.get("/api/v1/dashboard/summary").status_code == 401
    assert client.get("/api/v1/analytics/categories").status_code == 401
    assert client.get("/api/v1/analytics/trends").status_code == 401


def test_analytics_rejects_invalid_month_number():
    headers = create_user_and_login("analytics-month-validation@example.com")
    assert client.get(
        "/api/v1/dashboard/summary", headers=headers, params={"month": "2026-13"}
    ).status_code == 422
    assert client.get(
        "/api/v1/analytics/categories", headers=headers, params={"month": "2026-00"}
    ).status_code == 422
