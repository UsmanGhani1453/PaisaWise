from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_csv_report_requires_authentication():
    assert client.get("/api/v1/reports/transactions.csv").status_code == 401


def test_csv_report_exports_authenticated_users_transactions():
    client.post("/api/v1/auth/register", json={
        "name": "Report User", "email": "report-user@example.com",
        "password": "strong-password", "base_currency": "PKR",
    })
    login = client.post("/api/v1/auth/login", json={
        "email": "report-user@example.com", "password": "strong-password",
    })
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    created = client.post("/api/v1/transactions", headers=headers, json={
        "type": "expense", "description": "CSV test purchase",
        "amount": "125.50", "currency": "PKR", "category": "Shopping",
        "transaction_date": "2026-11-21",
    })
    assert created.status_code == 201
    response = client.get("/api/v1/reports/transactions.csv", headers=headers)
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "CSV test purchase" in response.text
    assert "paisawise-transactions.csv" in response.headers["content-disposition"]


def test_csv_report_neutralizes_spreadsheet_formulas():
    client.post("/api/v1/auth/register", json={
        "name": "Formula User", "email": "formula-user@example.com",
        "password": "strong-password", "base_currency": "PKR",
    })
    login = client.post("/api/v1/auth/login", json={
        "email": "formula-user@example.com", "password": "strong-password",
    })
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    created = client.post("/api/v1/transactions", headers=headers, json={
        "type": "expense", "description": "=CMD|' /C calc'!A0",
        "amount": "50.00", "currency": "PKR", "category": "+Malicious",
        "transaction_date": "2026-11-22",
    })
    assert created.status_code == 201
    response = client.get("/api/v1/reports/transactions.csv", headers=headers)
    assert response.status_code == 200
    assert "'=CMD|' /C calc'!A0" in response.text
    assert "'+Malicious" in response.text
