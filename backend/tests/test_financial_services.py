from datetime import date
from decimal import Decimal

from app.services.analytics import (
    calculate_monthly_trends,
    calculate_summary,
    forecast_monthly_spending,
)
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
    converted, rate = convert_amount(Decimal(10), "USD", "PKR")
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


def test_spending_forecast_excludes_in_progress_month_and_fills_zero_months():
    transactions = [
        {"type": "expense", "transaction_date": "2026-08-10", "amount_in_base_currency": "300.00"},
        {"type": "expense", "transaction_date": "2026-10-10", "amount_in_base_currency": "300.00"},
        {"type": "expense", "transaction_date": "2026-11-02", "amount_in_base_currency": "20.00"},
    ]
    result = forecast_monthly_spending(
        transactions, lookback_months=6, today=date(2026, 11, 5)
    )
    assert result["months_used"] == ["2026-08", "2026-09", "2026-10"]
    assert result["predicted_expense"] == "200.00"


def test_monthly_trends_fill_inactive_months_and_clamp_negative_savings():
    transactions = [
        {"type": "income", "transaction_date": "2026-09-01", "amount_in_base_currency": "100.00"},
        {"type": "expense", "transaction_date": "2026-11-01", "amount_in_base_currency": "250.00"},
    ]
    trends = calculate_monthly_trends(transactions, months=6)
    assert [point["year_month"] for point in trends] == ["2026-09", "2026-10", "2026-11"]
    assert trends[1]["income"] == 0.0
    assert trends[1]["expense"] == 0.0

    summary = calculate_summary(transactions, "PKR")
    assert summary["balance"] == "-150.00"
    assert summary["savings"] == "0.00"
