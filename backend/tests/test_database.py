import asyncio

from app.db import mongodb
from app.repositories import users


class UserCollection:
    async def find_one(self, query: dict[str, str]) -> dict[str, str]:
        assert query == {"email": "mongo@example.com"}
        return {"_id": "mongo-user", "email": "mongo@example.com"}


class Database:
    users = UserCollection()


def test_user_repository_uses_database_connected_after_import(monkeypatch):
    monkeypatch.setattr(mongodb, "database", Database())

    user = asyncio.run(users.find_by_email("mongo@example.com"))

    assert user == {"_id": "mongo-user", "email": "mongo@example.com"}
