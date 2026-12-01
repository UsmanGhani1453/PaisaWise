from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.db import mongodb

_memory_budgets: dict[str, dict[str, Any]] = {}
_memory_goals: dict[str, dict[str, Any]] = {}


async def _list_records(
    collection_name: str,
    memory: dict[str, dict[str, Any]],
    user_id: str,
) -> list[dict[str, Any]]:
    if mongodb.database is not None:
        cursor = mongodb.database[collection_name].find({"user_id": user_id})
        return await cursor.to_list(length=500)
    return [record for record in memory.values() if record["user_id"] == user_id]


async def _create_record(
    collection_name: str,
    memory: dict[str, dict[str, Any]],
    user_id: str,
    fields: dict[str, Any],
) -> dict[str, Any]:
    document = {
        "_id": uuid4().hex,
        "user_id": user_id,
        "created_at": datetime.now(timezone.utc),
        **fields,
    }
    if mongodb.database is not None:
        try:
            await mongodb.database[collection_name].insert_one(document)
        except DuplicateKeyError as exc:
            raise ValueError("A budget already exists for this category and month") from exc
    else:
        memory[str(document["_id"])] = document
    return document


async def _find_record(
    collection_name: str,
    memory: dict[str, dict[str, Any]],
    user_id: str,
    record_id: str,
) -> dict[str, Any] | None:
    if mongodb.database is not None:
        return await mongodb.database[collection_name].find_one(
            {"_id": record_id, "user_id": user_id}
        )
    record = memory.get(record_id)
    return record if record is not None and record["user_id"] == user_id else None


async def _update_record(
    collection_name: str,
    memory: dict[str, dict[str, Any]],
    user_id: str,
    record_id: str,
    updates: dict[str, Any],
) -> dict[str, Any] | None:
    if mongodb.database is not None:
        try:
            return await mongodb.database[collection_name].find_one_and_update(
                {"_id": record_id, "user_id": user_id},
                {"$set": updates},
                return_document=ReturnDocument.AFTER,
            )
        except DuplicateKeyError as exc:
            raise ValueError("A budget already exists for this category and month") from exc
    record = await _find_record(collection_name, memory, user_id, record_id)
    if record is None:
        return None
    record.update(updates)
    return record


async def _delete_record(
    collection_name: str,
    memory: dict[str, dict[str, Any]],
    user_id: str,
    record_id: str,
) -> bool:
    if mongodb.database is not None:
        result = await mongodb.database[collection_name].delete_one(
            {"_id": record_id, "user_id": user_id}
        )
        return result.deleted_count == 1
    record = await _find_record(collection_name, memory, user_id, record_id)
    if record is None:
        return False
    del memory[record_id]
    return True


async def list_budgets(user_id: str) -> list[dict[str, Any]]:
    return await _list_records("budgets", _memory_budgets, user_id)


async def create_budget(user_id: str, fields: dict[str, Any]) -> dict[str, Any]:
    return await _create_record("budgets", _memory_budgets, user_id, fields)


async def find_budget(user_id: str, budget_id: str) -> dict[str, Any] | None:
    return await _find_record("budgets", _memory_budgets, user_id, budget_id)


async def update_budget(
    user_id: str, budget_id: str, updates: dict[str, Any]
) -> dict[str, Any] | None:
    return await _update_record(
        "budgets", _memory_budgets, user_id, budget_id, updates
    )


async def delete_budget(user_id: str, budget_id: str) -> bool:
    return await _delete_record("budgets", _memory_budgets, user_id, budget_id)


async def list_goals(user_id: str) -> list[dict[str, Any]]:
    return await _list_records("saving_goals", _memory_goals, user_id)


async def create_goal(user_id: str, fields: dict[str, Any]) -> dict[str, Any]:
    return await _create_record("saving_goals", _memory_goals, user_id, fields)


async def find_goal(user_id: str, goal_id: str) -> dict[str, Any] | None:
    return await _find_record("saving_goals", _memory_goals, user_id, goal_id)


async def update_goal(
    user_id: str, goal_id: str, updates: dict[str, Any]
) -> dict[str, Any] | None:
    return await _update_record(
        "saving_goals", _memory_goals, user_id, goal_id, updates
    )


async def delete_goal(user_id: str, goal_id: str) -> bool:
    return await _delete_record("saving_goals", _memory_goals, user_id, goal_id)
