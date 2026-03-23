import os
import tempfile
from typing import List, Dict, Any

import httpx
from dotenv import load_dotenv

load_dotenv(override=False)

WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN")
PHONE_NUMBER_ID = os.getenv("PHONE_NUMBER_ID")
if not WHATSAPP_TOKEN:
    raise RuntimeError("WHATSAPP_TOKEN is not set in environment. Set WHATSAPP_TOKEN in .env or host env.")
if not PHONE_NUMBER_ID:
    raise RuntimeError("PHONE_NUMBER_ID is not set in environment. Set PHONE_NUMBER_ID in .env or host env.")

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

    async with httpx.AsyncClient(timeout=30.0) as client:
        r = await client.post(BASE_URL, json=payload, headers=HEADERS)
        r.raise_for_status()
        return r.json()


async def send_audio(user_phone: str, audio_path: str) -> Dict[str, Any]:
    # upload media first
    with open(audio_path, "rb") as f:
        files = {
            "file": (os.path.basename(audio_path), f, "audio/mpeg"),
            "messaging_product": (None, "whatsapp"),
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            r = await client.post(MEDIA_URL, files=files, headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"})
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
        r.raise_for_status()
        return r.json()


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

    async with httpx.AsyncClient(timeout=30.0) as client:
        r = await client.post(BASE_URL, json=payload, headers=HEADERS)
        r.raise_for_status()
        return r.json()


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

    async with httpx.AsyncClient(timeout=30.0) as client:
        r = await client.post(BASE_URL, json=payload, headers=HEADERS)
        r.raise_for_status()
        return r.json()
