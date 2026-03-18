"""
Language detection service.
Uses langdetect + a Hinglish heuristic based on common Hindi words in Latin script.
"""

from langdetect import detect, LangDetectException

# Common Hindi words that appear in Latin script (Hinglish indicator)
HINGLISH_MARKERS = {
    "mujhe", "kya", "hai", "nahi", "aur", "bhi", "hoga", "chahiye",
    "batao", "karo", "kaise", "kaisa", "mera", "tera", "humara",
    "tumhara", "abhi", "yeh", "woh", "kuch", "sab", "mat", "kar",
    "de", "le", "bol", "sun", "dekh", "ja", "aa", "raha", "rahi",
    "rahe", "tha", "thi", "the", "hain", "ho", "hoon", "manga",
    "achha", "theek", "sahi", "galat", "pehle", "baad",
}


def detect_language(text: str) -> str:
    """
    Detect the language of *text* and return a normalised code.

    Returns one of: ``"hi"``, ``"gu"``, ``"en"``, ``"hinglish"``.
    Falls back to ``"hi"`` when detection is uncertain.
    """
    if not text or not text.strip():
        return "hi"

    try:
        detected = detect(text)
    except LangDetectException:
        return "hi"

    # Map langdetect codes → our codes
    lang_map = {
        "hi": "hi",
        "gu": "gu",
        "en": "en",
        "mr": "hi",   # Marathi often misdetected, default Hindi
    }

    lang = lang_map.get(detected, "hi")

    # Hinglish check — Latin script text containing Hindi words
    if lang == "en" or detected in ("en", "id", "tl", "so"):
        words = set(text.lower().split())
        hindi_word_count = len(words & HINGLISH_MARKERS)
        if hindi_word_count >= 2:
            return "hinglish"

    return lang


def get_language_name(code: str) -> str:
    """Return the human-readable name for a language code."""
    names = {
        "hi": "Hindi",
        "gu": "Gujarati",
        "en": "English",
        "hinglish": "Hinglish",
    }
    return names.get(code, "Hindi")
