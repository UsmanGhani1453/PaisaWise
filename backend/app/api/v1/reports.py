import csv
from io import StringIO

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from app.api.v1.auth import get_current_user
from app.repositories.transactions import list_transactions

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/transactions.csv")
async def export_transactions_csv(current_user: dict = Depends(get_current_user)):
    transactions = await list_transactions(current_user["id"])
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Date", "Type", "Description", "Category", "Amount", "Currency",
        "Base currency", "Amount in base currency",
    ])
    for item in transactions:
        writer.writerow([
            item["transaction_date"], item["type"], item["description"],
            item["category"], item["amount"], item["currency"],
            item["base_currency"], item["amount_in_base_currency"],
        ])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="paisawise-transactions.csv"'},
    )
