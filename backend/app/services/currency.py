from decimal import Decimal, ROUND_HALF_UP


EXCHANGE_RATES: dict[str, Decimal] = {
    "PKR": Decimal("1"),
    "USD": Decimal("280"),
}


def convert_amount(amount: Decimal, source: str, target: str) -> tuple[Decimal, Decimal]:
    if source not in EXCHANGE_RATES or target not in EXCHANGE_RATES:
        raise ValueError("Unsupported currency")

    if source == "PKR" and target == "USD":
        rate = Decimal("1") / EXCHANGE_RATES["USD"]
    elif source == "USD" and target == "PKR":
        rate = EXCHANGE_RATES["USD"]
    else:
        rate = Decimal("1")

    converted = (amount * rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return converted, rate.quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)
