import type { LanguageCode, Message } from "../types";

const translationCache = new Map<string, string>();
const MAX_CHARS_PER_REQUEST = 500;
const CHUNK_DELAY_MS = 200;

function getLangPair(targetLang: LanguageCode): string | null {
  if (targetLang === "hi" || targetLang === "hinglish") {
    return "en|hi";
  }
  if (targetLang === "gu") {
    return "en|gu";
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function splitLongText(text: string): string[] {
  const normalized = text.trim();
  if (normalized.length <= MAX_CHARS_PER_REQUEST) {
    return [normalized];
  }

  const sentenceParts = normalized
    .split(/(?<=[.?!।])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (sentenceParts.length === 0) {
    return [normalized];
  }

  const chunks: string[] = [];
  let current = "";

  for (const part of sentenceParts) {
    if (!current) {
      current = part;
      continue;
    }

    const candidate = `${current} ${part}`.trim();
    if (candidate.length <= MAX_CHARS_PER_REQUEST) {
      current = candidate;
      continue;
    }

    chunks.push(current);
    current = part;
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

async function translateChunk(chunk: string, targetLang: LanguageCode): Promise<string> {
  const langPair = getLangPair(targetLang);
  if (!langPair) {
    return chunk;
  }

  const cacheKey = `${chunk}|${targetLang}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const url = new URL("https://api.mymemory.translated.net/get");
    url.searchParams.set("q", chunk);
    url.searchParams.set("langpair", langPair);

    const response = await fetch(url.toString());
    if (!response.ok) {
      return chunk;
    }

    const payload = (await response.json()) as {
      responseData?: {
        translatedText?: string;
      };
    };

    const translated = payload.responseData?.translatedText?.trim() || chunk;
    translationCache.set(cacheKey, translated);
    return translated;
  } catch {
    return chunk;
  }
}

export async function translateText(text: string, targetLang: LanguageCode): Promise<string> {
  if (!text || targetLang === "en" || targetLang === "auto") {
    return text;
  }

  const cacheKey = `${text}|${targetLang}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const chunks = splitLongText(text);

  if (chunks.length === 1) {
    const translated = await translateChunk(chunks[0], targetLang);
    const result = translated || text;
    translationCache.set(cacheKey, result);
    return result;
  }

  const translatedChunks: string[] = [];

  for (let index = 0; index < chunks.length; index += 1) {
    const translatedChunk = await translateChunk(chunks[index], targetLang);
    translatedChunks.push(translatedChunk || chunks[index]);
    if (index < chunks.length - 1) {
      await sleep(CHUNK_DELAY_MS);
    }
  }

  const merged = translatedChunks.join(" ").trim() || text;
  translationCache.set(cacheKey, merged);
  return merged;
}

export async function translateMessages(messages: Message[], targetLang: LanguageCode): Promise<Message[]> {
  const translated = await Promise.all(
    messages.map(async (message) => {
      const originalContent = message.originalContent ?? message.content;

      if (message.role !== "assistant") {
        return {
          ...message,
          originalContent,
          displayContent: originalContent,
        };
      }

      const displayContent = await translateText(originalContent, targetLang);
      return {
        ...message,
        originalContent,
        displayContent,
      };
    })
  );

  return translated;
}
