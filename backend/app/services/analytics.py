from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

CENT = Decimal("0.01")
ZERO = Decimal(0)


def _month_of(transaction: dict) -> str:
    return str(transaction["transaction_date"])[:7]


def _next_month(month: str) -> str:
    year, month_number = map(int, month.split("-"))
    if month_number == 12:
        return f"{year + 1}-01"
    return f"{year}-{month_number + 1:02d}"


def _month_range(first: str, last: str) -> list[str]:
    """Every calendar month from ``first`` to ``last`` inclusive (``YYYY-MM``)."""
    months = []
    current = first
    while current <= last:
        months.append(current)
        current = _next_month(current)
    return months


def calculate_summary(
    transactions: list[dict],
    base_currency: str,
    month: str | None = None,
) -> dict:
    income = ZERO
    expenses = ZERO

    for transaction in transactions:
        if month is not None and _month_of(transaction) != month:
            continue
        amount = Decimal(transaction["amount_in_base_currency"])
        if transaction["type"] == "income":
            income += amount
        else:
            expenses += amount

    balance = income - expenses
    return {
        "base_currency": base_currency,
        "income": format(income, ".2f"),
        "expenses": format(expenses, ".2f"),
        # Balance can be negative when spending exceeds income; savings cannot.
        "balance": format(balance, ".2f"),
        "savings": format(max(balance, ZERO), ".2f"),
    }


def calculate_category_breakdown(
    transactions: list[dict],
    month: str | None = None,
) -> list[dict]:
    totals: dict[str, Decimal] = defaultdict(lambda: ZERO)
    for transaction in transactions:
        if transaction["type"] != "expense":
            continue
        if month is not None and _month_of(transaction) != month:
            continue
        totals[transaction["category"]] += Decimal(transaction["amount_in_base_currency"])

    grand_total = sum(totals.values(), ZERO)
    categories = []
    for category, amount in sorted(totals.items(), key=lambda item: item[1], reverse=True):
        percentage = (
            (amount / grand_total * Decimal(100)).quantize(CENT, rounding=ROUND_HALF_UP)
            if grand_total
            else ZERO
        )
        categories.append({
            "category": category,
            "amount": format(amount, ".2f"),
            "percentage": format(percentage, ".2f"),
        })
    return categories


def calculate_monthly_trends(transactions: list[dict], months: int = 6) -> list[dict]:
    """Income and expenses for the latest ``months`` calendar months with activity.

    Months inside the range that have no transactions are reported as zero
    instead of being skipped, so the chart's time axis stays continuous.
    """
    monthly: dict[str, dict[str, Decimal]] = defaultdict(
        lambda: {"income": ZERO, "expense": ZERO}
    )
    for transaction in transactions:
        monthly[_month_of(transaction)][transaction["type"]] += Decimal(
            transaction["amount_in_base_currency"]
        )
    if not monthly:
        return []

    ordered_months = _month_range(min(monthly), max(monthly))[-months:]
    result = []
    for month in ordered_months:
        values = monthly.get(month, {"income": ZERO, "expense": ZERO})
        year, month_number = map(int, month.split("-"))
        result.append({
            "month": date(year, month_number, 1).strftime("%b"),
            "year_month": month,
            "income": float(values["income"]),
            "expense": float(values["expense"]),
        })
    return result


def _linear_regression_next(values: list[Decimal]) -> Decimal:
    """Least-squares line through (0, v0)...(n-1, vn-1), evaluated at x = n."""
    count = len(values)
    mean_x = Decimal(count - 1) / 2
    mean_y = sum(values, ZERO) / count
    numerator = sum(
        ((Decimal(index) - mean_x) * (value - mean_y) for index, value in enumerate(values)),
        ZERO,
    )
    denominator = sum(((Decimal(index) - mean_x) ** 2 for index in range(count)), ZERO)
    slope = numerator / denominator if denominator else ZERO
    return mean_y + slope * (Decimal(count) - mean_x)


def forecast_monthly_spending(
    transactions: list[dict],
    lookback_months: int = 6,
    today: date | None = None,
) -> dict:
    """Forecast next month's spending from recent complete months.

    Uses linear regression when at least four months are available, otherwise
    an average. The current month is excluded while it is still in progress
    (unless it is the only month with data), and months without expenses
    inside the observed range count as zero spending.
    """
    monthly_expenses: dict[str, Decimal] = defaultdict(lambda: ZERO)
    for transaction in transactions:
        if transaction["type"] == "expense":
            monthly_expenses[_month_of(transaction)] += Decimal(
                transaction["amount_in_base_currency"]
            )

    current_month = (today or date.today()).strftime("%Y-%m")
    if len(monthly_expenses) > 1:
        monthly_expenses.pop(current_month, None)

    if monthly_expenses:
        months = _month_range(min(monthly_expenses), max(monthly_expenses))[-lookback_months:]
    else:
        months = []
    observed = [(month, monthly_expenses.get(month, ZERO)) for month in months]

    if len(observed) >= 4:
        prediction = _linear_regression_next([amount for _, amount in observed])
        predicted = max(prediction, ZERO).quantize(CENT, rounding=ROUND_HALF_UP)
        method = "linear_regression"
    else:
        average = (
            sum((amount for _, amount in observed), ZERO) / Decimal(len(observed))
            if observed else ZERO
        )
        predicted = average.quantize(CENT, rounding=ROUND_HALF_UP)
        method = "simple_moving_average"

    return {
        "method": method,
        "lookback_months": len(observed),
        "months_used": [month for month, _ in observed],
        "predicted_expense": format(predicted, ".2f"),
        "note": (
            "Linear regression over recent monthly expenses; estimate may differ from actual spending."
            if method == "linear_regression"
            else "Baseline estimate from observed monthly expenses; add at least four months of history for regression."
        ),
    }
