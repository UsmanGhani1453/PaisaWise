import re
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from pymongo import ReturnDocument

from app.db import mongodb
from app.repositories.encoding import to_storage

_memory_transactions: dict[str, dict[str, Any]] = {}


def public_transaction(document: dict[str, Any]) -> dict[str, Any]:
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
        "transaction_date": str(document["transaction_date"]),
        "created_at": document["created_at"],
    }


async def create_transaction(fields: dict[str, Any]) -> dict[str, Any]:
    document = to_storage(fields)
    document["_id"] = uuid4().hex
    document["created_at"] = datetime.now(UTC)
    if mongodb.database is not None:
        await mongodb.database.transactions.insert_one(document)
    else:
        _memory_transactions[document["_id"]] = document
    return public_transaction(document)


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
            query["category"] = {"$regex": f"^{re.escape(category)}$", "$options": "i"}
        if search:
            query["description"] = {"$regex": re.escape(search), "$options": "i"}
        cursor = mongodb.database.transactions.find(query).sort("transaction_date", -1)
        documents = await cursor.to_list(length=None)
    else:
        documents = [
            document for document in _memory_transactions.values()
            if document["user_id"] == user_id
        ]
        if transaction_type:
            documents = [item for item in documents if item["type"] == transaction_type]
        if category:
            documents = [
                item for item in documents
                if item["category"].casefold() == category.casefold()
            ]
        if search:
            needle = search.casefold()
            documents = [item for item in documents if needle in item["description"].casefold()]
        documents.sort(key=lambda item: str(item["transaction_date"]), reverse=True)
    return [public_transaction(document) for document in documents]


async def has_transactions(user_id: str) -> bool:
    if mongodb.database is not None:
        return await mongodb.database.transactions.find_one({"user_id": user_id}) is not None
    return any(item["user_id"] == user_id for item in _memory_transactions.values())


async def find_transaction(user_id: str, transaction_id: str) -> dict[str, Any] | None:
    if mongodb.database is not None:
        return await mongodb.database.transactions.find_one(
            {"_id": transaction_id, "user_id": user_id}
        )
    document = _memory_transactions.get(transaction_id)
    if document is None or document["user_id"] != user_id:
        return None
    return document


async def update_transaction(
    user_id: str,
    transaction_id: str,
    updates: dict[str, Any],
) -> dict[str, Any] | None:
    stored_updates = to_storage(updates)
    if mongodb.database is not None:
        document = await mongodb.database.transactions.find_one_and_update(
            {"_id": transaction_id, "user_id": user_id},
            {"$set": stored_updates},
            return_document=ReturnDocument.AFTER,
        )
    else:
        document = await find_transaction(user_id, transaction_id)
        if document is not None:
            document.update(stored_updates)
    return public_transaction(document) if document else None


async def delete_transaction(user_id: str, transaction_id: str) -> bool:
    if mongodb.database is not None:
        result = await mongodb.database.transactions.delete_one(
            {"_id": transaction_id, "user_id": user_id}
        )
        return result.deleted_count == 1
    if await find_transaction(user_id, transaction_id) is None:
        return False
    del _memory_transactions[transaction_id]
    return True
