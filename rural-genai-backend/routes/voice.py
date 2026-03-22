import io
import shutil
import subprocess

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from database.db import get_session_history, save_message
from services.domain_service import detect_domain
from services.kimi_service import ask_kimi
from services.language_service import detect_language
from services.weather_service import get_weather
from services.voice_service import generate_speech, get_ffmpeg_command, transcribe_audio

router = APIRouter()

SUPPORTED_AUDIO_PREFIXES = [
    "audio/webm",
    "audio/ogg",
    "audio/wav",
    "audio/mp4",
    "audio/mpeg",
    "audio/x-m4a",
    "application/octet-stream",
]


def _is_supported_audio(content_type: str | None) -> bool:
    if not content_type:
        return True
    normalized = content_type.lower().replace(" ", "")
    return any(normalized.startswith(prefix) for prefix in SUPPORTED_AUDIO_PREFIXES)


def _infer_audio_extension(content_type: str | None, filename: str | None) -> str:
    normalized = (content_type or "").lower().replace(" ", "")

    if normalized.startswith("audio/ogg"):
        return "ogg"
    if normalized.startswith("audio/mp4") or normalized.startswith("audio/x-m4a"):
        return "mp4"
    if normalized.startswith("audio/wav"):
        return "wav"
    if normalized.startswith("audio/mpeg"):
        return "mp3"

    if filename and "." in filename:
        return filename.rsplit(".", 1)[1].lower()

    return "webm"


