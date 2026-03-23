"""
Chat route — the main conversational endpoint.
Orchestrates language detection, domain classification, weather lookup,
LLM call, and persistence.
"""

from fastapi import APIRouter, HTTPException
import traceback

import httpx

from models.schemas import ChatRequest
from services.nvidia_service import NVIDIA_API_KEY, NVIDIA_MODEL
from services.kimi_service import ask_kimi
from services.language_service import detect_language
from services.domain_service import detect_domain
from services.weather_service import get_weather
from database.db import save_message, get_session_history

router = APIRouter()


def _normalize_language_code(language: str | None) -> str:
    if not language:
        return "auto"
    code = language.strip().lower()
    aliases = {
        "hindi": "hi",
        "gujarati": "gu",
        "english": "en",
    }
    code = aliases.get(code, code)
    return code if code in {"auto", "hi", "gu", "en", "hinglish"} else "auto"


@router.post("")
@router.post("/")
async def chat(request: ChatRequest):
    print(f"\n🔵 CHAT REQUEST: '{request.message[:60]}'")
    print(f"   session: {request.session_id}")
    print(f"   language: {request.language}")
    print(f"   location: {request.location}")

    try:
        whatsapp_mode = bool(request.whatsapp_mode)
        detected_language = _normalize_language_code(request.language)
        if not detected_language or detected_language == "auto":
            try:
                detected_language = detect_language(request.message)
                print(f"🌐 Auto-detected language: {detected_language}")
            except Exception as e:
                print(f"⚠️ Language detection failed: {e}, defaulting to 'hi'")
                detected_language = "hi"

        try:
            detected_domain = detect_domain(request.message)
            print(f"📂 Domain: {detected_domain}")
        except Exception as e:
            print(f"⚠️ Domain detection failed: {e}, defaulting to 'general'")
            detected_domain = "general"

        weather = None
        if not whatsapp_mode and request.location and request.location.strip():
            try:
                weather = await get_weather(request.location)
                print(f"🌤️ Weather fetched for {request.location}")
            except Exception as e:
                print(f"⚠️ Weather fetch failed (non-fatal): {e}")

        chat_history = []
        try:
            chat_history = await get_session_history(
                request.session_id, limit=2 if whatsapp_mode else 6
            )
            print(f"📚 History: {len(chat_history)} messages loaded")
        except Exception as e:
            print(f"⚠️ History fetch failed (non-fatal): {e}")

        try:
            await save_message(
                request.session_id,
                "user",
                request.message,
                detected_language,
                detected_domain
            )
        except Exception as e:
            print(f"⚠️ Save user message failed (non-fatal): {e}")

        reply = await ask_kimi(
            message=request.message,
            session_id=request.session_id,
            language=detected_language,
            domain=detected_domain,
            weather=weather,
            chat_history=chat_history,
            whatsapp_mode=whatsapp_mode,
        )

        print(f"✅ Final reply: {reply[:80]}...")

        try:
            await save_message(
                request.session_id,
                "assistant",
                reply,
                detected_language,
                detected_domain
            )
        except Exception as e:
            print(f"⚠️ Save assistant message failed (non-fatal): {e}")

        return {
            "reply": reply,
            "language": detected_language,
            "domain": detected_domain,
            "session_id": request.session_id
        }

    except Exception as e:
        print(f"❌ CHAT ENDPOINT CRASHED: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail=f"{type(e).__name__}: {str(e)}"
        )


@router.get("/test-nvidia")
async def test_nvidia():
    """Direct NVIDIA API test to verify auth and basic completion flow."""
    if not NVIDIA_API_KEY:
        return {
            "status": "error",
            "problem": "NVIDIA_API_KEY not in .env",
            "fix": "Add NVIDIA_API_KEY=nvapi-... to .env file",
        }

    headers = {
        "Authorization": f"Bearer {NVIDIA_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": NVIDIA_MODEL,
        "messages": [{"role": "user", "content": "Reply with exactly: NVIDIA is working"}],
        "max_tokens": 32,
        "temperature": 0,
        "top_p": 1,
        "stream": False,
        "chat_template_kwargs": {"thinking": True},
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                headers=headers,
                json=payload,
            )
        if response.status_code != 200:
            return {
                "status": "error",
                "http_code": response.status_code,
                "error": response.text,
            }

        data = response.json()
        reply = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
        return {
            "status": "ok",
            "model": NVIDIA_MODEL,
            "reply": reply,
        }
    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
        }
