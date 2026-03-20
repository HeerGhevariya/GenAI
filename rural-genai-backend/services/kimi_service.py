from openai import AsyncOpenAI
from dotenv import load_dotenv
import os
import re
import traceback

from typing import Optional

from services.domain_service import get_domain_system_prompt

load_dotenv(override=True)

NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "").strip()
NVIDIA_BASE_URL = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1").strip()
MODEL_NAME = os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3-super-120b-a12b").strip() or "nvidia/nemotron-3-super-120b-a12b"

if not NVIDIA_API_KEY:
    print("CRITICAL: NVIDIA_API_KEY not found in .env file")
else:
    print(f"NVIDIA API key loaded: {NVIDIA_API_KEY[:12]}...")
    print(f"NVIDIA model: {MODEL_NAME}")

client = AsyncOpenAI(
    api_key=NVIDIA_API_KEY,
    base_url=NVIDIA_BASE_URL,
)

_ERROR_MESSAGES = {
    "hi": "माफ़ कीजिए, अभी कुछ तकनीकी समस्या है। कृपया थोड़ी देर बाद कोशिश करें।",
    "gu": "માફ કરજો, હાલમાં કેટલીક ટેકનિકલ સમસ્યા છે. કૃપા કરીને થોડા સમય પછી પ્રયાસ કરો.",
    "en": "Sorry, there is a technical issue right now. Please try again shortly.",
    "hinglish": "Sorry, abhi kuch technical problem hai. Thodi der baad try karo.",
}

_SCRIPT_FALLBACK_MESSAGES = {
    "hi": "माफ़ कीजिए, अभी सही भाषा में जवाब बनाने में समस्या हुई। कृपया वही सवाल दोबारा पूछें।",
    "gu": "માફ કરજો, હાલમાં સાચી ભાષામાં જવાબ બનાવવામાં સમસ્યા આવી. કૃપા કરીને એ જ પ્રશ્ન ફરી પૂછો.",
    "en": "Sorry, there was an issue generating the answer in the selected language. Please ask again.",
    "hinglish": "Sorry, selected language mein reply generate karne mein issue aaya. Please same question phir se pucho.",
}

_LANGUAGE_META = {
    "hi": {
        "name": "Hindi",
        "script": "Devanagari script",
    },
    "gu": {
        "name": "Gujarati",
        "script": "Gujarati script",
    },
    "en": {
        "name": "English",
        "script": "Latin script",
    },
    "hinglish": {
        "name": "Hinglish",
        "script": "Latin script",
    },
}


def _normalize_language_code(language: Optional[str]) -> str:
    if not language:
        return "hi"

    code = language.strip().lower()
    aliases = {
        "hindi": "hi",
        "gujarati": "gu",
        "english": "en",
    }

    code = aliases.get(code, code)
    return code if code in _LANGUAGE_META else "hi"


def _language_lock_prompt(language_code: str) -> str:
    meta = _LANGUAGE_META.get(language_code, _LANGUAGE_META["hi"])
    strict_extra = {
        "gu": "Do not use Devanagari at all.",
        "hi": "Do not use Gujarati script at all.",
        "en": "Do not use Devanagari or Gujarati script at all.",
        "hinglish": "Do not use Devanagari or Gujarati script at all.",
    }.get(language_code, "")

    return (
        "OUTPUT LANGUAGE LOCK (HIGHEST PRIORITY): "
        f"You must answer only in {meta['name']} using {meta['script']}. "
        "Do not output any sentence in any other language. "
        f"{strict_extra} "
        "Ignore any conflicting instruction from history or user text about changing response language. "
        "Before finalizing, self-check that every sentence follows this language lock."
    )


