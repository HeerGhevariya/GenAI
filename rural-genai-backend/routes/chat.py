"""
Chat route — the main conversational endpoint.
Orchestrates language detection, domain classification, weather lookup,
LLM call, and persistence.
"""

from fastapi import APIRouter, HTTPException
from fastapi import APIRouter, HTTPException
from models.schemas import ChatRequest, ChatResponse
from services.kimi_service import ask_kimi
from services.language_service import detect_language
from services.domain_service import detect_domain
from services.weather_service import get_weather
from database.db import save_message, get_session_history
import traceback
import os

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


@router.post("/")
async def chat(request: ChatRequest):
    print(f"\n🔵 CHAT REQUEST: '{request.message[:60]}'")
    print(f"   session: {request.session_id}")
    print(f"   language: {request.language}")
    print(f"   location: {request.location}")

    try:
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
        if request.location and request.location.strip():
            try:
                weather = await get_weather(request.location)
                print(f"🌤️ Weather fetched for {request.location}")
            except Exception as e:
                print(f"⚠️ Weather fetch failed (non-fatal): {e}")

        chat_history = []
        try:
            chat_history = await get_session_history(
                request.session_id, limit=6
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
            chat_history=chat_history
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


@router.get("/test-gemini")
async def test_gemini():
    """Direct Gemini API test — visit this in browser to verify key works"""
    import httpx
    from dotenv import load_dotenv
    load_dotenv(override=True)

    key = os.getenv("GEMINI_API_KEY", "").strip()

    if not key:
        return {
            "status": "❌ FAIL",
            "problem": "GEMINI_API_KEY not in .env",
            "fix": "Add GEMINI_API_KEY=AIzaSy... to .env file"
        }

    headers = {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json"
    }

    payload = {
        "model": "gemini-2.0-flash-exp",
        "messages": [
            {"role": "user", "content": "Reply with exactly: Gemini is working!"}
        ],
        "max_tokens": 20
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                headers=headers,
                json=payload
            )
            if response.status_code == 200:
                data = response.json()
                reply = data["choices"][0]["message"]["content"]
                return {
                    "status": "✅ SUCCESS",
                    "gemini_says": reply,
                    "model": "gemini-2.0-flash-exp",
                    "message": "Your chatbot should now work!"
                }
            else:
                return {
                    "status": "❌ FAIL",
                    "http_code": response.status_code,
                    "error": response.text
                }
    except Exception as e:
        return {
            "status": "❌ FAIL",
            "error": str(e)
        }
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

    except Exception as e:
        print(f"❌ CHAT ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())

        error_messages = {
            "hi": f"माफ करें, त्रुटि आई: {str(e)[:100]}",
            "gu": f"માફ કરજો, ભૂલ આવી: {str(e)[:100]}",
            "en": f"Error: {str(e)[:100]}",
            "hinglish": f"Error aa gayi: {str(e)[:100]}",
        }
        requested_lang = getattr(request, "language", "en") or "en"
        raise HTTPException(
            status_code=500,
            detail=error_messages.get(requested_lang, error_messages["en"]),
        )
