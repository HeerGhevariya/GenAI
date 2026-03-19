import os
import tempfile
import httpx
from pydub import AudioSegment

WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN")
PHONE_NUMBER_ID = os.getenv("PHONE_NUMBER_ID")

MEDIA_INFO_URL = "https://graph.facebook.com/v18.0/{audio_id}"


async def download_whatsapp_audio(audio_id: str) -> str:
    headers = {"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
    async with httpx.AsyncClient(timeout=30.0) as client:
        r = await client.get(MEDIA_INFO_URL.format(audio_id=audio_id), headers=headers)
        r.raise_for_status()
        data = r.json()

    url = data.get("url")
    if not url:
        raise RuntimeError("No media URL returned from WhatsApp")

    async with httpx.AsyncClient(timeout=60.0) as client:
        r = await client.get(url, headers=headers)
        r.raise_for_status()
        ogg_bytes = r.content

    ogg_path = os.path.join(tempfile.gettempdir(), f"whatsapp_{audio_id}.ogg")
    with open(ogg_path, "wb") as f:
        f.write(ogg_bytes)

    return ogg_path


def convert_ogg_to_wav(ogg_path: str) -> str:
    wav_path = ogg_path.replace(".ogg", ".wav")
    audio = AudioSegment.from_file(ogg_path, format="ogg")
    audio.export(wav_path, format="wav")
    return wav_path


async def transcribe_whatsapp_audio(audio_id: str) -> str:
    ogg_path = await download_whatsapp_audio(audio_id)
    wav_path = convert_ogg_to_wav(ogg_path)

    # send to existing voice/transcribe endpoint
    url = "http://localhost:8080/voice/transcribe"
    files = {"file": (os.path.basename(wav_path), open(wav_path, "rb"), "audio/wav")}

    async with httpx.AsyncClient(timeout=60.0) as client:
        r = await client.post(url, files=files)
        r.raise_for_status()
        data = r.json()

    # cleanup
    try:
        os.remove(ogg_path)
        os.remove(wav_path)
    except OSError:
        pass

    return data.get("transcribed_text", "")
