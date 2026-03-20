import os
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
    if params.get("hub.mode") == "subscribe" and params.get("hub.verify_token") == WHATSAPP_VERIFY_TOKEN:
        return PlainTextResponse(params.get("hub.challenge", ""))
    return PlainTextResponse("Forbidden", status_code=403)


@router.post("/webhook")
async def receive(request: Request, background_tasks: BackgroundTasks):
    data = await request.json()
    background_tasks.add_task(handle_incoming_message, data)
    return {"status": "ok"}


@router.post("/send")
async def send_text_message(payload: WhatsAppSendRequest):
    to = payload.to.strip()
    text = payload.text.strip()
    if not to or not text:
        raise HTTPException(status_code=400, detail="Both 'to' and 'text' are required.")

    try:
        result = await sender.send_text(to, text)
        return {"status": "sent", "result": result}

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid input: {exc}")

    except httpx.HTTPStatusError as exc:
        status_code = exc.response.status_code
        err_text = exc.response.text

        if status_code == 401:
            raise HTTPException(status_code=401, detail=f"Invalid WhatsApp token: {err_text}")
        if status_code == 403:
            raise HTTPException(status_code=403, detail=f"WhatsApp access forbidden: {err_text}")
        if status_code == 400:
            raise HTTPException(status_code=400, detail=f"WhatsApp request invalid: {err_text}")

        raise HTTPException(
            status_code=502,
            detail=f"WhatsApp API error ({status_code}): {err_text}"
        )

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to send WhatsApp message: {exc}")


@router.get("/send/health")
async def whatsapp_health_check():
    # quick token + number sanity check
    if not sender.WHATSAPP_TOKEN or not sender.PHONE_NUMBER_ID:
        raise HTTPException(status_code=500, detail="WHATSAPP_TOKEN or PHONE_NUMBER_ID not configured")

    try:
        r = await httpx.get(
            f"https://graph.facebook.com/v18.0/{sender.PHONE_NUMBER_ID}?access_token={sender.WHATSAPP_TOKEN}",
            timeout=10,
        )
        r.raise_for_status()
        return {"status": "ok", "body": r.json()}
    except httpx.HTTPStatusError as exc:
        return HTTPException(status_code=exc.response.status_code, detail=f"WA health check failed: {exc.response.text}")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"WA health check error: {exc}")
