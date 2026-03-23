from datetime import datetime
from typing import Dict, Any

import database.db as app_db


COLLECTION_NAME = "whatsapp_sessions"


async def _coll():
    # Reuse the same initialized Mongo database object from database/db.py.
    if app_db.db is None:
        raise RuntimeError("Database not initialized")
    return app_db.db[COLLECTION_NAME]


async def ensure_session_store_ready() -> None:
    await _coll()


async def get_session(phone: str) -> Dict[str, Any]:
    coll = await _coll()
    now = datetime.utcnow().isoformat()
    current = await coll.find_one({"user_phone": phone}, {"_id": 0})
    if current:
        await coll.update_one(
            {"user_phone": phone},
            {"$set": {"last_seen": now}},
            upsert=True,
        )
        current["last_seen"] = now
        return current

    new_session = {
        "user_phone": phone,
        "district": "",
        "state": "",
        "language": "hi",
        "domain": "general",
        "chat_state": "new",
        "registered": False,
        "created_at": now,
        "last_seen": now,
        "message_count": 0,
    }
    await coll.insert_one(new_session)
    return new_session


async def update_session(phone: str, data: Dict[str, Any]):
    coll = await _coll()
    update_data = dict(data or {})
    update_data["last_seen"] = datetime.utcnow().isoformat()
    await coll.update_one(
        {"user_phone": phone},
        {"$set": update_data},
        upsert=True,
    )


async def set_chat_state(phone: str, state: str):
    await update_session(phone, {"chat_state": state})


async def is_registered(phone: str) -> bool:
    ss = await get_session(phone)
    return bool(ss.get("registered", False))


async def increment_message_count(phone: str):
    coll = await _coll()
    await coll.update_one(
        {"user_phone": phone},
        {
            "$set": {"last_seen": datetime.utcnow().isoformat()},
            "$inc": {"message_count": 1},
        },
        upsert=True,
    )
