import logging
import os
import re
from typing import Dict, Any

import httpx
from dotenv import load_dotenv

from whatsapp import session, sender, voice, templates
from services.domain_service import detect_domain

load_dotenv(override=True)

logger = logging.getLogger(__name__)


WHATSAPP_CHAT_URL = os.getenv("WHATSAPP_INTERNAL_CHAT_URL", "http://localhost:8080/chat").strip()
WHATSAPP_CHAT_TIMEOUT = float(os.getenv("WHATSAPP_CHAT_TIMEOUT", "60"))
_chat_url_preview = WHATSAPP_CHAT_URL[:10] + "..." if WHATSAPP_CHAT_URL else "MISSING"
logger.info("WHATSAPP_INTERNAL_CHAT_URL loaded: %s", _chat_url_preview)


def _wa_session_id(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    return f"wa_{digits or phone}"


def _to_whatsapp_bold(text: str) -> str:
    text = re.sub(r"<\s*br\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<\s*/\s*p\s*>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<\s*p\s*>", "", text, flags=re.IGNORECASE)
    text = re.sub(r"<\s*(b|strong)\s*>(.*?)<\s*/\s*(b|strong)\s*>", r"*\2*", text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"^\s*#{1,6}\s*(.+)$", r"*\1*", text, flags=re.MULTILINE)
    text = re.sub(r"\*\*(.+?)\*\*", r"*\1*", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def format_for_whatsapp(reply: str, domain: str) -> str:
    emoji_map = {
        "agriculture": "🌾",
        "banking": "🏦",
        "government": "🏛️",
        "weather": "☁️",
        "general": "🤖",
    }
    topic_map = {
        "agriculture": "Krishi Salah",
        "banking": "Banking Salah",
        "government": "Sarkari Yojana",
        "weather": "Mausam Jankari",
        "general": "Sahayata",
    }

    resolved_domain = (domain or "general").strip().lower()
    emoji = emoji_map.get(resolved_domain, "🤖")
    topic = topic_map.get(resolved_domain, "Sahayata")

    cleaned = _to_whatsapp_bold(reply or "")
    if not cleaned:
        cleaned = "Maafi chahta hoon, iss waqt sahi jawab nahi ban paaya."

    if len(cleaned) > 1000:
        sentences = re.split(r"(?<=[.!?])\s+", cleaned)
        concise = " ".join([s.strip() for s in sentences if s.strip()][:5]).strip()
        cleaned = concise or cleaned[:1000]

    if len(cleaned) > 3900:
        cleaned = cleaned[:3900].rstrip() + "..."

    body = f"{emoji} *{topic}*\n{cleaned}".strip()
    if "koi aur sawaal" not in body.lower():
        body = body + "\n\nKoi aur sawaal? 😊"
    return body[:4096]


async def get_ai_reply(phone: str, text: str, language: str, district: str) -> tuple[str, str]:
    try:
        wa_session = _wa_session_id(phone)
        async with httpx.AsyncClient(
            follow_redirects=True,
            timeout=WHATSAPP_CHAT_TIMEOUT,
        ) as client:
            response = await client.post(
                WHATSAPP_CHAT_URL,
                json={
                    "message": text,
                    "session_id": wa_session,
                    "language": language,
                    "location": district if district else "India",
                    "whatsapp_mode": True,
                },
            )

            logger.info("Chat API status: %s", response.status_code)
            if response.status_code == 200:
                data = response.json()
                reply = data.get("reply", "")
                domain = data.get("domain") or detect_domain(text)
                if reply:
                    return reply, domain
                logger.error("Empty reply from chat API: %s", data)
                return "Maafi, abhi jawab nahi ban paaya. Kripya phir se poochhiye.", "general"

            logger.error("Chat API error %s: %s", response.status_code, response.text)
            return "Maafi, AI seva se jawaab nahi mila. Kripya dobara koshish karein.", "general"

    except httpx.TimeoutException:
        logger.exception("Chat API timed out after %ss", WHATSAPP_CHAT_TIMEOUT)
        return "Maafi, server ko jawaab dene mein zyada samay lag raha hai. 1 minute baad phir try karein.", "general"
    except Exception as e:
        logger.exception("get_ai_reply exception: %s: %s", type(e).__name__, e)
        return "Maafi, kuch takneeki samasya aa gayi. Kripya dobara koshish karein.", "general"


async def handle_incoming_message(data: Dict[str, Any]):
    try:
        logger.info("Received WhatsApp webhook payload")
        entries = data.get("entry", [])
        if not entries:
            logger.warning("No entry in webhook payload")
            return

        for entry in entries:
            changes = entry.get("changes", [])
            for change in changes:
                value = change.get("value", {})
                messages = value.get("messages", [])
                if not messages:
                    logger.info("No messages in webhook change (likely status callback)")
                    continue

                for message in messages:
                    user_phone = message.get("from")
                    if not user_phone:
                        logger.warning("Skipping message without sender phone")
                        continue

                    msg_type = message.get("type")
                    logger.info("Processing message type=%s from %s", msg_type, user_phone)

                    if msg_type == "text":
                        text = message.get("text", {}).get("body", "").strip()
                        if not text:
                            await sender.send_text(user_phone, "Kripya apna sawaal text mein bhejiye.")
                            continue
                        await route_text_message(user_phone, text)

                    elif msg_type == "audio":
                        audio_id = message.get("audio", {}).get("id")
                        if not audio_id:
                            logger.warning("No audio id for %s", user_phone)
                            await sender.send_text(user_phone, "Maafi, voice note padhne mein dikkat hui. Kripya text bhejiye.")
                            continue
                        try:
                            transcribed = await voice.transcribe_whatsapp_audio(audio_id)
                            await route_text_message(user_phone, transcribed)
                        except Exception:
                            logger.exception("Voice transcription failed for %s", user_phone)
                            await sender.send_text(user_phone, "Maafi, voice note samajhne mein samasya hui. Kripya text bhejiye.")

                    elif msg_type == "interactive":
                        interactive = message.get("interactive", {})
                        button_reply = interactive.get("button_reply")
                        if button_reply and button_reply.get("id"):
                            await route_text_message(user_phone, button_reply.get("id"))
                        else:
                            await sender.send_text(user_phone, "Kripya diye gaye vikalpon mein se chunav karein.")

                    else:
                        logger.warning("Unsupported message type: %s", msg_type)
                        await sender.send_text(user_phone, "Maafi, main abhi text aur voice note hi samajhta hoon.")

    except Exception:
        logger.exception("Error in handle_incoming_message")
        if 'user_phone' in locals() and user_phone:
            try:
                await sender.send_text(user_phone, "Maafi, kuch galti ho gayi. Kripya dobara koshish karein.")
            except Exception:
                logger.exception("Failed to send fallback error message to user")


async def route_text_message(user_phone: str, text: str):
    try:
        # Send an immediate acknowledgement so user gets a fast WhatsApp response.
        try:
            await sender.send_text(user_phone, "⏳ Soch raha hoon...")
        except Exception:
            logger.exception("Failed to send instant acknowledgement to %s", user_phone)

        user_session = await session.get_session(user_phone)
        chat_state = user_session.get("chat_state", "new")
        language = user_session.get("language") or os.getenv("WHATSAPP_DEFAULT_LANGUAGE", "hi")
        district = user_session.get("district") or os.getenv("WHATSAPP_DEFAULT_LOCATION", "India")
        logger.info("Session state=%s lang=%s", chat_state, language)

        command = text.strip().lower()
        if command in {"menu", "मेनू", "menu", "main menu"}:
            menu_text = templates.get_template("menu_text", language, district=district)
            await sender.send_text(user_phone, menu_text)
            return

        if command in {"help", "madad", "मदद"}:
            await sender.send_text(user_phone, templates.get_template("help_text", language))
            return

        if chat_state == "new":
            await sender.send_text(user_phone, templates.get_template("welcome", language))
            await session.set_chat_state(user_phone, "awaiting_district")
            await session.increment_message_count(user_phone)
            return

        if chat_state == "awaiting_district":
            district = text.strip()
            await session.update_session(
                user_phone,
                {
                    "district": district,
                    "chat_state": "awaiting_language",
                },
            )
            await sender.send_text(
                user_phone,
                f"✅ {district} register ho gaya.\nBhasha chunein:\n1️⃣ Hindi\n2️⃣ Gujarati\n3️⃣ English",
            )
            await session.increment_message_count(user_phone)
            return

        if chat_state == "awaiting_language":
            language_map = {
                "1": "hi",
                "2": "gu",
                "3": "en",
                "hi": "hi",
                "hindi": "hi",
                "gu": "gu",
                "gujarati": "gu",
                "en": "en",
                "english": "en",
            }
            selected_lang = language_map.get(command)
            if not selected_lang:
                await sender.send_text(user_phone, "कृपया 1, 2 या 3 चुनें।")
                await session.increment_message_count(user_phone)
                return

            await session.update_session(
                user_phone,
                {
                    "language": selected_lang,
                    "chat_state": "active",
                    "registered": True,
                },
            )
            await sender.send_text(user_phone, "🎉 Registration complete! Ab sawaal poochein!")
            await session.increment_message_count(user_phone)
            return

        # Active state - call AI and return final response.
        logger.info("Calling AI for %s in language %s", user_phone, language)
        reply, domain = await get_ai_reply(user_phone, text, language, district)
        formatted_reply = format_for_whatsapp(reply, domain)
        logger.info("AI reply: %s", reply[:50])
        await sender.send_text(user_phone, formatted_reply)
        logger.info("Reply sent to %s", user_phone)

        await session.increment_message_count(user_phone)

    except Exception:
        logger.exception("route_text_message error", exc_info=True)
        await sender.send_text(user_phone, "Maafi, kuch takneeki samasya aa gayi. Kripya dobara koshish karein.")
