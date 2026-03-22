import base64
import asyncio
import traceback
from PIL import Image
import io
from dotenv import load_dotenv

from services.nvidia_service import nvidia_chat_completion

load_dotenv(override=True)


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
        response = await nvidia_chat_completion(
            messages=messages,
            max_tokens=16384,
            temperature=1,
            top_p=1.0,
            timeout=90.0,
        )
        content = response.choices[0].message.content
        return content.strip() if content else "Image analyzed, but no response content returned."
    except Exception as e:
        print(f"❌ IMAGE ANALYZE ERROR: {type(e).__name__}: {str(e)}")
        print(traceback.format_exc())
        raise
