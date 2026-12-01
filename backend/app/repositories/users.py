from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.db import mongodb

_memory_users: dict[str, dict[str, Any]] = {}


def _public_user(document: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(document["_id"]),
        "name": document["name"],
        "email": document["email"],
        "base_currency": document["base_currency"],
        "preferred_currencies": document["preferred_currencies"],
        "created_at": document["created_at"],
    }


async def find_by_email(email: str) -> dict[str, Any] | None:
    normalized = email.strip().lower()
    if mongodb.database is not None:
        document = await mongodb.database.users.find_one({"email": normalized})
        return document
    return next(
        (document for document in _memory_users.values() if document["email"] == normalized),
        None,
    )


async def find_by_id(user_id: str) -> dict[str, Any] | None:
    if mongodb.database is not None:
        from bson import ObjectId
        if not ObjectId.is_valid(user_id):
            return None
        return await mongodb.database.users.find_one({"_id": ObjectId(user_id)})
    return _memory_users.get(user_id)


async def create_user(
    name: str,
    email: str,
    password_hash: str,
    base_currency: str,
) -> dict[str, Any]:
    normalized = email.strip().lower()
    now = datetime.now(timezone.utc)
    document = {
        "_id": uuid4().hex,
        "name": name.strip(),
        "email": normalized,
        "password_hash": password_hash,
        "base_currency": base_currency,
        "preferred_currencies": ["PKR", "USD"],
        "created_at": now,
    }

    if mongodb.database is not None:
        from bson import ObjectId
        document["_id"] = ObjectId()
        try:
            await mongodb.database.users.insert_one(document)
        except DuplicateKeyError as exc:
            raise ValueError("A user with this email already exists") from exc
    else:
        if await find_by_email(normalized):
            raise ValueError("A user with this email already exists")
        _memory_users[str(document["_id"])] = document

    return _public_user(document)


async def update_user(user_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
    if mongodb.database is not None:
        from bson import ObjectId
        if not ObjectId.is_valid(user_id):
            return None
        document = await mongodb.database.users.find_one_and_update(
            {"_id": ObjectId(user_id)},
            {"$set": updates},
            return_document=ReturnDocument.AFTER,
        )
    else:
        document = _memory_users.get(user_id)
        if document is None:
            return None
        document.update(updates)

    return _public_user(document) if document else None
