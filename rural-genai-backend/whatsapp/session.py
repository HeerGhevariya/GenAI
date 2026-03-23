from datetime import datetime
from typing import Dict, Any, Optional
import logging

from dotenv import load_dotenv

import database.db as app_db

load_dotenv(override=True)


COLLECTION_NAME = "whatsapp_sessions"
logger = logging.getLogger(__name__)


def _default_session(phone: str) -> Dict[str, Any]:
    now = datetime.utcnow().isoformat()
    return {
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


async def _coll():
    try:
        if app_db.db is None:
            logger.error("Database not initialized in database.db (app_db.db is None)")
            return None
        return app_db.db[COLLECTION_NAME]
    except Exception:
        logger.exception("Failed to access whatsapp session collection")
        return None


async def ensure_session_store_ready() -> None:
    try:
        coll = await _coll()
        if coll is None:
            logger.warning("WhatsApp session store is not ready: using safe in-memory defaults")
            return
        await coll.create_index("user_phone", unique=True)
        logger.info("WhatsApp session store is ready")
    except Exception:
        logger.exception("Failed to ensure whatsapp session store readiness")


async def get_session(phone: str) -> Dict[str, Any]:
    try:
        coll = await _coll()
        if coll is None:
            logger.warning("Returning default session for %s because DB is unavailable", phone)
            return _default_session(phone)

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

        new_session = _default_session(phone)
        await coll.insert_one(new_session)
        return new_session
    except Exception:
        logger.exception("Failed to load/create whatsapp session for %s", phone)
        return _default_session(phone)


async def update_session(phone: str, data: Dict[str, Any]):
    try:
        coll = await _coll()
        if coll is None:
            logger.warning("Skipping session update for %s because DB is unavailable", phone)
            return

        update_data = dict(data or {})
        update_data["last_seen"] = datetime.utcnow().isoformat()
        await coll.update_one(
            {"user_phone": phone},
            {"$set": update_data},
            upsert=True,
        )
    except Exception:
        logger.exception("Failed to update whatsapp session for %s", phone)


async def set_chat_state(phone: str, state: str):
    try:
        await update_session(phone, {"chat_state": state})
    except Exception:
        logger.exception("Failed to set chat_state for %s", phone)


async def is_registered(phone: str) -> bool:
    try:
        session_doc = await get_session(phone)
        return bool(session_doc.get("registered", False))
    except Exception:
        logger.exception("Failed to read registered state for %s", phone)
        return False


async def increment_message_count(phone: str):
    try:
        coll = await _coll()
        if coll is None:
            logger.warning("Skipping message_count increment for %s because DB is unavailable", phone)
            return

        await coll.update_one(
            {"user_phone": phone},
            {
                "$set": {"last_seen": datetime.utcnow().isoformat()},
                "$inc": {"message_count": 1},
            },
            upsert=True,
        )
    except Exception:
        logger.exception("Failed to increment message_count for %s", phone)
