"""
Chat route — the main conversational endpoint.
Orchestrates language detection, domain classification, weather lookup,
LLM call, and persistence.
"""

from fastapi import APIRouter, HTTPException

from models.schemas import ChatRequest, ChatResponse
from services.language_service import detect_language
from services.domain_service import detect_domain
from services.weather_service import get_weather
from services.kimi_service import ask_kimi
from database.db import save_message, get_session_history

router = APIRouter()


@router.post("/", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Process a user chat message end-to-end.

    1. Detect language (or use the one provided).
    2. Classify the domain (agriculture / banking / government / general).
    3. Optionally fetch weather for the user's location.
    4. Retrieve recent chat history for context.
    5. Call the Kimi LLM.
    6. Persist both user and assistant messages.
    7. Return the structured response.
    """
    try:
        # 1 — Language
        language = request.language
        if not language or language == "auto":
            language = detect_language(request.message)

        # 2 — Domain
        domain = detect_domain(request.message)

        # 3 — Weather (best-effort, never blocks chat)
        weather = None
        if request.location:
            try:
                weather = await get_weather(request.location)
            except Exception:
                weather = None

        # 4 — History (last 6 messages for LLM context)
        history = await get_session_history(request.session_id, limit=6)

        # Persist user message immediately after receiving it
        await save_message(
            session_id=request.session_id,
            role="user",
            content=request.message,
            language=language,
            domain=domain,
        )

        # 5 — LLM
        reply = ask_kimi(
            message=request.message,
            session_id=request.session_id,
            language=language,
            domain=domain,
            weather=weather,
            chat_history=history,
        )

        # 6 — Persist assistant message after generating reply
        await save_message(
            session_id=request.session_id,
            role="assistant",
            content=reply,
            language=language,
            domain=domain,
        )

        # 7 — Respond
        return ChatResponse(
            reply=reply,
            language=language,
            domain=domain,
            session_id=request.session_id,
        )

    except Exception as exc:
        print(f"⚠️  Chat endpoint error: {exc}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {exc}")
