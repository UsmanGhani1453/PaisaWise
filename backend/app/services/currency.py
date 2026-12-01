from decimal import Decimal, ROUND_HALF_UP

from app.core.config import settings


def convert_amount(amount: Decimal, source: str, target: str) -> tuple[Decimal, Decimal]:
    if source not in {"PKR", "USD"} or target not in {"PKR", "USD"}:
        raise ValueError("Unsupported currency")

    usd_to_pkr = settings.usd_to_pkr_rate
    if source == "PKR" and target == "USD":
        rate = Decimal("1") / usd_to_pkr
    elif source == "USD" and target == "PKR":
        rate = usd_to_pkr
    else:
        rate = Decimal("1")

    converted = (amount * rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return converted, rate.quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)
