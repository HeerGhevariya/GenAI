"""
Voice routes — speech-to-text transcription and text-to-speech synthesis.
"""

from fastapi import APIRouter, File, UploadFile, HTTPException
from fastapi.responses import StreamingResponse
import io

from models.schemas import VoiceResponse, TTSRequest
from services.voice_service import transcribe_audio, generate_speech
from services.language_service import detect_language

router = APIRouter()


@router.post("/transcribe", response_model=VoiceResponse)
async def transcribe(file: UploadFile = File(...)):
    """
    Accept an audio file upload, transcribe it to text, and detect the language.

    Supported formats: WAV, FLAC, AIFF (anything SpeechRecognition supports).
    Returns the transcribed text and detected language code.
    """
    try:
        audio_bytes = await file.read()
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="Empty audio file received.")

        # First transcription attempt with Hindi as default
        text = transcribe_audio(audio_bytes, language="hi")

        if not text:
            raise HTTPException(
                status_code=422,
                detail="Could not transcribe the audio. Please try again with clearer audio.",
            )

        # Detect language of transcribed text
        language = detect_language(text)

        return VoiceResponse(transcribed_text=text, language=language)

    except HTTPException:
        raise
    except Exception as exc:
        print(f"⚠️  Transcription endpoint error: {exc}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}")


@router.post("/speak")
async def speak(request: TTSRequest):
    """
    Convert text to speech audio (MP3).

    Accepts a TTSRequest with text and language code.
    Returns an MP3 audio stream.
    """
    try:
        audio_bytes = generate_speech(request.text, request.language)

        if not audio_bytes:
            raise HTTPException(
                status_code=500,
                detail="Text-to-speech generation failed. Please try again.",
            )

        return StreamingResponse(
            io.BytesIO(audio_bytes),
            media_type="audio/mpeg",
            headers={"Content-Disposition": "inline; filename=speech.mp3"},
        )

    except HTTPException:
        raise
    except Exception as exc:
        print(f"⚠️  TTS endpoint error: {exc}")
        raise HTTPException(status_code=500, detail=f"TTS failed: {exc}")
