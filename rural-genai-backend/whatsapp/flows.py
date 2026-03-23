import logging
import os
from typing import Dict, Any, List

from dotenv import load_dotenv

from whatsapp import sender, session, templates

load_dotenv(override=False)


async def onboarding_welcome(user_phone: str) -> None:
    logging.info(f"📨 Starting onboarding for {user_phone}")
    await session.set_chat_state(user_phone, "awaiting_district")
    text = templates.get_template("welcome", "hi")
    await sender.send_text(user_phone, text)
    logging.info(f"✅ Onboarding welcome sent to {user_phone}")


async def process_district(user_phone: str, district: str) -> None:
    logging.info(f"📍 Processing district '{district}' for {user_phone}")
    await session.update_session(user_phone, {"district": district, "chat_state": "awaiting_language"})
    text = templates.get_template("language_choice", "hi", district=district)
    buttons = [
        {"id": "lang_hi", "title": "🇮🇳 हिंदी"},
        {"id": "lang_gu", "title": "🇮🇳 ગુજરાતી"},
        {"id": "lang_en", "title": "🇮🇳 English"},
    ]
    await sender.send_text(user_phone, text)
    await sender.send_buttons(user_phone, text, buttons)
    logging.info(f"✅ Language choice sent to {user_phone}")


async def process_language_choice(user_phone: str, lang_id: str) -> None:
    logging.info(f"🌐 Processing language choice {lang_id} for {user_phone}")
    map_lang = {
        "lang_hi": "hi",
        "lang_gu": "gu",
        "lang_en": "en",
    }
    language = map_lang.get(lang_id, "hi")

    await session.update_session(user_phone, {"language": language, "chat_state": "active", "registered": True})

    ss = await session.get_session(user_phone)
    district = ss.get("district", "your district")
    menu_text = templates.get_template("registration_complete", language)
    await sender.send_text(user_phone, menu_text)

    await send_main_menu(user_phone, district, language)
    logging.info(f"✅ Registration complete for {user_phone} in {language}")


async def send_main_menu(user_phone: str, district: str, language: str) -> None:
    logging.info(f"📋 Sending main menu to {user_phone}")
    body = templates.get_template("menu_text", language, district=district)
    sections = [
        {
            "title": "🌾 Agriculture",
            "rows": [
                {"id": "btn_agriculture", "title": "कृषि सलाह"},
                {"id": "btn_pest", "title": "कीट और रोग"},
                {"id": "btn_weather", "title": "मौसम जानकारी"},
            ],
        },
        {
            "title": "🏦 Banking",
            "rows": [
                {"id": "btn_banking", "title": "बैंकिंग सुरक्षा"},
                {"id": "btn_upi", "title": "UPI सहायता"},
            ],
        },
        {
            "title": "🏛️ Government",
            "rows": [
                {"id": "btn_government", "title": "सरकारी योजनाएँ"},
                {"id": "btn_pmkisan", "title": "PM Kisan"},
            ],
        },
    ]
    await sender.send_list(user_phone, "🌟 Registration Complete!", body, "मेनू देखें", sections)
    logging.info(f"✅ Main menu sent to {user_phone}")


def normalize_command(text: str) -> str:
    return text.strip().lower()


