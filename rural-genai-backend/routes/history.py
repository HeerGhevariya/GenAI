"""
Chat history routes — retrieve and delete session message history.
"""

from fastapi import APIRouter, HTTPException

from database.db import get_full_session_history, delete_session_history

router = APIRouter()


@router.get("/{session_id}")
async def get_history(session_id: str):
    """
    Return the last 20 messages for the given session.

    Each message includes: role, content, language, domain, timestamp.
    """
    try:
        return await get_full_session_history(session_id, limit=20)
    except Exception as exc:
        print(f"⚠️  History retrieval error: {exc}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve history: {exc}")


@router.delete("/{session_id}")
async def clear_history(session_id: str):
    """
    Delete all messages for the given session.

    Returns the number of messages deleted.
    """
    try:
        await delete_session_history(session_id)
        return {"message": "Chat history cleared successfully"}
    except Exception as exc:
        print(f"⚠️  History deletion error: {exc}")
        raise HTTPException(status_code=500, detail=f"Failed to delete history: {exc}")
