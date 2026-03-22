import httpx
import traceback

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from database.db import save_message
from services.domain_service import detect_domain
from services.image_service import analyze_image
from services.language_service import detect_language
from services.nvidia_service import NVIDIA_API_KEY, NVIDIA_MODEL

router = APIRouter()

ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
MAX_FILE_SIZE_MB = 10


@router.post("/analyze-image")
async def analyze_image_endpoint(
    file: UploadFile = File(...),
    session_id: str = Form(...),
    language: str = Form(default="auto"),
    location: str = Form(default=""),
    question: str = Form(default=""),
):
    print(f"📷 Image upload received: {file.filename}, type: {file.content_type}, session: {session_id}")

    if file.content_type not in ALLOWED_TYPES:
        print(f"❌ Invalid file type: {file.content_type}")
        raise HTTPException(status_code=400, detail=f"Invalid file type: {file.content_type}")

    image_bytes = await file.read()
    print(f"📦 Image size: {len(image_bytes) / 1024:.1f} KB")

    file_size_mb = len(image_bytes) / (1024 * 1024)
    if file_size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(status_code=400, detail=f"File too large: {file_size_mb:.1f}MB")

    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty file uploaded")

    detected_language = language
    if language == "auto":
        detected_language = detect_language(question) if question.strip() else "hi"

    detected_domain = detect_domain(question) if question.strip() else "agriculture"

    print(f"🌐 Language: {detected_language}, Domain: {detected_domain}")

    try:
        print("🤖 Sending image to AI model...")
        reply = await analyze_image(
            image_bytes=image_bytes,
            content_type=file.content_type,
            language=detected_language,
            domain=detected_domain,
            user_question=question,
        )
        print(f"✅ AI replied successfully: {reply[:80]}...")

    except Exception as e:
        print(f"❌ IMAGE ROUTE ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail=f"AI analysis failed: {str(e)}",
        )

    user_content = f"[Image uploaded] {question}" if question.strip() else "[Image uploaded]"

    await save_message(
        session_id=session_id,
        role="user",
        content=user_content,
        language=detected_language,
        domain=detected_domain,
    )

    await save_message(
        session_id=session_id,
        role="assistant",
        content=reply,
        language=detected_language,
        domain=detected_domain,
    )

    print("💾 Messages saved to MongoDB")

    return JSONResponse(
        content={
            "reply": reply,
            "language": detected_language,
            "domain": detected_domain,
            "session_id": session_id,
            "image_analyzed": True,
            "filename": file.filename,
        }
    )


@router.get("/test")
async def test_image_route():
    """Simple test to confirm image route is working"""
    return {
        "status": "ok",
        "message": "Image route is reachable",
        "model": NVIDIA_MODEL,
    }


@router.get("/test-auth")
async def test_auth():
    """Test if NVIDIA API key is working correctly"""
    if not NVIDIA_API_KEY:
        return {
            "status": "error",
            "message": "NVIDIA_API_KEY not found in .env file",
            "fix": "Add NVIDIA_API_KEY=nvapi-... to your .env file"
        }

    headers = {
        "Authorization": f"Bearer {NVIDIA_API_KEY}",
        "Content-Type": "application/json"
    }

    payload = {
        "model": NVIDIA_MODEL,
        "messages": [
            {"role": "user", "content": "Say hello in one word"}
        ],
        "max_tokens": 10,
        "temperature": 0,
        "top_p": 1,
        "stream": False,
        "chat_template_kwargs": {"thinking": True},
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                headers=headers,
                json=payload
            )
            if response.status_code == 200:
                data = response.json()
                reply = data["choices"][0]["message"]["content"]
                return {
                    "status": "✅ success",
                    "message": "NVIDIA API key is working perfectly",
                    "model": NVIDIA_MODEL,
                    "test_reply": reply
                }
            else:
                return {
                    "status": "❌ error",
                    "http_status": response.status_code,
                    "error": response.text,
                    "key_preview": f"{NVIDIA_API_KEY[:15]}..."
                }
    except Exception as e:
        print(f"❌ IMAGE TEST-AUTH ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        return {
            "status": "❌ error",
            "message": str(e),
            "key_preview": f"{NVIDIA_API_KEY[:15]}..." if NVIDIA_API_KEY else ""
        }


@router.get("/test-nvidia")
async def test_nvidia_image_route():
    """Quick NVIDIA endpoint ping for image flow diagnostics."""
    if not NVIDIA_API_KEY:
        return {
            "status": "error",
            "message": "NVIDIA_API_KEY missing",
        }

    headers = {
        "Authorization": f"Bearer {NVIDIA_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": NVIDIA_MODEL,
        "messages": [{"role": "user", "content": "Reply with exactly: image route ok"}],
        "max_tokens": 16,
        "temperature": 0,
        "top_p": 1,
        "stream": False,
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                headers=headers,
                json=payload,
            )
        return {
            "status": "ok" if response.status_code == 200 else "error",
            "http_status": response.status_code,
            "model": NVIDIA_MODEL,
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e),
            "model": NVIDIA_MODEL,
        }
