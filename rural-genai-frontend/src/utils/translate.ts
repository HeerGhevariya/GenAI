const translationCache = new Map<string, string>();
const MAX_TEXT_LENGTH = 400;
const CHUNK_DELAY_MS = 200;

function getLangPair(targetLang: string): string | null {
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
  if (normalized.length <= MAX_TEXT_LENGTH) {
    return [normalized];
  }

  const parts = normalized
    .split(/(?<=[.?!।])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [normalized];
  }

  const chunks: string[] = [];
  let current = "";

  for (const part of parts) {
    if (!current) {
      current = part;
      continue;
    }

    const candidate = `${current} ${part}`;
    if (candidate.length <= MAX_TEXT_LENGTH) {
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

async function translateChunk(chunk: string, targetLang: string): Promise<string> {
  const cacheKey = `${chunk}___${targetLang}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const langPair = getLangPair(targetLang);
  if (!langPair) {
    return chunk;
  }

  try {
    const encoded = encodeURIComponent(chunk);
    const response = await fetch(`https://api.mymemory.translated.net/get?q=${encoded}&langpair=${langPair}`);
    if (!response.ok) {
      return chunk;
    }

    const data = (await response.json()) as {
      responseData?: { translatedText?: string };
    };
    const translated = data.responseData?.translatedText?.trim() || chunk;
    translationCache.set(cacheKey, translated);
    return translated;
  } catch {
    return chunk;
  }
}

export async function translateText(text: string, targetLang: string): Promise<string> {
  if (!text || targetLang === "en" || targetLang === "auto") {
    return text;
  }

  const cacheKey = `${text}___${targetLang}`;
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
  for (let i = 0; i < chunks.length; i += 1) {
    const translated = await translateChunk(chunks[i], targetLang);
    translatedChunks.push(translated || chunks[i]);

    if (i < chunks.length - 1) {
      await sleep(CHUNK_DELAY_MS);
    }
  }

  const result = translatedChunks.join(" ").trim() || text;
  translationCache.set(cacheKey, result);
  return result;
}
