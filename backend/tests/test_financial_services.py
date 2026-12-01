from decimal import Decimal

from app.services.analytics import forecast_monthly_spending
from app.services.currency import convert_amount


def test_spending_forecast_uses_average_of_last_three_observed_months():
    transactions = [
        {"type": "expense", "transaction_date": "2026-01-02", "amount_in_base_currency": "100.00"},
        {"type": "expense", "transaction_date": "2026-02-02", "amount_in_base_currency": "200.00"},
        {"type": "expense", "transaction_date": "2026-03-02", "amount_in_base_currency": "300.00"},
        {"type": "expense", "transaction_date": "2026-04-02", "amount_in_base_currency": "900.00"},
        {"type": "income", "transaction_date": "2026-04-03", "amount_in_base_currency": "5000.00"},
    ]
    result = forecast_monthly_spending(transactions, lookback_months=3)
    assert result["method"] == "simple_moving_average"
    assert result["months_used"] == ["2026-02", "2026-03", "2026-04"]
    assert result["predicted_expense"] == "466.67"


def test_spending_forecast_without_expenses_returns_zero():
    assert forecast_monthly_spending([])["predicted_expense"] == "0.00"


def test_currency_conversion_uses_configured_decimal_rate():
    converted, rate = convert_amount(Decimal("10"), "USD", "PKR")
    assert converted == Decimal("2800.00")
    assert rate == Decimal("280.000000")


def test_spending_forecast_uses_linear_regression_with_four_months_of_history():
    transactions = [
        {"type": "expense", "transaction_date": f"2026-0{month}-10", "amount_in_base_currency": f"{month * 100}.00"}
        for month in range(1, 5)
    ]
    result = forecast_monthly_spending(transactions, lookback_months=6)
    assert result["method"] == "linear_regression"
    assert result["predicted_expense"] == "500.00"
