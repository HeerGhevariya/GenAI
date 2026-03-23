import os
import logging
import httpx
from fastapi import APIRouter, Request, BackgroundTasks, HTTPException
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel

from whatsapp.handler import handle_incoming_message
from whatsapp import sender

WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "rural_genai_secret_2026")

router = APIRouter()


class WhatsAppSendRequest(BaseModel):
    to: str
    text: str


@router.get("/webhook")
async def verify(request: Request):
    params = request.query_params
    logging.info("🔍 Webhook verification attempt")
    if params.get("hub.mode") == "subscribe" and params.get("hub.verify_token") == WHATSAPP_VERIFY_TOKEN:
        challenge = params.get("hub.challenge", "")
        logging.info("✅ Webhook verified successfully")
        return PlainTextResponse(challenge)
    logging.warning("❌ Webhook verification failed")
    return PlainTextResponse("Forbidden", status_code=403)


@router.post("/webhook")
async def receive(request: Request, background_tasks: BackgroundTasks):
    logging.info("📨 Incoming WhatsApp webhook")
    try:
        data = await request.json()
        background_tasks.add_task(handle_incoming_message, data)
        logging.info("✅ Webhook payload queued for processing")
        return {"status": "ok"}
    except Exception:
        logging.exception("❌ Failed to parse webhook payload")
        raise HTTPException(status_code=400, detail="Invalid webhook payload")


@router.post("/send")
async def send_text_message(payload: WhatsAppSendRequest):
    to = payload.to.strip()
    text = payload.text.strip()
    if not to or not text:
        logging.warning("❌ Invalid send request: missing to or text")
        raise HTTPException(status_code=400, detail="Both 'to' and 'text' are required.")

    try:
        logging.info(f"📤 Sending WhatsApp message to {to}")
        result = await sender.send_text(to, text)
        logging.info(f"✅ Message sent successfully to {to}")
        return {"status": "sent", "result": result}

    except ValueError as exc:
        logging.warning(f"❌ Validation error: {exc}")
        raise HTTPException(status_code=400, detail=f"Invalid input: {exc}")

    except httpx.HTTPStatusError as exc:
        err_text = exc.response.text
        status_code = exc.response.status_code
        logging.error(f"❌ WhatsApp API error {status_code}: {err_text}")

        if status_code == 401:
            raise HTTPException(status_code=401, detail=f"Invalid WhatsApp token: {err_text}")
        if status_code == 403:
            raise HTTPException(status_code=403, detail=f"WhatsApp access forbidden: {err_text}")
        if status_code == 400:
            raise HTTPException(status_code=400, detail=f"WhatsApp request invalid: {err_text}")
        if status_code == 429:
            raise HTTPException(status_code=429, detail=f"WhatsApp rate limit exceeded: {err_text}")
        if status_code == 500:
            raise HTTPException(status_code=500, detail=f"WhatsApp server error: {err_text}")

        raise HTTPException(
            status_code=502,
            detail=f"WhatsApp API error ({status_code}): {err_text}"
        )

    except Exception as exc:
        logging.exception(f"💥 Unexpected error sending message to {to}")
        raise HTTPException(status_code=500, detail=f"Failed to send WhatsApp message: {exc}")


@router.get("/send/health")
async def whatsapp_health_check():
    logging.info("🏥 WhatsApp health check requested")
    # quick token + number sanity check
    if not sender.WHATSAPP_TOKEN or not sender.PHONE_NUMBER_ID:
        logging.error("❌ Missing WHATSAPP_TOKEN or PHONE_NUMBER_ID")
        raise HTTPException(status_code=500, detail="WHATSAPP_TOKEN or PHONE_NUMBER_ID not configured")

    try:
        logging.info("🔗 Testing WhatsApp API connectivity")
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.get(
                f"https://graph.facebook.com/v18.0/{sender.PHONE_NUMBER_ID}",
                params={"access_token": sender.WHATSAPP_TOKEN},
            )
        r.raise_for_status()
        logging.info("✅ WhatsApp API health check passed")
        return {"status": "ok", "body": r.json()}
    except httpx.HTTPStatusError as exc:
        logging.error(f"❌ Health check failed: {exc.response.status_code} - {exc.response.text}")
        raise HTTPException(status_code=exc.response.status_code, detail=f"WA health check failed: {exc.response.text}")
    except Exception as exc:
        logging.exception("💥 Health check error")
        raise HTTPException(status_code=500, detail=f"WA health check error: {exc}")
