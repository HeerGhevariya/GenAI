import os
import tempfile
from typing import List, Dict, Any
import logging

import httpx
from dotenv import load_dotenv

load_dotenv(override=False)

logger = logging.getLogger(__name__)

WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN")
PHONE_NUMBER_ID = os.getenv("PHONE_NUMBER_ID")
_token_preview = f"{WHATSAPP_TOKEN[:10]}..." if WHATSAPP_TOKEN else "MISSING"
_phone_id_preview = f"{PHONE_NUMBER_ID[:10]}..." if PHONE_NUMBER_ID else "MISSING"
logger.info("WHATSAPP_TOKEN loaded: %s", _token_preview)
logger.info("PHONE_NUMBER_ID loaded: %s", _phone_id_preview)
if not WHATSAPP_TOKEN:
    logger.warning("WHATSAPP_TOKEN is not set in environment")
if not PHONE_NUMBER_ID:
    logger.warning("PHONE_NUMBER_ID is not set in environment")

BASE_URL = f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages"
MEDIA_URL = f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/media"

HEADERS = {
    "Authorization": f"Bearer {WHATSAPP_TOKEN}",
    "Content-Type": "application/json",
}


async def send_text(user_phone: str, text: str) -> Dict[str, Any]:
    if not user_phone or not user_phone.isdigit() or len(user_phone) < 10:
        raise ValueError("Invalid phone number. Must be digits with country code, e.g. 919924358593.")
    if not text or not text.strip():
        raise ValueError("Message text cannot be empty.")

    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "text",
        "text": {"body": text, "preview_url": False},
    }

    logger.info("WhatsApp send attempt: to=%s chars=%s", user_phone, len(text))
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(BASE_URL, json=payload, headers=HEADERS)
            logger.info("WhatsApp text send status: %s", r.status_code)
            if r.status_code != 200:
                logger.error("WhatsApp text send failed: %s", r.text)
            r.raise_for_status()
            return r.json()
    except httpx.HTTPStatusError:
        logger.exception("WhatsApp API returned error while sending text to %s", user_phone)
        raise
    except Exception as exc:
        logger.exception("Unexpected error while sending text to %s", user_phone)
        raise RuntimeError(f"WhatsApp message bhejne mein dikkat aayi: {type(exc).__name__}: {exc}") from exc


async def send_audio(user_phone: str, audio_path: str) -> Dict[str, Any]:
    logger.info("WhatsApp audio send attempt: to=%s file=%s", user_phone, audio_path)
    try:
        # upload media first
        with open(audio_path, "rb") as f:
            files = {
                "file": (os.path.basename(audio_path), f, "audio/mpeg"),
                "messaging_product": (None, "whatsapp"),
            }
            async with httpx.AsyncClient(timeout=60.0) as client:
                r = await client.post(MEDIA_URL, files=files, headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"})
                logger.info("WhatsApp media upload status: %s", r.status_code)
                if r.status_code != 200:
                    logger.error("WhatsApp media upload failed: %s", r.text)
                r.raise_for_status()
                data = r.json()

        media_id = data.get("id")
        if not media_id:
            raise RuntimeError("Failed to upload WhatsApp media")

        payload = {
            "messaging_product": "whatsapp",
            "to": user_phone,
            "type": "audio",
            "audio": {"id": media_id},
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(BASE_URL, json=payload, headers=HEADERS)
            logger.info("WhatsApp audio send status: %s", r.status_code)
            if r.status_code != 200:
                logger.error("WhatsApp audio send failed: %s", r.text)
            r.raise_for_status()
            return r.json()
    except Exception as exc:
        logger.exception("Unexpected error while sending audio to %s", user_phone)
        raise RuntimeError(f"WhatsApp audio bhejne mein dikkat aayi: {type(exc).__name__}: {exc}") from exc


async def send_buttons(user_phone: str, body_text: str, buttons: List[Dict[str, str]]) -> Dict[str, Any]:
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "interactive",
        "interactive": {
            "type": "button",
            "body": {"text": body_text},
            "action": {
                "buttons": [
                    {"type": "reply", "reply": {"id": btn["id"], "title": btn["title"]}}
                    for btn in buttons[:3]
                ]
            },
        },
    }

    logger.info("WhatsApp buttons send attempt: to=%s", user_phone)
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(BASE_URL, json=payload, headers=HEADERS)
            logger.info("WhatsApp buttons send status: %s", r.status_code)
            if r.status_code != 200:
                logger.error("WhatsApp buttons send failed: %s", r.text)
            r.raise_for_status()
            return r.json()
    except Exception as exc:
        logger.exception("Unexpected error while sending buttons to %s", user_phone)
        raise RuntimeError(f"WhatsApp button bhejne mein dikkat aayi: {type(exc).__name__}: {exc}") from exc


async def send_list(
    user_phone: str,
    header: str,
    body_text: str,
    button_text: str,
    sections: List[Dict[str, Any]],
) -> Dict[str, Any]:
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "interactive",
        "interactive": {
            "type": "list",
            "header": {"type": "text", "text": header},
            "body": {"text": body_text},
            "footer": {"text": "Rural GenAI"},
            "action": {"button": button_text, "sections": sections},
        },
    }

    logger.info("WhatsApp list send attempt: to=%s", user_phone)
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(BASE_URL, json=payload, headers=HEADERS)
            logger.info("WhatsApp list send status: %s", r.status_code)
            if r.status_code != 200:
                logger.error("WhatsApp list send failed: %s", r.text)
            r.raise_for_status()
            return r.json()
    except Exception as exc:
        logger.exception("Unexpected error while sending list to %s", user_phone)
        raise RuntimeError(f"WhatsApp list bhejne mein dikkat aayi: {type(exc).__name__}: {exc}") from exc
