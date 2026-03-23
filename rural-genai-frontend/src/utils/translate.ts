import type { LanguageCode } from "../types";

type TargetLanguage = Exclude<LanguageCode, "auto" | "en">;

const cache = new Map<string, string>();

const devnagriToLatinMap: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ii", "उ": "u", "ऊ": "uu", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "v",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
  "ं": "n", "ः": "h", "्": "",
  "।": "."
};

function toHinglish(text: string): string {
  return text
    .split("")
    .map((char) => devnagriToLatinMap[char] ?? char)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function getLangPair(targetLanguage: TargetLanguage): string {
  if (targetLanguage === "gu") {
    return "en|gu";
  }

  return "en|hi";
}

export async function translateText(text: string, targetLanguage: LanguageCode): Promise<string> {
  const content = text.trim();
  if (!content || targetLanguage === "auto" || targetLanguage === "en") {
    return text;
  }

  const cacheKey = `${targetLanguage}:${content}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const url = new URL("https://api.mymemory.translated.net/get");
    url.searchParams.set("q", content);
    url.searchParams.set("langpair", getLangPair(targetLanguage));

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`Translation failed with status ${response.status}`);
    }

    const payload = (await response.json()) as {
      responseData?: { translatedText?: string };
    };

    const translatedRaw = payload.responseData?.translatedText?.trim();
    if (!translatedRaw) {
      throw new Error("No translated text received");
    }

    const translated = targetLanguage === "hinglish" ? toHinglish(translatedRaw) : translatedRaw;
    cache.set(cacheKey, translated);
    return translated;
  } catch {
    return text;
  }
}
