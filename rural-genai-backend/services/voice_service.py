import io
import os
import shutil
import subprocess
import tempfile
import traceback
from pathlib import Path

import speech_recognition as sr
from gtts import gTTS
from pydub import AudioSegment, silence

LANGUAGE_MAP_SR = {
    "hi": "hi-IN",
    "gu": "gu-IN",
    "en": "en-IN",
    "hinglish": "hi-IN",
    "auto": "hi-IN",
}

LANGUAGE_MAP_TTS = {
    "hi": "hi",
    "gu": "gu",
    "en": "en",
    "hinglish": "hi",
    "auto": "hi",
}


def get_ffmpeg_command() -> str:
    """Resolve ffmpeg executable from PATH, env var, or common winget locations."""
    ffmpeg_from_env = os.getenv("FFMPEG_PATH", "").strip()
    if ffmpeg_from_env and Path(ffmpeg_from_env).exists():
        return ffmpeg_from_env

    ffmpeg_on_path = shutil.which("ffmpeg")
    if ffmpeg_on_path:
        return ffmpeg_on_path

    local_app_data = os.getenv("LOCALAPPDATA", "")
    common_roots = [
        Path(local_app_data)
        / "Microsoft"
        / "WinGet"
        / "Packages"
        / "Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe",
        Path(local_app_data)
        / "Microsoft"
        / "WinGet"
        / "Packages"
        / "Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe",
    ]

    for root in common_roots:
        if not root.exists():
            continue
        for candidate in root.rglob("ffmpeg.exe"):
            return str(candidate)

    raise Exception(
        "ffmpeg not found. Install ffmpeg or set FFMPEG_PATH in .env to ffmpeg.exe"
    )


def configure_pydub_ffmpeg() -> None:
    """Set pydub converter path when ffmpeg isn't on global PATH."""
    try:
        ffmpeg_cmd = get_ffmpeg_command()
        AudioSegment.converter = ffmpeg_cmd
    except Exception:
        # Keep pydub defaults if resolver fails; caller handles fallback behavior.
        pass


def convert_audio_to_wav(audio_bytes: bytes, input_ext: str = "webm") -> str:
    """
    Convert any audio format to WAV using ffmpeg.
    Returns path to the converted WAV file.
    """
    tmp_input = tempfile.NamedTemporaryFile(suffix=f".{input_ext}", delete=False)
    tmp_input.write(audio_bytes)
    tmp_input.close()

    wav_path = tmp_input.name.replace(f".{input_ext}", ".wav")

    try:
        ffmpeg_cmd = get_ffmpeg_command()
        result = subprocess.run(
            [
                ffmpeg_cmd,
                "-y",
                "-i",
                tmp_input.name,
                "-ar",
                "16000",
                "-ac",
                "1",
                "-f",
                "wav",
                wav_path,
            ],
            capture_output=True,
            timeout=30,
        )
        if result.returncode != 0:
            stderr = result.stderr.decode("utf-8", errors="ignore")
            print(f"ffmpeg error: {stderr}")
            raise Exception(f"Audio conversion failed: {stderr[:200]}")

        print(f"Audio converted to WAV: {wav_path}")
        return wav_path

    finally:
        if os.path.exists(tmp_input.name):
            os.remove(tmp_input.name)


def prepare_wav_for_stt(wav_path: str) -> str:
    """
    Trim long silence from start/end to improve recognition quality.
    Returns path to WAV used for STT (can be original path on fallback).
    """
    try:
        configure_pydub_ffmpeg()
        audio = AudioSegment.from_wav(wav_path)
        if len(audio) < 300:
            return wav_path

        # Dynamic threshold for noisy mobile recordings.
        silence_threshold = audio.dBFS - 18
        non_silent_ranges = silence.detect_nonsilent(
            audio,
            min_silence_len=200,
            silence_thresh=silence_threshold,
        )

        if not non_silent_ranges:
            print("   No non-silent region found; using original WAV")
            return wav_path

        start = max(0, non_silent_ranges[0][0] - 180)
        end = min(len(audio), non_silent_ranges[-1][1] + 180)
        clipped = audio[start:end]

        # If trimming results in too short audio, keep original.
        if len(clipped) < 250:
            return wav_path

        prepared_path = wav_path.replace(".wav", ".prepared.wav")
        clipped.export(prepared_path, format="wav")
        print(
            f"   Prepared WAV for STT: {prepared_path} "
            f"({len(clipped)} ms from {len(audio)} ms)"
        )
        return prepared_path
    except Exception as prep_err:
        print(f"   WAV preparation skipped: {prep_err}")
        return wav_path