async def process_active_message(user_phone: str, text: str, user_session: Dict[str, Any]) -> None:
    logging.info(f"💬 Processing active message from {user_phone}: '{text[:50]}...'")
    command = normalize_command(text)
    language = user_session.get("language", "hi")
    district = user_session.get("district", "")

    if command in {"menu", "मेनू", "メニュー"}:
        logging.info(f"📋 User {user_phone} requested menu")
        await send_main_menu(user_phone, district, language)
        return

    if command in {"clear", "clear history", "history clear"}:
        logging.info(f"🗑️ User {user_phone} requested history clear")
        await sender.send_text(user_phone, templates.get_template("history_cleared", language))
        # Clear persisted history
        import httpx
        try:
            await sender.send_text(user_phone, "Chat history clear ho gaya. ✅")
            async with httpx.AsyncClient(timeout=20.0) as client:
                await client.delete(f"http://localhost:8080/history/{user_phone}")
            logging.info(f"✅ History cleared for {user_phone}")
        except Exception as e:
            logging.warning(f"❌ Failed to clear history for {user_phone}: {e}")
        return

    if command in {"help", "madad", "मदद"}:
        logging.info(f"❓ User {user_phone} requested help")
        await sender.send_text(user_phone, templates.get_template("help_text", language))
        return

    if command in {"language", "bhasha"}:
        logging.info(f"🌐 User {user_phone} requested language change")
        # request language selection again
        await session.update_session(user_phone, {"chat_state": "awaiting_language"})
        return await process_district(user_phone, district)

    # domain shortcut buttons
    shortcuts = {
        "btn_agriculture": "मुझे आज की खेती सलाह चाहिए",
        "btn_banking": "बैंक फ्रॉड से कैसे बचें",
        "btn_government": "PM Kisan योजना के बारे में बताओ",
        "btn_weather": f"आज {district} में मौसम कैसा है?",
    }

    if text in shortcuts:
        text = shortcuts[text]
        logging.info(f"🔄 Converted shortcut {text[:30]}... for {user_phone}")

    # Call existing AI brain (internal /chat)
    reply = await request_ai_reply_internally(user_phone, text, language, district)

    if not reply:
        logging.error(f"❌ No reply generated for {user_phone}")
        await sender.send_text(user_phone, templates.get_template("error", language))
        return

    await sender.send_text(user_phone, reply)
    logging.info(f"✅ Reply sent to {user_phone}")

    if len(reply) > 300:
        logging.info(f"🔊 Generating TTS for long reply to {user_phone}")
        audio_path = await generate_tts_audio(reply, language)
        if audio_path:
            await sender.send_audio(user_phone, audio_path)
            logging.info(f"✅ Audio sent to {user_phone}")
        else:
            logging.warning(f"❌ TTS failed for {user_phone}")


async def request_ai_reply_internally(user_phone: str, text: str, language: str, district: str) -> str:
    import httpx

    url = os.getenv("WHATSAPP_INTERNAL_CHAT_URL", "http://localhost:8080/chat")
    fallback_language = os.getenv("WHATSAPP_DEFAULT_LANGUAGE", "hi")
    fallback_location = os.getenv("WHATSAPP_DEFAULT_LOCATION", "Gujarat")
    payload = {
        "message": text,
        "session_id": user_phone,
        "language": (language or fallback_language),
        "location": (district or fallback_location),
    }
    try:
        logging.info(f"🤖 Requesting AI reply for {user_phone} via {url}")
        async with httpx.AsyncClient(timeout=40.0, follow_redirects=True) as client:
            r = await client.post(url, json=payload)
            r.raise_for_status()
            try:
                data = r.json()
            except ValueError as exc:
                logging.error(
                    f"❌ AI response was not JSON for {user_phone}. "
                    f"status={r.status_code}, body={r.text[:200]}"
                )
                return "क्षमा करें, AI सेवा से सही उत्तर नहीं मिला। कृपया फिर कोशिश करें।"
            reply = data.get("reply", "")
            if not reply:
                logging.error(
                    f"❌ AI response missing 'reply' for {user_phone}. "
                    f"keys={list(data.keys()) if isinstance(data, dict) else type(data)}"
                )
                return "क्षमा करें, अभी जवाब नहीं बन पाया। कृपया फिर कोशिश करें।"
            logging.info(f"✅ AI reply received for {user_phone}: {len(reply)} chars")
            return reply
    except httpx.TimeoutException:
        logging.error(f"⏰ AI request timeout for {user_phone} (url={url})")
        return "Maafi! Abhi thoda busy hoon. 1 minute mein dobara try karein. 🙏"
    except httpx.HTTPStatusError as e:
        logging.error(
            f"❌ AI request failed for {user_phone}: "
            f"status={e.response.status_code}, body={e.response.text[:300]}"
        )
        return "क्षमा करें, कुछ तकनीकी समस्या है। फिर कोशिश करें।"
    except Exception as e:
        logging.exception(f"💥 Unexpected error in AI request for {user_phone}: {e}")
        return "Maafi! Abhi thoda busy hoon. 1 minute mein dobara try karein. 🙏"


async def generate_tts_audio(reply_text: str, language: str) -> str:
    import httpx
    import tempfile

    url = "http://localhost:8080/voice/speak"
    payload = {"text": reply_text, "language": language}

    try:
        logging.info(f"🔊 Generating TTS audio for language {language}")
        async with httpx.AsyncClient(timeout=60.0) as client:
            r = await client.post(url, json=payload)
            r.raise_for_status()
            media_bytes = r.content

        tmp_file = tempfile.NamedTemporaryFile(prefix="wa_tts_", suffix=".mp3", delete=False)
        tmp_file.write(media_bytes)
        tmp_file.flush()
        tmp_file.close()
        logging.info(f"✅ TTS audio generated: {tmp_file.name}")
        return tmp_file.name
    except Exception as e:
        logging.exception(f"❌ TTS generation failed")
        return ""
