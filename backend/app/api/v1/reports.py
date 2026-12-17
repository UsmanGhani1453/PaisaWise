import csv
from io import StringIO

from fastapi import APIRouter
from fastapi.responses import Response

from app.api.v1.auth import CurrentUser
from app.repositories.transactions import list_transactions

router = APIRouter(prefix="/reports", tags=["Reports"])

# Spreadsheet apps execute cells that start with these characters as formulas.
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_cell(value: str) -> str:
    """Neutralize user text so it is shown as text, not run as a formula."""
    return f"'{value}" if value.startswith(_FORMULA_PREFIXES) else value


@router.get("/transactions.csv")
async def export_transactions_csv(current_user: CurrentUser):
    transactions = await list_transactions(current_user["id"])
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Date", "Type", "Description", "Category", "Amount", "Currency",
        "Base currency", "Amount in base currency",
    ])
    for item in transactions:
        writer.writerow([
            item["transaction_date"], item["type"], _safe_cell(item["description"]),
            _safe_cell(item["category"]), item["amount"], item["currency"],
            item["base_currency"], item["amount_in_base_currency"],
        ])
    return Response(
        # A UTF-8 byte-order mark lets Excel display non-ASCII text correctly.
        content="\ufeff" + output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="paisawise-transactions.csv"'},
    )
