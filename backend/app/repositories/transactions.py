from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from pymongo import ReturnDocument

from app.db import mongodb

_memory_transactions: dict[str, dict[str, Any]] = {}


def _public_transaction(document: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(document["_id"]),
        "type": document["type"],
        "description": document["description"],
        "amount": str(document["amount"]),
        "currency": document["currency"],
        "base_currency": document["base_currency"],
        "exchange_rate_to_base": str(document["exchange_rate_to_base"]),
        "amount_in_base_currency": str(document["amount_in_base_currency"]),
        "category": document["category"],
        "transaction_date": document["transaction_date"],
        "created_at": document["created_at"],
    }


async def create_transaction(document: dict[str, Any]) -> dict[str, Any]:
    if not document.get("_id"):
        document["_id"] = uuid4().hex
    document["created_at"] = datetime.now(timezone.utc)

    if mongodb.database is not None:
        await mongodb.database.transactions.insert_one(document)
    else:
        _memory_transactions[str(document["_id"])] = document
    return _public_transaction(document)


async def list_transactions(
    user_id: str,
    transaction_type: str | None = None,
    category: str | None = None,
    search: str | None = None,
) -> list[dict[str, Any]]:
    if mongodb.database is not None:
        query: dict[str, Any] = {"user_id": user_id}
        if transaction_type:
            query["type"] = transaction_type
        if category:
            query["category"] = {"$regex": f"^{category}$", "$options": "i"}
        if search:
            query["description"] = {"$regex": search, "$options": "i"}
        cursor = mongodb.database.transactions.find(query).sort("transaction_date", -1)
        documents = await cursor.to_list(length=500)
    else:
        documents = [
            document
            for document in _memory_transactions.values()
            if document["user_id"] == user_id
        ]
        if transaction_type:
            documents = [item for item in documents if item["type"] == transaction_type]
        if category:
            documents = [
                item for item in documents
                if item["category"].lower() == category.lower()
            ]
        if search:
            needle = search.lower()
            documents = [
                item for item in documents
                if needle in item["description"].lower()
            ]
        documents.sort(key=lambda item: item["transaction_date"], reverse=True)

    return [_public_transaction(document) for document in documents]


async def find_transaction(user_id: str, transaction_id: str) -> dict[str, Any] | None:
    if mongodb.database is not None:
        document = await mongodb.database.transactions.find_one(
            {"_id": transaction_id, "user_id": user_id}
        )
    else:
        document = _memory_transactions.get(transaction_id)
        if document is not None and document["user_id"] != user_id:
            document = None
    return document


async def update_transaction(
    user_id: str,
    transaction_id: str,
    updates: dict[str, Any],
) -> dict[str, Any] | None:
    document = await find_transaction(user_id, transaction_id)
    if document is None:
        return None
    document.update(updates)

    if mongodb.database is not None:
        updated = await mongodb.database.transactions.find_one_and_update(
            {"_id": transaction_id, "user_id": user_id},
            {"$set": updates},
            return_document=ReturnDocument.AFTER,
        )
        document = updated

    return _public_transaction(document) if document else None


async def delete_transaction(user_id: str, transaction_id: str) -> bool:
    document = await find_transaction(user_id, transaction_id)
    if document is None:
        return False
    if mongodb.database is not None:
        result = await mongodb.database.transactions.delete_one(
            {"_id": transaction_id, "user_id": user_id}
        )
        return result.deleted_count == 1
    del _memory_transactions[transaction_id]
    return True
