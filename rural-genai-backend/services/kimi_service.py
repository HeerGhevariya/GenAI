"""
Kimi (Moonshot) LLM service.
Uses the OpenAI-compatible API at https://api.moonshot.cn/v1.
"""

import os
from typing import Optional

from openai import OpenAI
from dotenv import load_dotenv

from services.domain_service import get_domain_system_prompt

load_dotenv()

KIMI_API_KEY = os.getenv("KIMI_API_KEY", "")
KIMI_BASE_URL = "https://integrate.api.nvidia.com/v1"
KIMI_MODEL = "moonshotai/kimi-k2.5"

# Initialise client (lazy — will fail gracefully at call time if key is missing)
client = OpenAI(api_key=KIMI_API_KEY, base_url=KIMI_BASE_URL)

# Friendly fallback messages per language
_ERROR_MESSAGES = {
    "hi": "माफ़ कीजिए, अभी कुछ तकनीकी समस्या है। कृपया थोड़ी देर बाद कोशिश करें।",
    "gu": "માફ કરજો, હાલમાં કેટલીક ટેકનિકલ સમસ્યા છે. કૃપા કરીને થોડા સમય પછી પ્રયાસ કરો.",
    "en": "Sorry, there is a technical issue right now. Please try again shortly.",
    "hinglish": "Sorry, abhi kuch technical problem hai. Thodi der baad try karo.",
}


def ask_kimi(
    message: str,
    session_id: str,
    language: str,
    domain: str,
    weather: Optional[dict] = None,
    chat_history: Optional[list[dict]] = None,
) -> str:
    """
    Send a user message to the Kimi (Moonshot) LLM and return the reply.

    Parameters
    ----------
    message : str
        Current user message.
    session_id : str
        Session identifier (for logging; context comes from *chat_history*).
    language : str
        Detected language code (``hi``, ``gu``, ``en``, ``hinglish``).
    domain : str
        Detected domain (``agriculture``, ``banking``, ``government``, ``general``).
    weather : dict, optional
        Weather data dict to inject into the system prompt.
    chat_history : list[dict], optional
        Previous messages (each with ``role`` and ``content`` keys).

    Returns
    -------
    str
        The assistant's reply text.
    """
    if chat_history is None:
        chat_history = []

    try:
        system_prompt = get_domain_system_prompt(domain, language, weather)
        formatted_history = [
            {"role": msg["role"], "content": msg["content"]}
            for msg in chat_history
            if msg["role"] in ["user", "assistant"]
        ]

        messages = [{"role": "system", "content": system_prompt}]

        # Append last 6 history messages for context
        recent_history = formatted_history[-6:] if len(formatted_history) > 6 else formatted_history
        for msg in recent_history:
            messages.append(msg)

        # Current user message
        messages.append({"role": "user", "content": message})

        response = client.chat.completions.create(
            model=KIMI_MODEL,
            messages=messages,
            temperature=1.00,
            top_p=1.00,
            max_tokens=16384,
            extra_body={"chat_template_kwargs": {"thinking": True}},
        )

        reply = response.choices[0].message.content
        return reply.strip() if reply else _ERROR_MESSAGES.get(language, _ERROR_MESSAGES["en"])

    except Exception as exc:
        print(f"⚠️  Kimi API error: {exc}")
        return _ERROR_MESSAGES.get(language, _ERROR_MESSAGES["en"])
