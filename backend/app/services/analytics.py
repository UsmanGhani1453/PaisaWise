from collections import defaultdict
from decimal import Decimal


def calculate_summary(
    transactions: list[dict],
    base_currency: str,
    month: str | None = None,
) -> dict:
    income = Decimal("0")
    expenses = Decimal("0")

    for transaction in transactions:
        transaction_date = str(transaction["transaction_date"])
        if month is not None and not transaction_date.startswith(month):
            continue
        amount = Decimal(transaction["amount_in_base_currency"])
        if transaction["type"] == "income":
            income += amount
        else:
            expenses += amount

    return {
        "base_currency": base_currency,
        "income": format(income, ".2f"),
        "expenses": format(expenses, ".2f"),
        "balance": format(income - expenses, ".2f"),
        "savings": format(income - expenses, ".2f"),
    }


def calculate_category_breakdown(
    transactions: list[dict],
    month: str | None = None,
) -> list[dict]:
    totals: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))
    for transaction in transactions:
        if transaction["type"] != "expense":
            continue
        if month is not None and not str(transaction["transaction_date"]).startswith(month):
            continue
        totals[transaction["category"]] += Decimal(transaction["amount_in_base_currency"])

    grand_total = sum(totals.values(), Decimal("0"))
    categories = []
    for category, amount in sorted(totals.items(), key=lambda item: item[1], reverse=True):
        percentage = (amount / grand_total * Decimal("100")).quantize(Decimal("0.01")) if grand_total else Decimal("0")
        categories.append({
            "category": category,
            "amount": format(amount, ".2f"),
            "percentage": format(percentage, ".2f"),
        })
    return categories


def calculate_monthly_trends(transactions: list[dict], months: int = 6) -> list[dict]:
    monthly: dict[str, dict[str, Decimal]] = {}
    for transaction in transactions:
        month = str(transaction["transaction_date"])[:7]
        values = monthly.setdefault(month, {"income": Decimal("0"), "expense": Decimal("0")})
        values[transaction["type"]] += Decimal(transaction["amount_in_base_currency"])

    if monthly:
        ordered_months = sorted(monthly)[-months:]
    else:
        ordered_months = []

    from datetime import date

    result = []
    for month in ordered_months:
        values = monthly[month]
        year, month_number = map(int, month.split("-"))
        month_name = date(year, month_number, 1).strftime("%b")
        result.append({
            "month": month_name,
            "year_month": month,
            "income": float(values["income"]),
            "expense": float(values["expense"]),
        })
    return result
