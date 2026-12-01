from decimal import Decimal, ROUND_HALF_UP


def budget_status(
    budget: dict,
    transactions: list[dict],
) -> dict:
    spent = sum(
        (
            Decimal(item["amount_in_base_currency"])
            for item in transactions
            if item["type"] == "expense"
            and item["category"].casefold() == budget["category"].casefold()
            and str(item["transaction_date"]).startswith(budget["month"])
            and item["base_currency"] == budget["currency"]
        ),
        Decimal("0"),
    ).quantize(Decimal("0.01"))
    limit = Decimal(budget["limit_amount"])
    remaining = limit - spent
    percentage = (
        (spent / limit * Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if limit
        else Decimal("0")
    )
    if spent >= limit:
        alert_status = "exceeded"
    elif percentage >= Decimal("80"):
        alert_status = "approaching"
    else:
        alert_status = "on_track"

    return {
        "id": str(budget["_id"]),
        "month": budget["month"],
        "category": budget["category"],
        "limit_amount": format(limit, ".2f"),
        "currency": budget["currency"],
        "spent_amount": format(spent, ".2f"),
        "remaining_amount": format(remaining, ".2f"),
        "percent_used": format(percentage, ".2f"),
        "alert_status": alert_status,
    }


def goal_progress(goal: dict) -> dict:
    target = Decimal(goal["target_amount"])
    saved = Decimal(goal["saved_amount"])
    remaining = max(target - saved, Decimal("0"))
    percentage = min(
        saved / target * Decimal("100"),
        Decimal("100"),
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return {
        "id": str(goal["_id"]),
        "name": goal["name"],
        "target_amount": format(target, ".2f"),
        "saved_amount": format(saved, ".2f"),
        "remaining_amount": format(remaining, ".2f"),
        "currency": goal["currency"],
        "percent_complete": format(percentage, ".2f"),
        "target_date": goal.get("target_date"),
    }
