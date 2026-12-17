from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.db import mongodb

DUPLICATE_EMAIL_MESSAGE = "A user with this email already exists"

_memory_users: dict[str, dict[str, Any]] = {}


def public_user(document: dict[str, Any]) -> dict[str, Any]:
    """Return the user fields that are safe to expose (never the password hash)."""
    return {
        "id": str(document["_id"]),
        "name": document["name"],
        "email": document["email"],
        "base_currency": document["base_currency"],
        "preferred_currencies": document["preferred_currencies"],
        "created_at": document["created_at"],
    }


def _id_query(user_id: str) -> dict[str, Any]:
    """Match unified UUID string IDs, falling back to legacy MongoDB ObjectIds."""
    if ObjectId.is_valid(user_id):
        return {"_id": {"$in": [user_id, ObjectId(user_id)]}}
    return {"_id": user_id}


async def find_by_email(email: str) -> dict[str, Any] | None:
    normalized = email.strip().lower()
    if mongodb.database is not None:
        return await mongodb.database.users.find_one({"email": normalized})
    return next(
        (document for document in _memory_users.values() if document["email"] == normalized),
        None,
    )


async def find_by_id(user_id: str) -> dict[str, Any] | None:
    if mongodb.database is not None:
        return await mongodb.database.users.find_one(_id_query(user_id))
    return _memory_users.get(user_id)


async def create_user(
    name: str,
    email: str,
    password_hash: str,
    base_currency: str,
) -> dict[str, Any]:
    normalized = email.strip().lower()
    document: dict[str, Any] = {
        "_id": uuid4().hex,
        "name": name.strip(),
        "email": normalized,
        "password_hash": password_hash,
        "base_currency": base_currency,
        "preferred_currencies": ["PKR", "USD"],
        "created_at": datetime.now(UTC),
    }

    if mongodb.database is not None:
        try:
            await mongodb.database.users.insert_one(document)
        except DuplicateKeyError as exc:
            raise ValueError(DUPLICATE_EMAIL_MESSAGE) from exc
    else:
        if await find_by_email(normalized):
            raise ValueError(DUPLICATE_EMAIL_MESSAGE)
        _memory_users[document["_id"]] = document

    return public_user(document)


async def update_user(user_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
    if mongodb.database is not None:
        document = await mongodb.database.users.find_one_and_update(
            _id_query(user_id),
            {"$set": updates},
            return_document=ReturnDocument.AFTER,
        )
    else:
        document = _memory_users.get(user_id)
        if document is not None:
            document.update(updates)

    return public_user(document) if document else None
