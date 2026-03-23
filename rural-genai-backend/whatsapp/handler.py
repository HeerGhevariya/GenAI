import logging
import os
from typing import Dict, Any

import httpx

from whatsapp import session, sender, voice

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def get_ai_reply(phone: str, text: str, language: str, district: str) -> str:
    try:
        chat_timeout = float(os.getenv("WHATSAPP_CHAT_TIMEOUT", "90"))
        async with httpx.AsyncClient(
            follow_redirects=True,
            timeout=chat_timeout,
        ) as client:
            response = await client.post(
                "http://localhost:8080/chat",
                json={
                    "message": text,
                    "session_id": phone,
                    "language": language,
                    "location": district if district else "India",
                },
            )

            logger.info("Chat API status: %s", response.status_code)
            if response.status_code == 200:
                data = response.json()
                reply = data.get("reply", "")
                if reply:
                    return reply
                logger.error("Empty reply from chat API: %s", data)
                return "Kuch gadbad hui. Dobara try karein."

            logger.error("Chat API error %s: %s", response.status_code, response.text)
            return "Maafi! Thoda busy hoon. 1 minute mein dobara try karein."

    except httpx.TimeoutException:
        logger.error("Chat API timeout")
        return "Maafi! Time out ho gaya. Dobara try karein. 🙏"
    except Exception as e:
        logger.exception("get_ai_reply exception: %s: %s", type(e).__name__, e)
        return "Maafi! Kuch gadbad hui. Dobara try karein. 🙏"


async def handle_incoming_message(data: Dict[str, Any]):
    try:
        logger.info("📨 Received WhatsApp webhook payload")
        entry = data.get("entry", [])
        if not entry:
            logger.warning("❌ No entry in webhook payload")
            return

        changes = entry[0].get("changes", [])
        if not changes:
            logger.warning("❌ No changes in webhook entry")
            return

        value = changes[0].get("value", {})
        messages = value.get("messages", [])
        if not messages:
            logger.info("ℹ️ No messages in webhook (possibly status update)")
            return

        message = messages[0]
        user_phone = message.get("from")
        if not user_phone:
            logger.error("❌ No user phone in message")
            return

        logger.info("💬 Processing message from %s", user_phone)
        msg_type = message.get("type")

        if msg_type == "text":
            text = message.get("text", {}).get("body", "").strip()
            logger.info("Received message from %s: %s", user_phone, text[:50])
            await route_text_message(user_phone, text)

        elif msg_type == "audio":
            audio_id = message.get("audio", {}).get("id")
            if not audio_id:
                logger.warning("❌ No audio ID for %s", user_phone)
                await sender.send_text(user_phone, "Voice note प्राप्त हुआ पर कुछ त्रुटि है।")
                return
            try:
                logger.info("🎵 Transcribing audio from %s", user_phone)
                transcribed = await voice.transcribe_whatsapp_audio(audio_id)
                logger.info("✅ Transcribed from %s: %s", user_phone, transcribed[:50])
                await route_text_message(user_phone, transcribed)
            except Exception:
                logger.exception("❌ Voice transcription failed for %s", user_phone)
                await sender.send_text(user_phone, "Voice note सुनने में समस्या हुई। कृपया टेक्स्ट भेजें।")

        elif msg_type == "interactive":
            interactive = message.get("interactive", {})
            button_reply = interactive.get("button_reply")
            if button_reply:
                button_id = button_reply.get("id")
                logger.info("🔘 Button tap: %s from %s", button_id, user_phone)
                await route_text_message(user_phone, button_id)
            else:
                logger.warning("❌ Unknown interactive type from %s", user_phone)
                await sender.send_text(user_phone, "कृपया उपलब्ध बटन में से चुनें।")

        else:
            logger.warning("❌ Unsupported message type: %s from %s", msg_type, user_phone)
            await sender.send_text(user_phone, "मैं अभी केवल टेक्स्ट और वॉइस नोट समझता हूँ।")

    except Exception:
        logger.exception("💥 Error in handle_incoming_message")
        if 'user_phone' in locals() and user_phone:
            try:
                await sender.send_text(user_phone, "क्षमा करें, कुछ गड़बड़ हुई। फिर कोशिश करें।")
            except Exception:
                logger.exception("💥 Failed to send fallback error message to user")


async def route_text_message(user_phone: str, text: str):
    user_session = await session.get_session(user_phone)
    state = user_session.get("chat_state", "new")
    logger.info("User session loaded: chat_state=%s", state)

    language = user_session.get("language") or os.getenv("WHATSAPP_DEFAULT_LANGUAGE", "hi")
    district = user_session.get("district") or os.getenv("WHATSAPP_DEFAULT_LOCATION", "Gujarat")

    await session.update_session(
        user_phone,
        {
            "language": language,
            "district": district,
            "chat_state": "active",
            "registered": True,
        },
    )
    await session.increment_message_count(user_phone)

    logger.info("Calling AI for %s in language %s", user_phone, language)
    reply = await get_ai_reply(user_phone, text, language, district)
    logger.info("AI reply received: %s", reply[:50])

    logger.info("Sending reply to %s", user_phone)
    await sender.send_text(user_phone, reply)
