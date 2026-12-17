import asyncio
from datetime import date

import bson

from app.db import mongodb
from app.repositories import planning, transactions, users


class _BsonCheckingCollection:
    def __init__(self) -> None:
        self.documents: list[dict] = []

    async def insert_one(self, document: dict) -> None:
        bson.encode(document)
        self.documents.append(document)

    async def find_one(self, query: dict) -> dict | None:
        if "email" in query:
            assert query == {"email": "mongo@example.com"}
            return {"_id": "mongo-user", "email": "mongo@example.com"}
        for doc in self.documents:
            if all(doc.get(key) == value for key, value in query.items()):
                return doc
        return None

    async def find_one_and_update(self, query: dict, update: dict, **_kwargs) -> dict | None:
        bson.encode(update)
        doc = await self.find_one(query)
        if doc is None:
            return None
        doc.update(update["$set"])
        bson.encode(doc)
        return doc


class Database:
    def __init__(self) -> None:
        self.users = _BsonCheckingCollection()
        self.transactions = _BsonCheckingCollection()
        self.budgets = _BsonCheckingCollection()
        self.saving_goals = _BsonCheckingCollection()

    def __getitem__(self, name: str) -> _BsonCheckingCollection:
        return getattr(self, name)


def test_user_repository_uses_database_connected_after_import(monkeypatch):
    monkeypatch.setattr(mongodb, "database", Database())

    user = asyncio.run(users.find_by_email("mongo@example.com"))

    assert user == {"_id": "mongo-user", "email": "mongo@example.com"}


def test_transaction_and_goal_dates_are_bson_serializable_in_mongodb(monkeypatch):
    db = Database()
    monkeypatch.setattr(mongodb, "database", db)

    created_tx = asyncio.run(
        transactions.create_transaction({
            "user_id": "user-1",
            "type": "expense",
            "description": "Groceries",
            "amount": "250.00",
            "currency": "PKR",
            "base_currency": "PKR",
            "exchange_rate_to_base": "1.000000",
            "amount_in_base_currency": "250.00",
            "category": "Groceries",
            "transaction_date": date(2026, 11, 15),
        })
    )
    assert created_tx["transaction_date"] == "2026-11-15"

    updated_tx = asyncio.run(
        transactions.update_transaction(
            "user-1",
            created_tx["id"],
            {"transaction_date": date(2026, 11, 20)},
        )
    )
    assert updated_tx is not None
    assert updated_tx["transaction_date"] == "2026-11-20"

    created_goal = asyncio.run(
        planning.create_goal(
            "user-1",
            {
                "name": "Emergency fund",
                "target_amount": "50000.00",
                "saved_amount": "10000.00",
                "currency": "PKR",
                "target_date": date(2027, 6, 1),
            },
        )
    )
    assert created_goal["target_date"] == "2027-06-01"

    updated_goal = asyncio.run(
        planning.update_goal(
            "user-1",
            created_goal["_id"],
            {"target_date": date(2027, 8, 1)},
        )
    )
    assert updated_goal is not None
    assert updated_goal["target_date"] == "2027-08-01"
