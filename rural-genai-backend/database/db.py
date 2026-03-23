from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime
import os
from dotenv import load_dotenv

load_dotenv(override=True)

MONGO_URI = os.getenv("MONGO_URI") or os.getenv("DATABASE_URL", "mongodb://localhost:27017/")
MONGO_URI = MONGO_URI.strip()
print(f"🍃 MongoDB URI: {MONGO_URI}")
DB_NAME = "GenAI"
COLLECTION_NAME = "GenAI"

client: AsyncIOMotorClient = None
db = None
collection = None


async def init_db():
    global client, db, collection
    client = AsyncIOMotorClient(MONGO_URI)
    db = client[DB_NAME]
    collection = db[COLLECTION_NAME]
    print(f"✅ Connected to MongoDB: {DB_NAME} → {COLLECTION_NAME}")


async def close_db():
    global client
    if client:
        client.close()


async def save_message(
    session_id: str,
    role: str,
    content: str,
    language: str,
    domain: str,
) -> None:
    document = {
        "session_id": session_id,
        "role": role,
        "content": content,
        "language": language,
        "domain": domain,
        "timestamp": datetime.utcnow().isoformat(),
    }
    await collection.insert_one(document)


async def get_session_history(session_id: str, limit: int = 6) -> list:
    cursor = collection.find(
        {"session_id": session_id},
        {"_id": 0},
    ).sort("timestamp", -1).limit(limit)
    messages = await cursor.to_list(length=limit)
    return list(reversed(messages))


async def get_full_session_history(session_id: str, limit: int = 20) -> list:
    cursor = collection.find(
        {"session_id": session_id},
        {"_id": 0},
    ).sort("timestamp", 1).limit(limit)
    return await cursor.to_list(length=limit)


async def delete_session_history(session_id: str) -> None:
    await collection.delete_many({"session_id": session_id})
