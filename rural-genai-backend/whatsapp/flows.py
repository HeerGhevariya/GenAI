from typing import Dict, Any, List

from whatsapp import sender, session, templates


async def onboarding_welcome(user_phone: str) -> None:
    await session.set_chat_state(user_phone, "awaiting_district")
    text = templates.get_template("welcome", "hi")
    await sender.send_text(user_phone, text)


async def process_district(user_phone: str, district: str) -> None:
    await session.update_session(user_phone, {"district": district, "chat_state": "awaiting_language"})
    text = templates.get_template("language_choice", "hi", district=district)
    buttons = [
        {"id": "lang_hi", "title": "🇮🇳 हिंदी"},
        {"id": "lang_gu", "title": "🇮🇳 ગુજરાતી"},
        {"id": "lang_en", "title": "🇮🇳 English"},
    ]
    await sender.send_text(user_phone, text)
    await sender.send_buttons(user_phone, text, buttons)


async def process_language_choice(user_phone: str, lang_id: str) -> None:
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


async def send_main_menu(user_phone: str, district: str, language: str) -> None:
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


def normalize_command(text: str) -> str:
    return text.strip().lower()


async def process_active_message(user_phone: str, text: str, user_session: Dict[str, Any]) -> None:
    command = normalize_command(text)
    language = user_session.get("language", "hi")
    district = user_session.get("district", "")

    if command in {"menu", "मेनू", "メニュー"}:
        await send_main_menu(user_phone, district, language)
        return

    if command in {"clear", "clear history", "history clear"}:
        await sender.send_text(user_phone, templates.get_template("history_cleared", language))
        # Clear persisted history
        import httpx
        try:
            await sender.send_text(user_phone, "Chat history clear ho gaya. ✅")
            async with httpx.AsyncClient(timeout=20.0) as client:
                await client.delete(f"http://localhost:8080/history/{user_phone}")
        except Exception:
            pass
        return

    if command in {"help", "madad", "मदद"}:
        await sender.send_text(user_phone, templates.get_template("help_text", language))
        return

    if command in {"language", "bhasha"}:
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

    # Call existing AI brain (internal /chat)
    reply = await request_ai_reply_internally(user_phone, text, language, district)

    if not reply:
        await sender.send_text(user_phone, templates.get_template("error", language))
        return

    await sender.send_text(user_phone, reply)

    if len(reply) > 300:
        audio_path = await generate_tts_audio(reply, language)
        if audio_path:
            await sender.send_audio(user_phone, audio_path)


async def request_ai_reply_internally(user_phone: str, text: str, language: str, district: str) -> str:
    import httpx

    url = "http://localhost:8080/chat"
    payload = {
        "message": text,
        "session_id": user_phone,
        "language": language,
        "location": district,
    }
    try:
        async with httpx.AsyncClient(timeout=40.0) as client:
            r = await client.post(url, json=payload)
            r.raise_for_status()
            data = r.json()
            return data.get("reply", "")
    except Exception:
        return "Maafi! Abhi thoda busy hoon. 1 minute mein dobara try karein. 🙏"


async def generate_tts_audio(reply_text: str, language: str) -> str:
    import httpx
    import tempfile

    url = "http://localhost:8080/voice/speak"
    payload = {"text": reply_text, "language": language}

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            r = await client.post(url, json=payload)
            r.raise_for_status()
            media_bytes = r.content

        tmp_file = tempfile.NamedTemporaryFile(prefix="wa_tts_", suffix=".mp3", delete=False)
        tmp_file.write(media_bytes)
        tmp_file.flush()
        tmp_file.close()
        return tmp_file.name
    except Exception:
        return ""
