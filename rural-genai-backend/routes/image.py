from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse
import traceback

from database.db import save_message
from services.domain_service import detect_domain
from services.image_service import analyze_image
from services.language_service import detect_language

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
        "model": "google/gemini-2.0-flash-exp:free",
    }


@router.get("/test-auth")
async def test_auth():
    """Test if Gemini API key is working correctly"""
    import httpx
    from dotenv import load_dotenv
    import os

    load_dotenv(override=True)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not api_key:
        return {
            "status": "error",
            "message": "GEMINI_API_KEY not found in .env file",
            "fix": "Add GEMINI_API_KEY=your_key to your .env file"
        }

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    payload = {
        "model": "gemini-2.0-flash-exp",
        "messages": [
            {"role": "user", "content": "Say hello in one word"}
        ],
        "max_tokens": 10
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                headers=headers,
                json=payload
            )
            if response.status_code == 200:
                data = response.json()
                reply = data["choices"][0]["message"]["content"]
                return {
                    "status": "✅ success",
                    "message": "Gemini API key is working perfectly",
                    "model": "gemini-2.0-flash-exp",
                    "test_reply": reply
                }
            else:
                return {
                    "status": "❌ error",
                    "http_status": response.status_code,
                    "error": response.text,
                    "key_preview": f"{api_key[:15]}..."
                }
    except Exception as e:
        print(f"❌ IMAGE TEST-AUTH ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        return {
            "status": "❌ error",
            "message": str(e),
            "key_preview": f"{api_key[:15]}..." if api_key else ""
        }