@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...), language: str = Form(default="hi")):
    """
    Transcribe audio to text.
    Supports Hindi (hi), Gujarati (gu), English (en), Hinglish (hinglish).
    Accepts: audio/webm, audio/ogg, audio/wav, audio/mp4
    """
    print("\nTRANSCRIBE REQUEST")
    print(f"   File: {file.filename}")
    print(f"   Content-Type: {file.content_type}")
    print(f"   Language: {language}")

    if not _is_supported_audio(file.content_type):
        raise HTTPException(
            status_code=415,
            detail=(
                "Unsupported audio format. Please use webm, ogg, wav, mp4, or m4a."
            ),
        )

    audio_bytes = await file.read()
    print(f"   Size: {len(audio_bytes) / 1024:.1f} KB")

    if not audio_bytes or len(audio_bytes) < 500:
        raise HTTPException(
            status_code=400,
            detail="Audio file is empty or too short. Please record again.",
        )

    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Audio file too large. Maximum 25MB allowed.",
        )

    try:
        input_ext = _infer_audio_extension(file.content_type, file.filename)
        print(f"   Inferred extension: {input_ext}")

        transcribed_text = transcribe_audio(audio_bytes, language, input_ext=input_ext)

        if not transcribed_text or not transcribed_text.strip():
            raise HTTPException(
                status_code=422,
                detail="No speech detected. Please speak clearly and try again.",
            )

        try:
            detected_lang = detect_language(transcribed_text)
        except Exception:
            detected_lang = language

        print(f"Final transcript: '{transcribed_text}'")
        print(f"Detected language: {detected_lang}")

        return {
            "transcribed_text": transcribed_text,
            "language": detected_lang,
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Transcription route error: {str(e)}")

        error_text = str(e)
        user_audio_errors = [
            "Could not understand audio",
            "Audio too short",
            "No speech detected",
        ]
        if any(marker in error_text for marker in user_audio_errors):
            raise HTTPException(
                status_code=422,
                detail=(
                    "Could not understand audio clearly. "
                    "Please speak a little longer and closer to the microphone."
                ),
            )

        error_messages = {
            "hi": f"आवाज पहचानने में समस्या: {error_text[:100]}",
            "gu": f"અવાજ ઓળખવામાં સમસ્યા: {error_text[:100]}",
            "en": f"Voice recognition error: {error_text[:100]}",
            "hinglish": f"Voice recognition mein problem: {error_text[:100]}",
        }
        raise HTTPException(
            status_code=500,
            detail=error_messages.get(language, error_messages["en"]),
        )


@router.post("/transcribe-and-chat")
async def transcribe_and_chat(
    file: UploadFile = File(...),
    language: str = Form(default="auto"),
    session_id: str = Form(default=""),
    location: str = Form(default=""),
):
    """Transcribe audio and generate an AI reply through the same chat pipeline."""
    transcribe_result = await transcribe(file=file, language=language)

    transcribed_text = transcribe_result.get("transcribed_text", "").strip()
    detected_lang = transcribe_result.get("language", "hi")
    if not transcribed_text:
        raise HTTPException(status_code=422, detail="No speech detected in audio.")

    detected_domain = detect_domain(transcribed_text)

    weather = None
    if location.strip():
        try:
            weather = await get_weather(location)
        except Exception as weather_err:
            print(f"⚠️ Voice weather fetch failed (non-fatal): {weather_err}")

    resolved_session_id = session_id.strip() or "voice-session"
    chat_history = []
    try:
        chat_history = await get_session_history(resolved_session_id, limit=6)
    except Exception as history_err:
        print(f"⚠️ Voice history fetch failed (non-fatal): {history_err}")

    try:
        await save_message(
            resolved_session_id,
            "user",
            transcribed_text,
            detected_lang,
            detected_domain,
        )
    except Exception as save_err:
        print(f"⚠️ Voice user save failed (non-fatal): {save_err}")

    reply = await ask_kimi(
        message=transcribed_text,
        session_id=resolved_session_id,
        language=detected_lang,
        domain=detected_domain,
        weather=weather,
        chat_history=chat_history,
    )

    try:
        await save_message(
            resolved_session_id,
            "assistant",
            reply,
            detected_lang,
            detected_domain,
        )
    except Exception as save_err:
        print(f"⚠️ Voice assistant save failed (non-fatal): {save_err}")

    return {
        "transcribed_text": transcribed_text,
        "language": detected_lang,
        "domain": detected_domain,
        "reply": reply,
        "session_id": resolved_session_id,
    }


@router.post("/speak")
async def speak(text: str, language: str = "hi"):
    """
    Convert text to speech MP3.
    Supports Hindi, Gujarati, English, Hinglish.
    """
    print(f"\nSPEAK REQUEST: '{text[:50]}' [{language}]")

    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Text is empty. Nothing to speak.")

    if len(text) > 5000:
        text = text[:5000]
        print("Text truncated to 5000 chars for TTS")

    try:
        audio_bytes = generate_speech(text, language)

        return StreamingResponse(
            io.BytesIO(audio_bytes),
            media_type="audio/mpeg",
            headers={
                "Content-Disposition": "inline; filename=response.mp3",
                "Cache-Control": "no-cache",
            },
        )
    except Exception as e:
        print(f"TTS route error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Text-to-speech failed: {str(e)}")


@router.get("/test-stt")
async def test_stt():
    """Test if ffmpeg is installed and STT is ready"""
    try:
        ffmpeg_path = get_ffmpeg_command()
        ffmpeg_ok = True
        result = subprocess.run([ffmpeg_path, "-version"], capture_output=True, timeout=5)
        version_line = result.stdout.decode().split("\n")[0]
    except Exception:
        ffmpeg_path = None
        ffmpeg_ok = False
        version_line = "NOT FOUND"

    return {
        "ffmpeg_installed": ffmpeg_ok,
        "ffmpeg_path": ffmpeg_path,
        "ffmpeg_version": version_line,
        "speech_recognition": "google (free, no key needed)",
        "supported_languages": {
            "hi": "Hindi -> hi-IN",
            "gu": "Gujarati -> gu-IN",
            "en": "English -> en-IN",
            "hinglish": "Hinglish -> hi-IN (with fallback)",
        },
        "status": "✅ Ready" if ffmpeg_ok else "❌ ffmpeg missing — install it first",
    }
