import logging
from typing import Dict, Any

from whatsapp import session, flows, sender, voice, templates


async def handle_incoming_message(data: Dict[str, Any]):
    try:
        entry = data.get("entry", [])
        if not entry:
            return

        changes = entry[0].get("changes", [])
        if not changes:
            return

        value = changes[0].get("value", {})
        messages = value.get("messages", [])
        if not messages:
            return

        message = messages[0]
        user_phone = message.get("from")
        if not user_phone:
            return

        msg_type = message.get("type")

        if msg_type == "text":
            text = message.get("text", {}).get("body", "").strip()
            await route_text_message(user_phone, text)

        elif msg_type == "audio":
            audio_id = message.get("audio", {}).get("id")
            if not audio_id:
                await sender.send_text(user_phone, "Voice note प्राप्त हुआ पर कुछ त्रुटि है।")
                return
            try:
                transcribed = await voice.transcribe_whatsapp_audio(audio_id)
                await route_text_message(user_phone, transcribed)
            except Exception as exc:
                logging.exception("whatsapp voice transcription failed")
                await sender.send_text(user_phone, "Voice note सुनने में समस्या हुई। कृपया टेक्स्ट भेजें।")

        elif msg_type == "interactive":
            interactive = message.get("interactive", {})
            button_reply = interactive.get("button_reply")
            if button_reply:
                button_id = button_reply.get("id")
                await route_button_tap(user_phone, button_id)
            else:
                await sender.send_text(user_phone, "कृपया उपलब्ध बटन में से चुनें।")

        else:
            await sender.send_text(user_phone, "मैं अभी केवल टेक्स्ट और वॉइस नोट समझता हूँ।")

    except Exception as exc:
        logging.exception("Error in handle_incoming_message")
        if 'user_phone' in locals() and user_phone:
            await sender.send_text(user_phone, "क्षमा करें, कुछ गड़बड़ हुई। फिर कोशिश करें।")


async def route_text_message(user_phone: str, text: str):
    user_session = await session.get_session(user_phone)
    state = user_session.get("chat_state", "new")

    if state == "new":
        await flows.onboarding_welcome(user_phone)
        return

    if state == "awaiting_district":
        await flows.process_district(user_phone, text)
        return

    if state == "awaiting_language":
        norm = text.strip().lower()
        map_lang = {
            "hindi": "lang_hi",
            "हिन्दी": "lang_hi",
            "hi": "lang_hi",
            "gujarati": "lang_gu",
            "ગુજરાતી": "lang_gu",
            "gu": "lang_gu",
            "english": "lang_en",
            "en": "lang_en",
        }
        button_id = map_lang.get(norm)
        if button_id:
            await flows.process_language_choice(user_phone, button_id)
        else:
            await sender.send_text(user_phone, "कृपया उपयुक्त भाषा चुनें: हिंदी/ગુજરાતી/English")
        return

    if state == "active":
        await flows.process_active_message(user_phone, text, user_session)
        return

    # fallback
    await sender.send_text(user_phone, templates.get_template("error", user_session.get("language", "hi")))


async def route_button_tap(user_phone: str, button_id: str):
    if button_id.startswith("lang_"):
        await flows.process_language_choice(user_phone, button_id)
        return

    if button_id in {"btn_agriculture", "btn_banking", "btn_government", "btn_weather"}:
        user_session = await session.get_session(user_phone)
        await flows.process_active_message(user_phone, button_id, user_session)
        return

    await sender.send_text(user_phone, "क्षमा करें, यह विकल्प अभी समर्थित नहीं है।")
