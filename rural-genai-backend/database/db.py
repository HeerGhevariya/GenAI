"""
Database layer using async SQLAlchemy + aiosqlite.
Provides tables for sessions and messages, and async helper functions.
"""

import os
from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, DateTime, Text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./chat_history.db")

engine = create_async_engine(DATABASE_URL, echo=False)
async_session_factory = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

Base = declarative_base()


# ── ORM Models ───────────────────────────────────────────────────────────────

class Session(Base):
    """Tracks unique chat sessions."""
    __tablename__ = "sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(128), unique=True, nullable=False, index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Message(Base):
    """Stores individual chat messages."""
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(128), nullable=False, index=True)
    role = Column(String(16), nullable=False)          # "user" or "assistant"
    content = Column(Text, nullable=False)
    language = Column(String(16), default="hi")
    domain = Column(String(32), default="general")
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))


# ── Helper Functions ─────────────────────────────────────────────────────────

async def init_db() -> None:
    """Create all tables if they do not already exist."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ Database initialised successfully.")


async def save_message(
    session_id: str,
    role: str,
    content: str,
    language: str = "hi",
    domain: str = "general",
) -> None:
    """Persist a single message and ensure its session row exists."""
    async with async_session_factory() as session:
        try:
            # Upsert session row (ignore if already exists)
            from sqlalchemy import select
            result = await session.execute(
                select(Session).where(Session.session_id == session_id)
            )
            if result.scalars().first() is None:
                session.add(Session(session_id=session_id))

            session.add(
                Message(
                    session_id=session_id,
                    role=role,
                    content=content,
                    language=language,
                    domain=domain,
                )
            )
            await session.commit()
        except Exception as exc:
            await session.rollback()
            print(f"⚠️  Error saving message: {exc}")


async def get_session_history(session_id: str, limit: int = 20) -> list[dict]:
    """Return the last *limit* messages for a session, oldest first."""
    async with async_session_factory() as session:
        try:
            from sqlalchemy import select
            stmt = (
                select(Message)
                .where(Message.session_id == session_id)
                .order_by(Message.timestamp.desc())
                .limit(limit)
            )
            result = await session.execute(stmt)
            rows = result.scalars().all()
            # Return in chronological order
            return [
                {
                    "role": m.role,
                    "content": m.content,
                    "language": m.language,
                    "domain": m.domain,
                    "timestamp": m.timestamp.isoformat() if m.timestamp else None,
                }
                for m in reversed(rows)
            ]
        except Exception as exc:
            print(f"⚠️  Error fetching history: {exc}")
            return []


async def delete_session_history(session_id: str) -> int:
    """Delete all messages for a session. Returns count of deleted rows."""
    async with async_session_factory() as session:
        try:
            from sqlalchemy import delete
            stmt = delete(Message).where(Message.session_id == session_id)
            result = await session.execute(stmt)
            await session.commit()
            return result.rowcount
        except Exception as exc:
            await session.rollback()
            print(f"⚠️  Error deleting history: {exc}")
            return 0
