from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.v1.auth import get_current_user
from app.repositories.transactions import (
    create_transaction,
    delete_transaction,
    find_transaction,
    list_transactions,
    update_transaction,
)
from app.schemas.transactions import (
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate,
)
from app.services.currency import convert_amount

router = APIRouter(prefix="/transactions", tags=["Transactions"])


def _conversion(amount: Decimal, currency: str, base_currency: str) -> tuple[Decimal, Decimal]:
    return convert_amount(amount, currency, base_currency)


@router.get("", response_model=list[TransactionResponse])
async def get_transactions(
    type: str | None = Query(default=None, pattern="^(income|expense)$"),
    category: str | None = None,
    search: str | None = None,
    current_user: dict = Depends(get_current_user),
):
    return await list_transactions(
        current_user["id"],
        transaction_type=type,
        category=category,
        search=search,
    )


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
async def add_transaction(
    payload: TransactionCreate,
    current_user: dict = Depends(get_current_user),
):
    amount = payload.amount.quantize(Decimal("0.01"))
    base_currency = current_user["base_currency"]
    amount_in_base, rate = _conversion(amount, payload.currency, base_currency)
    document = {
        "_id": None,
        "user_id": current_user["id"],
        "type": payload.type,
        "description": payload.description.strip(),
        "amount": str(amount),
        "currency": payload.currency,
        "base_currency": base_currency,
        "exchange_rate_to_base": str(rate),
        "amount_in_base_currency": str(amount_in_base),
        "category": payload.category.strip(),
        "transaction_date": payload.transaction_date,
    }
    return await create_transaction(document)


@router.get("/{transaction_id}", response_model=TransactionResponse)
async def get_transaction(
    transaction_id: str,
    current_user: dict = Depends(get_current_user),
):
    document = await find_transaction(current_user["id"], transaction_id)
    if document is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
    from app.repositories.transactions import _public_transaction
    return _public_transaction(document)


@router.patch("/{transaction_id}", response_model=TransactionResponse)
async def edit_transaction(
    transaction_id: str,
    payload: TransactionUpdate,
    current_user: dict = Depends(get_current_user),
):
    document = await find_transaction(current_user["id"], transaction_id)
    if document is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")

    updates = {
        key: value
        for key, value in payload.model_dump(exclude_none=True).items()
        if value is not None
    }
    if "description" in updates:
        updates["description"] = updates["description"].strip()
    if "category" in updates:
        updates["category"] = updates["category"].strip()
    if "amount" in updates:
        updates["amount"] = str(updates["amount"].quantize(Decimal("0.01")))

    amount = Decimal(updates.get("amount", document["amount"]))
    currency = updates.get("currency", document["currency"])
    base_currency = document["base_currency"]
    amount_in_base, rate = _conversion(amount, currency, base_currency)
    updates["exchange_rate_to_base"] = str(rate)
    updates["amount_in_base_currency"] = str(amount_in_base)

    updated = await update_transaction(current_user["id"], transaction_id, updates)
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
    return updated


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_transaction(
    transaction_id: str,
    current_user: dict = Depends(get_current_user),
):
    deleted = await delete_transaction(current_user["id"], transaction_id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
