TEMPLATES = {
    "welcome": {
        "hi": "🙏 नमस्ते! Rural GenAI में आपका स्वागत है!\n\nमैं आपकी मदद कर सकता हूँ:\n🌾 खेती\n🏦 बैंकिंग\n🏛️ सरकार योजनाएँ\n☁️ मौसम\n\nसबसे पहले, कृपया अपना *district* बताइए (जैसे: Surat, Patna, Nagpur)",
        "gu": "🙏 નમસ્તે! Rural GenAI માં આપનું સ્વાગત છે!\n\nહું તમારી મદદ કરી શકું છું:\n🌾 ખેતી\n🏦 બેંકિંગ\n🏛️ સરકારી યોજનાઓ\n☁️ હવામાન\n\nપહેલા, કૃપા કરી તમારો *જિલ્લો* જણાવો (જેમ કે: Surat, Patna, Nagpur)",
        "en": "🙏 Hello! Welcome to Rural GenAI!\n\nI can help with:\n🌾 Agriculture\n🏦 Banking\n🏛️ Government schemes\n☁️ Weather\n\nFirst, please tell me your *district* (e.g.: Surat, Patna, Nagpur)",
    },

    "language_choice": {
        "hi": "✅ *{district}* सफलतापूर्वक पंजीकृत हुआ!\n\nकृपया भाषा चुनें:",
        "gu": "✅ *{district}* સફળતાપૂર્વક નોંધાઈ ગયો!\n\nકૃપા કરીને ભાષા પસંદ કરો:",
        "en": "✅ *{district}* registered successfully!\n\nPlease choose your language:",
    },

    "registration_complete": {
        "hi": "🌟 पंजीकरण पूरा!\n\nअब आप निम्न में से चुन सकते हैं:\n1️⃣ कृषि\n2️⃣ बैंकिंग\n3️⃣ सरकारी योजनाएँ\n4️⃣ मौसम",
        "gu": "🌟 નોંધણી પૂર્ણ!\n\nહવે તમે નીચેમાંથી પસંદગી કરી શકો છો:\n1️⃣ ખેતી\n2️⃣ બેંકિંગ\n3️⃣ સરકારી યોજનાઓ\n4️⃣ હવામાન",
        "en": "🌟 Registration complete!\n\nNow you can choose:\n1️⃣ Agriculture\n2️⃣ Banking\n3️⃣ Government schemes\n4️⃣ Weather",
    },

    "menu_text": {
        "hi": "🌟 आप {district} के लिए तैयार हैं!\nकृपया चुनें:\n• खेती\n• बैंक\n• सरकारी योजनाएँ\n• मौसम\n\nकिसी भी सवाल के लिए सीधे लिखें।",
        "gu": "🌟 તમે {district} માટે તૈયાર છો!\nકૃપા કરીને પસંદ કરો:\n• ખેતી\n• બેંક\n• સરકારી યોજનાઓ\n• હવામાન\n\nકોઈ પણ પ્રશ્ન માટે સીધા લખો.",
        "en": "🌟 You are ready for {district}!\nPlease choose:\n• Agriculture\n• Banking\n• Government schemes\n• Weather\n\nAsk any question directly.",
    },

    "help_text": {
        "hi": "💡 सहायता:\n- \"MENU\" लिखें फिर से मेनू देखें\n- \"CLEAR\" लिखें इतिहास मिटाने के लिए\n- \"LANGUAGE\" लिखें भाषा बदलने के लिए\n- आवाज़ संदेश भेजें, मैं ट्रांसक्राइब करूँगा",
        "gu": "💡 સહાય: \n- \"MENU\" લખો મેનૂ માટે\n- \"CLEAR\" લખો ઇતિહાસ સાફ કરવા માટે\n- \"LANGUAGE\" લખો ભાષા બદલવા માટે\n- વૉઇસ નોટ મોકલો, હું ટ્રાન્સક્રાઇબ કરીશ",
        "en": "💡 Help:\n- Type \"MENU\" to show menu again\n- Type \"CLEAR\" to clear history\n- Type \"LANGUAGE\" to switch language\n- Send a voice note and I will transcribe it",
    },

    "history_cleared": {
        "hi": "✅ चैट इतिहास साफ कर दिया गया है।",
        "gu": "✅ ચેટ ઇતિહાસ સાફ કરવામાં આવ્યો છે.",
        "en": "✅ Chat history has been cleared.",
    },

    "button_prompt": {
        "hi": "कृपया नीचे दिए गए विकल्पों में से चुनें:",
        "gu": "કૃપા કરી નીચેના વિકલ્પોમાંથી પસંદ કરો:",
        "en": "Please choose one of the options below:",
    },

    "error": {
        "hi": "क्षमा करें, कुछ गड़बड़ हुई। कृपया थोड़ी देर में फिर कोशिश करें।",
        "gu": "માફ કરશો, કંઈક ભૂલ થઈ ગઈ છે. કૃપા કરીને થોડા સમય માં ફરી પ્રયત્ન કરો.",
        "en": "Sorry, something went wrong. Please try again in a moment.",
    },

    "rate_limit": {
        "hi": "कृपया एक मिनट के लिए रुकें और फिर से लिखें।",
        "gu": "કૃપા કરીને એક મિનિટ માટે રાહ જુઓ અને ફરીથી લખો.",
        "en": "Please wait one minute and then send again.",
    },
}


def get_template(key: str, language: str = "hi", **kwargs) -> str:
    template = TEMPLATES.get(key, {})
    text = template.get(language) or template.get("hi") or ""
    if kwargs:
        try:
            return text.format(**kwargs)
        except Exception:
            return text
    return text
