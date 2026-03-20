import type { Language, Domain, DomainType, QuickPrompt } from "./types";

export const API_BASE_URL: string =
  process.env.REACT_APP_BACKEND_URL?.trim() || "http://localhost:8080";

export const LANGUAGES: Language[] = [
  { code: "auto", label: "Auto Detect", flag: "🔍" },
  { code: "hi", label: "हिंदी", flag: "🇮🇳" },
  { code: "gu", label: "ગુજરાતી", flag: "🏛️" },
  { code: "en", label: "English", flag: "🔤" },
  { code: "hinglish", label: "Hinglish", flag: "💬" },
];

export const DOMAINS: Record<DomainType, Domain> = {
  agriculture: { label: "Agriculture", icon: "🌾", color: "green" },
  banking: { label: "Banking", icon: "🏦", color: "blue" },
  government: { label: "Government", icon: "📋", color: "orange" },
  general: { label: "General", icon: "💬", color: "gray" },
};

export const QUICK_PROMPTS: QuickPrompt[] = [
  { text: "मेरी फसल में बीमारी है", label: "Crop disease", domain: "agriculture" },
  { text: "आज का मौसम कैसा है खेती के लिए?", label: "Weather advice", domain: "agriculture" },
  { text: "UPI से पैसे कैसे भेजें?", label: "UPI help", domain: "banking" },
  { text: "OTP किसी को देना चाहिए?", label: "OTP safety", domain: "banking" },
  { text: "PM Kisan yojana ke liye apply kaise karein?", label: "PM Kisan", domain: "government" },
  { text: "Ration card kaise banaye?", label: "Ration card", domain: "government" },
  { text: "ખેડૂત માટે સરકારી યોજના", label: "Govt scheme (Gujarati)", domain: "government" },
  { text: "Kisan loan kaise milega?", label: "Farmer loan", domain: "banking" },
];
