import logging

from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.core.config import settings

logger = logging.getLogger(__name__)

client: AsyncMongoClient | None = None
database: AsyncDatabase | None = None


async def connect_database() -> None:
    global client, database
    client = AsyncMongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=800)
    database = client[settings.database_name]
    try:
        await client.admin.command("ping")
    except PyMongoError as exc:
        await client.close()
        client = None
        database = None
        if not settings.allow_in_memory_fallback:
            raise RuntimeError(
                "MongoDB is unavailable. Start MongoDB or explicitly enable "
                "ALLOW_IN_MEMORY_FALLBACK for disposable local/test data."
            ) from exc
        logger.warning(
            "MongoDB is unavailable; using non-persistent in-memory storage "
            "because ALLOW_IN_MEMORY_FALLBACK is enabled."
        )
        return

    await database.users.create_index("email", unique=True)
    await database.transactions.create_index([("user_id", 1), ("transaction_date", -1)])
    await database.budgets.create_index(
        [("user_id", 1), ("month", 1), ("category_key", 1)],
        unique=True,
    )
    await database.saving_goals.create_index("user_id")
    logger.info("Connected to MongoDB database %s", settings.database_name)


async def close_database() -> None:
    global client, database
    if client is not None:
        await client.close()
    client = None
    database = None
