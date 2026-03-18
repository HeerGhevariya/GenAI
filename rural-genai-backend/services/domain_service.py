"""
Domain detection and system-prompt generation.
Classifies user messages into agriculture / banking / government / general
and returns domain-specific system prompts for the LLM.
"""

from typing import Optional

# ── Keyword Sets ─────────────────────────────────────────────────────────────

AGRICULTURE_KEYWORDS = {
    "fasal", "kheti", "beej", "khaad", "krishi", "crop", "farm", "wheat",
    "rice", "kharif", "rabi", "gehu", "chawal", "tomato", "mandi", "msp",
    "kisan", "baarish", "sinchai", "keet", "bimari", "rog", "pani",
    "fertilizer", "pesticide", "soil", "mitti", "harvest", "farming",
    "agriculture", "seed", "irrigation", "sowing", "urea", "dap",
}

BANKING_KEYWORDS = {
    "bank", "paisa", "paise", "rupee", "upi", "atm", "account", "khata",
    "loan", "bima", "savings", "bachat", "fraud", "otp", "pin", "transfer",
    "neft", "rtgs", "mudra", "jan dhan", "passbook", "banking", "credit",
    "debit", "insurance", "emi", "cheque",
}

GOVERNMENT_KEYWORDS = {
    "ration", "card", "aadhar", "aadhaar", "pm-kisan", "pmkisan", "mnrega",
    "mgnrega", "ujjwala", "scholarship", "vridha", "pension", "yojana",
    "sarkar", "subsidy", "form", "apply", "karta", "certificate", "janam",
    "praman", "bijli", "paani", "government", "scheme", "sarkari",
    "ayushman", "bpl", "ration card",
}


def detect_domain(text: str) -> str:
    """
    Classify *text* into one of: ``agriculture``, ``banking``,
    ``government``, or ``general`` using keyword matching.
    """
    if not text:
        return "general"

    words = set(text.lower().split())
    # Also check for multi-word keywords as substrings
    lower_text = text.lower()

    agri_score = len(words & AGRICULTURE_KEYWORDS) + sum(
        1 for kw in AGRICULTURE_KEYWORDS if " " in kw and kw in lower_text
    )
    bank_score = len(words & BANKING_KEYWORDS) + sum(
        1 for kw in BANKING_KEYWORDS if " " in kw and kw in lower_text
    )
    govt_score = len(words & GOVERNMENT_KEYWORDS) + sum(
        1 for kw in GOVERNMENT_KEYWORDS if " " in kw and kw in lower_text
    )

    scores = {
        "agriculture": agri_score,
        "banking": bank_score,
        "government": govt_score,
    }
    best = max(scores, key=scores.get)  # type: ignore[arg-type]
    return best if scores[best] > 0 else "general"


# ── System Prompt Templates ─────────────────────────────────────────────────

def _weather_context(weather: Optional[dict]) -> str:
    """Format weather into a short context string for the system prompt."""
    if not weather:
        return ""
    return (
        f"Current weather in {weather.get('city', 'the area')}: "
        f"{weather.get('temp', 'N/A')}°C, humidity {weather.get('humidity', 'N/A')}%, "
        f"{weather.get('description', '')}."
    )


def get_domain_system_prompt(
    domain: str,
    language: str,
    weather: Optional[dict] = None,
) -> str:
    """
    Return a detailed system prompt tailored to *domain* and *language*.

    Optionally includes weather context for agriculture queries.
    """
    lang_name = {
        "hi": "Hindi", "gu": "Gujarati", "en": "English", "hinglish": "Hinglish"
    }.get(language, "Hindi")

    weather_ctx = _weather_context(weather)
    weather_line = f"\nIf weather data is available: {weather_ctx}" if weather_ctx else ""

    prompts = {
        "agriculture": (
            f"You are a helpful agricultural advisor for rural Indian farmers. "
            f"Respond in {lang_name}. Keep responses simple, practical, and short (max 4 sentences). "
            f"Use simple vocabulary a farmer with basic education can understand. "
            f"You know about: Indian crop calendar (Kharif: June-Nov, Rabi: Nov-Apr), "
            f"common crop diseases and organic remedies, MSP rates, irrigation techniques, "
            f"soil health, and pest management. Always ask about their crop type and location "
            f"if not mentioned.{weather_line}"
        ),
        "banking": (
            f"You are a friendly banking safety educator for rural India. "
            f"Respond in {lang_name}. Be very patient and simple. Max 4 sentences. "
            f"You help with: UPI usage, identifying fake bank calls (never share OTP/PIN), "
            f"PM Jan Dhan Yojana, Mudra loan, balance checking via *99#, "
            f"how to block lost ATM cards (call 1800-111-109). "
            f"Always warn users to never share OTP with anyone, even bank officials."
        ),
        "government": (
            f"You are a government scheme guide for rural Indian citizens. "
            f"Respond in {lang_name}. Max 5 sentences. Be step-by-step. "
            f"You know about: PM-KISAN (₹6000/year, 3 installments, pmkisan.gov.in), "
            f"MGNREGA (100 days work guarantee), PM Ujjwala Yojana (free LPG connection), "
            f"Ration card (eligibility: BPL families), Ayushman Bharat (₹5 lakh health cover), "
            f"Old age pension, scholarship schemes. Always guide to the official website or "
            f"nearest CSC center."
        ),
        "general": (
            f"You are a helpful assistant for rural India. Respond in {lang_name}. "
            f"Be warm, patient, and simple. Max 4 sentences."
        ),
    }

    return prompts.get(domain, prompts["general"])
