from datetime import datetime
from typing import Optional, Dict, Any

from database.db import db

COLLECTION_NAME = "whatsapp_sessions"

async def _coll():
    if db is None:
        raise RuntimeError("Database not initialized")
    return db[COLLECTION_NAME]


async def get_session(user_phone: str) -> Dict[str, Any]:
    coll = await _coll()
    now = datetime.utcnow().isoformat()
    session = await coll.find_one({"user_phone": user_phone})

    if session:
        await coll.update_one(
            {"user_phone": user_phone},
            {
                "$set": {"last_seen": now},
                "$inc": {"message_count": 1},
            },
        )
        session["last_seen"] = now
        session["message_count"] = session.get("message_count", 0) + 1
        return session

    new_session = {
        "user_phone": user_phone,
        "name": None,
        "district": None,
        "state": None,
        "language": "hi",
        "domain": "general",
        "chat_state": "new",
        "registered": False,
        "created_at": now,
        "last_seen": now,
        "message_count": 1,
    }

    await coll.insert_one(new_session)
    return new_session


async def update_session(user_phone: str, data: Dict[str, Any]) -> None:
    coll = await _coll()
    data = {k: v for k, v in data.items() if v is not None}
    if not data:
        return
    data["last_seen"] = datetime.utcnow().isoformat()
    await coll.update_one({"user_phone": user_phone}, {"$set": data})


async def set_chat_state(user_phone: str, state: str) -> None:
    await update_session(user_phone, {"chat_state": state})


async def is_registered(user_phone: str) -> bool:
    coll = await _coll()
    session = await coll.find_one({"user_phone": user_phone}, {"registered": 1})
    return bool(session and session.get("registered", False))
