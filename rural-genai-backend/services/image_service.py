import base64
import os
import asyncio
import traceback
import httpx
from PIL import Image
import io
from dotenv import load_dotenv

load_dotenv(override=True)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
MODEL_NAME = "gemini-2.0-flash-exp"

if not GEMINI_API_KEY:
    print("❌ CRITICAL: GEMINI_API_KEY not found in .env file!")
else:
    print(f"✅ Gemini API Key loaded: {GEMINI_API_KEY[:15]}...")


async def call_openrouter(messages: list, max_tokens: int = 500) -> str:
    """
    Calls OpenRouter API directly using httpx.
    This bypasses any OpenAI client authentication issues.
    """
    headers = {
        "Authorization": f"Bearer {GEMINI_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Rural GenAI Assistant"
    }

    payload = {
        "model": MODEL_NAME,
        "messages": messages,
        "max_tokens": max_tokens
    }

    print(f"🚀 Calling OpenRouter with model: {MODEL_NAME}")
    print(f"🔑 Using key: {GEMINI_API_KEY[:15]}...")

    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            response = await client.post(
                f"{GEMINI_BASE_URL}chat/completions",
                headers=headers,
                json=payload
            )

            print(f"📡 OpenRouter response status: {response.status_code}")

            if response.status_code == 401:
                raise Exception(
                    f"Invalid API key. Please check GEMINI_API_KEY in your .env file. "
                    f"Key used: {GEMINI_API_KEY[:15]}..."
                )

            if response.status_code == 429:
                raise Exception("Rate limit exceeded. Please wait a moment and try again.")

            if response.status_code != 200:
                error_body = response.text
                raise Exception(f"OpenRouter error {response.status_code}: {error_body}")

            data = response.json()
            return data["choices"][0]["message"]["content"]
    except Exception as e:
        print(f"❌ IMAGE SERVICE ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        raise


def encode_image_to_base64(image_bytes: bytes, content_type: str) -> str:
    """Convert image bytes to a base64 string."""
    return base64.b64encode(image_bytes).decode("utf-8")


def compress_image(
    image_bytes: bytes,
    content_type: str,
    max_size_kb: int = 500,
) -> tuple[bytes, str]:
    """
    Compress image if it exceeds max_size_kb.

    Returns:
        tuple[bytes, str]: (compressed bytes, mime type)

    Always converts to JPEG for consistency.
    """
    if len(image_bytes) <= max_size_kb * 1024:
        return image_bytes, content_type

    img = Image.open(io.BytesIO(image_bytes))

    if img.mode in ("RGBA", "P"):
        img = img.convert("RGB")

    output = io.BytesIO()
    quality = 85

    while quality > 10:
        output.seek(0)
        output.truncate()
        img.save(output, format="JPEG", quality=quality)
        if output.tell() <= max_size_kb * 1024:
            break
        quality -= 10

    return output.getvalue(), "image/jpeg"


async def analyze_image(
    image_bytes: bytes,
    content_type: str,
    language: str = "hi",
    domain: str = "agriculture",
    user_question: str = "",
) -> str:
    """
    Send an image to the configured vision model and return analysis text.
    """
    compressed_bytes, mime_type = await asyncio.to_thread(
        compress_image,
        image_bytes,
        content_type,
        500,
    )
    base64_image = encode_image_to_base64(compressed_bytes, mime_type)

    print(f"🖼️ Image compressed to {len(compressed_bytes) / 1024:.1f} KB, encoded to base64")

    domain_context = {
        "agriculture": """You are an expert agricultural advisor for rural Indian farmers.
            When analyzing crop/plant images:
            - Identify the crop type if visible
            - Identify any diseases, pests, or deficiencies visible
            - Suggest organic and chemical remedies
            - Mention preventive measures
            - Give advice suitable for small-scale farmers""",
        "banking": """You are a banking and financial document expert for rural India.
            When analyzing document images:
            - Identify the document type
            - Extract key information visible
            - Explain what the document means in simple terms
            - Guide on next steps if applicable""",
        "government": """You are a government scheme expert for rural India.
            When analyzing document/form images:
            - Identify the form or document type
            - Explain what it is and its purpose
            - Guide on how to fill it or what to do next
            - Mention relevant government schemes""",
        "general": """You are a helpful assistant for rural India.
            Analyze this image and provide helpful, practical information.""",
    }

    language_instruction = {
        "hi": "Respond ONLY in Hindi (हिंदी में जवाब दें). Use simple Hindi words.",
        "gu": "Respond ONLY in Gujarati (ગુજરાતીમાં જવાબ આપો). Use simple Gujarati.",
        "en": "Respond in simple English. Avoid technical jargon.",
        "hinglish": "Respond in Hinglish (mix of Hindi and English Roman script). Keep it simple.",
    }

    system_prompt = f"""
    {domain_context.get(domain, domain_context['general'])}

    {language_instruction.get(language, language_instruction['hi'])}

    Keep your response concise (max 5-6 sentences).
    Be practical and actionable.
    """

    question_text = (
        user_question
        if user_question.strip()
        else "इस तस्वीर को देखकर बताइए क्या समस्या है और क्या करना चाहिए?"
    )

    messages = [
        {
            "role": "system",
            "content": system_prompt,
        },
        {
            "role": "user",
            "content": [
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{mime_type};base64,{base64_image}",
                    },
                },
                {
                    "type": "text",
                    "text": question_text,
                },
            ],
        },
    ]

    try:
        result = await call_openrouter(messages, max_tokens=500)
        return result
    except Exception as e:
        print(f"❌ IMAGE ANALYZE ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        raise