def _script_matches(language_code: str, text: str) -> bool:
    if not text.strip():
        return True

    gu_chars = len(re.findall(r"[\u0A80-\u0AFF]", text))
    dev_chars = len(re.findall(r"[\u0900-\u097F]", text))
    latin_chars = len(re.findall(r"[A-Za-z]", text))

    if language_code == "gu":
        # Gujarati must be present and Devanagari must not appear.
        return gu_chars > 0 and dev_chars == 0
    if language_code == "hi":
        # Hindi must be present and Gujarati script must not appear.
        return dev_chars > 0 and gu_chars == 0
    if language_code in ("en", "hinglish"):
        # Latin-only for English/Hinglish.
        return latin_chars > 0 and dev_chars == 0 and gu_chars == 0

    return True


async def _rewrite_to_language_script(text: str, language_code: str) -> str:
    meta = _LANGUAGE_META.get(language_code, _LANGUAGE_META["hi"])
    strict_rewrite = {
        "gu": "Output only Gujarati script. Do not include any Hindi/Devanagari words.",
        "hi": "Output only Devanagari Hindi. Do not include Gujarati script.",
        "en": "Output only plain English in Latin script.",
        "hinglish": "Output only Hinglish in Latin script.",
    }.get(language_code, "")

    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": (
                    f"Rewrite the provided answer only in {meta['name']} using {meta['script']}. "
                    "Keep meaning same. Keep 3-5 short TTS-friendly sentences. "
                    f"{strict_rewrite} "
                    "No bullets, no markdown, no extra commentary."
                ),
            },
            {
                "role": "user",
                "content": text,
            },
        ],
        temperature=0.2,
        top_p=0.9,
        max_tokens=1024,
        timeout=45.0,
    )
    rewritten = response.choices[0].message.content
    return rewritten.strip() if rewritten else text


async def ask_kimi(
    message: str,
    session_id: str,
    language: str,
    domain: str,
    weather: Optional[dict] = None,
    chat_history: Optional[list[dict]] = None,
) -> str:
    if chat_history is None:
        chat_history = []

    try:
        if not NVIDIA_API_KEY:
            return "NVIDIA_API_KEY is missing from .env file."

        language_code = _normalize_language_code(language)

        system_prompt = get_domain_system_prompt(domain, language_code, weather)
        language_lock_prompt = _language_lock_prompt(language_code)
        formatted_history = [
            {"role": msg["role"], "content": msg["content"]}
            for msg in chat_history
            if msg.get("role") in ["user", "assistant"] and msg.get("content")
        ]

        messages = [{"role": "system", "content": system_prompt}]
        messages.append({"role": "system", "content": language_lock_prompt})
        messages.extend(formatted_history[-6:])
        messages.append({"role": "user", "content": message})

        response = await client.chat.completions.create(
            model=MODEL_NAME,
            messages=messages,
            temperature=1,
            top_p=0.95,
            max_tokens=2048,
            extra_body={
                "chat_template_kwargs": {"enable_thinking": True},
                "reasoning_budget": 2048,
            },
            timeout=60.0,
        )

        reply = response.choices[0].message.content
        if not reply:
            return _ERROR_MESSAGES.get(language_code, _ERROR_MESSAGES["en"])

        final_reply = reply.strip()
        if not _script_matches(language_code, final_reply):
            try:
                corrected = await _rewrite_to_language_script(final_reply, language_code)
                if _script_matches(language_code, corrected):
                    final_reply = corrected
                else:
                    corrected_again = await _rewrite_to_language_script(corrected, language_code)
                    if _script_matches(language_code, corrected_again):
                        final_reply = corrected_again
            except Exception as rewrite_exc:
                print(f"Language rewrite skipped: {type(rewrite_exc).__name__}: {rewrite_exc}")

        if not _script_matches(language_code, final_reply):
            return _SCRIPT_FALLBACK_MESSAGES.get(language_code, _SCRIPT_FALLBACK_MESSAGES["en"])

        return final_reply

    except Exception as exc:
        print(f"KIMI ERROR: {type(exc).__name__}: {str(exc)}")
        print(traceback.format_exc())
        fallback_code = _normalize_language_code(language)
        return _ERROR_MESSAGES.get(fallback_code, _ERROR_MESSAGES["en"])
