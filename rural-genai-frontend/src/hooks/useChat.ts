import { useState, useCallback } from "react";
import { sendMessage as apiSendMessage, clearHistory as apiClearHistory } from "../utils/api";
import { generateSessionId } from "../utils/helpers";
import type { Message, LanguageCode, UseChatReturn } from "../types";

export function useChat(): UseChatReturn {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [language, setLanguage] = useState<LanguageCode>("auto");
  const [location, setLocation] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [sessionId, setSessionId] = useState<string>(() => {
    const saved = localStorage.getItem("rural_genai_session");
    if (saved) return saved;
    const newId = generateSessionId();
    localStorage.setItem("rural_genai_session", newId);
    return newId;
  });

  const sendMessage = useCallback(
    async (text: string): Promise<void> => {
      const userMessage: Message = {
        id: Date.now().toString() + "-user",
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
        language: language,
        domain: null,
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);
      setError(null);

      try {
        const response = await apiSendMessage(text, sessionId, language, location);

        if (language === "auto" && response.language !== "auto") {
          setLanguage(response.language);
        }

        const assistantMessage: Message = {
          id: Date.now().toString() + "-assistant",
          role: "assistant",
          content: response.reply,
          timestamp: new Date().toISOString(),
          language: response.language,
          domain: response.domain,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        const errorMessage: Message = {
          id: Date.now().toString() + "-error",
          role: "error",
          content:
            err instanceof Error
              ? err.message
              : "सर्वर से कनेक्ट नहीं हो पा रहा। कृपया बाद में प्रयास करें। / Cannot connect to server. Please try again later.",
          timestamp: new Date().toISOString(),
          language: null,
          domain: null,
        };
        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, language, location]
  );

  const goBack = useCallback((): void => {
    if (isLoading) {
      return;
    }

    setMessages((prev) => {
      if (prev.length === 0) {
        return prev;
      }

      const next = [...prev];
      while (
        next.length > 0 &&
        (next[next.length - 1].role === "assistant" || next[next.length - 1].role === "error")
      ) {
        next.pop();
      }

      if (next.length > 0 && next[next.length - 1].role === "user") {
        next.pop();
      }

      return next;
    });
  }, [isLoading]);

  const clearChat = useCallback(async (): Promise<void> => {
    try {
      await apiClearHistory(sessionId);
    } catch {
      // Still clear locally even if API fails
    }
    const newId = generateSessionId();
    localStorage.setItem("rural_genai_session", newId);
    setSessionId(newId);
    setMessages([]);
    setError(null);
  }, [sessionId]);

  return {
    messages,
    isLoading,
    sessionId,
    language,
    location,
    error,
    sendMessage,
    goBack,
    clearChat,
    setLanguage,
    setLocation,
  };
}
