"""
Voice service — speech-to-text (STT) via SpeechRecognition and
text-to-speech (TTS) via gTTS.
"""

import io
import os
import tempfile
from typing import Optional

import speech_recognition as sr
from gtts import gTTS

# Language-code mappings for Google Speech Recognition
_STT_LANG_MAP = {
    "hi": "hi-IN",
    "gu": "gu-IN",
    "en": "en-IN",
    "hinglish": "hi-IN",
}

# Language-code mappings for gTTS
_TTS_LANG_MAP = {
    "hi": "hi",
    "gu": "gu",
    "en": "en",
    "hinglish": "hi",
}


def transcribe_audio(audio_bytes: bytes, language: str = "hi") -> Optional[str]:
    """
    Transcribe raw audio bytes to text using Google Speech Recognition.

    Parameters
    ----------
    audio_bytes : bytes
        Raw audio file bytes (WAV, FLAC, or other common formats).
    language : str
        Language code hint (``hi``, ``gu``, ``en``, ``hinglish``).

    Returns
    -------
    str or None
        Transcribed text, or ``None`` on failure.
    """
    recognizer = sr.Recognizer()
    stt_lang = _STT_LANG_MAP.get(language, "hi-IN")

    # Write bytes to a temp file so SpeechRecognition can read it
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        with sr.AudioFile(tmp_path) as source:
            audio_data = recognizer.record(source)

        text = recognizer.recognize_google(audio_data, language=stt_lang)
        return text

    except sr.UnknownValueError:
        print("⚠️  Speech recognition could not understand the audio.")
        return None
    except sr.RequestError as exc:
        print(f"⚠️  Speech recognition service error: {exc}")
        return None
    except Exception as exc:
        print(f"⚠️  Transcription error: {exc}")
        return None
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


def generate_speech(text: str, language: str = "hi") -> bytes:
    """
    Convert *text* to speech (MP3 bytes) using gTTS.

    Parameters
    ----------
    text : str
        The text to synthesise.
    language : str
        Language code (``hi``, ``gu``, ``en``, ``hinglish``).

    Returns
    -------
    bytes
        MP3 audio bytes.
    """
    tts_lang = _TTS_LANG_MAP.get(language, "hi")
    try:
        tts = gTTS(text=text, lang=tts_lang)
        buf = io.BytesIO()
        tts.write_to_fp(buf)
        buf.seek(0)
        return buf.read()
    except Exception as exc:
        print(f"⚠️  TTS generation error: {exc}")
        # Return empty bytes — caller should handle gracefully
        return b""