def transcribe_audio(audio_bytes: bytes, language: str = "hi", input_ext: str = "webm") -> str:
    """
    Transcribe audio bytes to text.
    Supports Hindi (hi-IN), Gujarati (gu-IN), English (en-IN), Hinglish (hi-IN).
    Uses Google Speech Recognition (free, no API key needed).
    """
    print("\nTRANSCRIPTION STARTED")
    print(f"   Audio size: {len(audio_bytes) / 1024:.1f} KB")
    print(f"   Language: {language}")

    if not audio_bytes or len(audio_bytes) < 1000:
        raise Exception("Audio too short or empty. Please speak clearly and try again.")

    sr_language = LANGUAGE_MAP_SR.get(language, "hi-IN")
    print(f"   SR Language code: {sr_language}")

    wav_path = None
    prepared_wav_path = None
    try:
        wav_path = convert_audio_to_wav(audio_bytes, input_ext=input_ext)
        prepared_wav_path = prepare_wav_for_stt(wav_path)

        recognizer = sr.Recognizer()
        recognizer.energy_threshold = 300
        recognizer.dynamic_energy_threshold = True
        recognizer.pause_threshold = 0.8

        with sr.AudioFile(prepared_wav_path) as source:
            audio = recognizer.record(source)

        print(f"   Sending to Google Speech Recognition ({sr_language})...")

        try:
            text = recognizer.recognize_google(audio, language=sr_language, show_all=False)
            print(f"   Transcribed: {text}")
            return text

        except sr.UnknownValueError:
            print("   Primary language failed, trying fallback...")

            fallback_languages = {
                "hi-IN": ["en-IN", "gu-IN"],
                "gu-IN": ["hi-IN", "en-IN"],
                "en-IN": ["hi-IN", "en-US"],
            }

            for fallback_lang in fallback_languages.get(sr_language, ["en-IN"]):
                try:
                    print(f"   Trying fallback: {fallback_lang}")
                    text = recognizer.recognize_google(
                        audio,
                        language=fallback_lang,
                        show_all=False,
                    )
                    print(f"   Fallback transcribed ({fallback_lang}): {text}")
                    return text
                except sr.UnknownValueError:
                    continue
                except Exception as e:
                    print(f"   Fallback {fallback_lang} error: {e}")
                    continue

            raise Exception(
                "Could not understand audio. Please speak clearly and try again. "
                "Make sure your microphone is working properly."
            )

        except sr.RequestError as e:
            print(f"   Google STT service error: {e}")
            raise Exception(
                "Speech recognition service unavailable. "
                f"Please check your internet connection. Error: {str(e)}"
            )

    except Exception as e:
        if (
            "Audio too short" in str(e)
            or "Could not understand" in str(e)
            or "unavailable" in str(e)
        ):
            raise
        print(f"   Transcription error: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        raise Exception(f"Transcription failed: {str(e)}")

    finally:
        if wav_path and os.path.exists(wav_path):
            os.remove(wav_path)
            print("   Cleaned up temp file")
        if (
            prepared_wav_path
            and prepared_wav_path != wav_path
            and os.path.exists(prepared_wav_path)
        ):
            os.remove(prepared_wav_path)
            print("   Cleaned up prepared temp file")


def generate_speech(text: str, language: str) -> bytes:
    """
    Generate MP3 audio from text using gTTS.
    Supports Hindi, Gujarati, English, Hinglish.
    """
    print("\nTTS STARTED")
    print(f"   Text: {text[:60]}...")
    print(f"   Language: {language}")

    tts_lang = LANGUAGE_MAP_TTS.get(language, "hi")
    print(f"   gTTS language code: {tts_lang}")

    try:
        tts = gTTS(text=text, lang=tts_lang, slow=False)
        audio_buffer = io.BytesIO()
        tts.write_to_fp(audio_buffer)
        audio_buffer.seek(0)
        audio_bytes = audio_buffer.read()
        print(f"   TTS generated: {len(audio_bytes) / 1024:.1f} KB")
        return audio_bytes

    except Exception as e:
        print(f"   TTS failed for lang '{tts_lang}': {e}")
        try:
            print("   Trying English fallback...")
            tts = gTTS(text=text, lang="en", slow=False)
            audio_buffer = io.BytesIO()
            tts.write_to_fp(audio_buffer)
            audio_buffer.seek(0)
            return audio_buffer.read()
        except Exception as e2:
            print(f"   English fallback also failed: {e2}")
            raise Exception(f"Text-to-speech failed: {str(e)}")
