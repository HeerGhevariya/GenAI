import { useState, useCallback, useEffect, useRef } from "react";
import { sendMessage as apiSendMessage, clearHistory as apiClearHistory } from "../utils/api";
import i18next from "i18next";
import { generateSessionId } from "../utils/helpers";
import { translateText } from "../utils/translate";
import { LANGUAGE_STORAGE_KEY } from "../i18n";
import type { DomainType, Message, LanguageCode, UseChatReturn } from "../types";

const assistantOriginalContent = new Map<string, string>();

export function getOriginalAssistantContent(messageId: string, fallback: string): string {
  return assistantOriginalContent.get(messageId) ?? fallback;
}

function isTranslatableLanguage(code: LanguageCode): code is Exclude<LanguageCode, "en" | "auto"> {
  return code !== "en" && code !== "auto";
}

export function useChat(): UseChatReturn {
  const [messages, setMessagesState] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY) as LanguageCode | null;
    if (savedLanguage && ["en", "hi", "gu", "hinglish"].includes(savedLanguage)) {
      return savedLanguage;
    }
    return "en";
  });
  const [location, setLocation] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const translationQueueRef = useRef<Set<string>>(new Set());

  const [sessionId, setSessionIdState] = useState<string>(() => {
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

      setMessagesState((prev) => [...prev, userMessage]);
      setIsLoading(true);
      setError(null);

      try {
        const response = await apiSendMessage(text, sessionId, language, location);

        if (language === "auto" && response.language !== "auto") {
          setLanguage(response.language);
        }

        const assistantMessageId = Date.now().toString() + "-assistant";
        const assistantMessage = {
          id: assistantMessageId,
          role: "assistant",
          content: response.reply,
          timestamp: new Date().toISOString(),
          language: response.language,
          domain: response.domain,
        } as Message & { translated?: boolean };

        assistantOriginalContent.set(assistantMessageId, response.reply);

        setMessagesState((prev) => [...prev, assistantMessage]);

        if (isTranslatableLanguage(language)) {
          void translateText(response.reply, language).then((translatedReply) => {
            if (translatedReply === response.reply) {
              return;
            }

            setMessagesState((prev) =>
              prev.map((message) => {
                if (message.id !== assistantMessageId || message.role !== "assistant") {
                  return message;
                }
                const next = {
                  ...message,
                  content: translatedReply,
                  language
                } as Message & { translated?: boolean };
                next.translated = true;
                return next;
              })
            );
          });
        }
      } catch (err) {
        const errorMessage: Message = {
          id: Date.now().toString() + "-error",
          role: "error",
          content:
            err instanceof Error
              ? err.message
              : i18next.t("error.serverTimedOut"),
          timestamp: new Date().toISOString(),
          language: null,
          domain: null,
        };
        setMessagesState((prev) => [...prev, errorMessage]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, language, location]
  );

  const sendImageAnalysis = useCallback(
    (
      reply: string,
      replyLanguage: LanguageCode,
      replyDomain: DomainType,
      imagePreviewUrl: string
    ): void => {
      const now = Date.now();

      const userMessage: Message = {
        id: `msg_${now}_user`,
        role: "user",
        content: `📷 ${i18next.t("image.modalTitle")}`,
        timestamp: new Date().toISOString(),
        language: replyLanguage,
        domain: replyDomain,
        imagePreviewUrl,
        isImageMessage: true,
      };

      const assistantMessageId = `msg_${now}_assistant`;
      const assistantMessage = {
        id: assistantMessageId,
        role: "assistant",
        content: reply,
        timestamp: new Date().toISOString(),
        language: replyLanguage,
        domain: replyDomain,
        isImageMessage: false,
      } as Message & { translated?: boolean };

      assistantOriginalContent.set(assistantMessageId, reply);

      setMessagesState((prev) => [...prev, userMessage, assistantMessage]);

      if (isTranslatableLanguage(language)) {
        void translateText(reply, language).then((translatedReply) => {
          if (translatedReply === reply) {
            return;
          }

          setMessagesState((prev) =>
            prev.map((message) => {
              if (message.id !== assistantMessageId || message.role !== "assistant") {
                return message;
              }
              const next = {
                ...message,
                content: translatedReply,
                language
              } as Message & { translated?: boolean };
              next.translated = true;
              return next;
            })
          );
        });
      }
    },
    [language]
  );

  const addErrorMessage = useCallback((message: string): void => {
    const errorMessage: Message = {
      id: `err_${Date.now()}`,
      role: "error",
      content: message,
      timestamp: new Date().toISOString(),
      language: null,
      domain: null,
    };
    setMessagesState((prev) => [...prev, errorMessage]);
  }, []);

  const goBack = useCallback((): void => {
    if (isLoading) {
      return;
    }

    setMessagesState((prev) => {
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
    setSessionIdState(newId);
    setMessagesState([]);
    setError(null);
    assistantOriginalContent.clear();
  }, [sessionId]);

  const setLanguage = useCallback((code: LanguageCode): void => {
    if (code === "auto") {
      return;
    }
    localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    void i18next.changeLanguage(code);
    setLanguageState(code);
  }, []);

  const setSessionId = useCallback((nextSessionId: string): void => {
    localStorage.setItem("rural_genai_session", nextSessionId);
    setSessionIdState(nextSessionId);
  }, []);

  const setMessages = useCallback((nextMessages: Message[]): void => {
    assistantOriginalContent.clear();
    nextMessages.forEach((message) => {
      if (message.role === "assistant") {
        assistantOriginalContent.set(message.id, message.content);
      }
    });
    setMessagesState(nextMessages);
  }, []);

  useEffect(() => {
    if (!isTranslatableLanguage(language)) {
      setMessagesState((prev) =>
        prev.map((message) => {
          if (message.role !== "assistant") {
            return message;
          }
          const original = assistantOriginalContent.get(message.id);
          if (!original) {
            return message;
          }
          const alreadyEnglish = message.content === original && message.language === "en";
          const alreadyNotTranslated =
            (message as Message & { translated?: boolean }).translated === false ||
            (message as Message & { translated?: boolean }).translated === undefined;
          if (alreadyEnglish && alreadyNotTranslated) {
            return message;
          }
          const next = { ...message, content: original, language: "en" } as Message & {
            translated?: boolean;
          };
          next.translated = false;
          return next;
        })
      );
      return;
    }

    messages.forEach((message) => {
      if (message.role !== "assistant") {
        return;
      }

      const original = assistantOriginalContent.get(message.id);
      if (!original) {
        assistantOriginalContent.set(message.id, message.content);
      }

      const sourceText = assistantOriginalContent.get(message.id) ?? message.content;
      const messageWithMeta = message as Message & { translated?: boolean };
      if (messageWithMeta.translated && message.content !== sourceText && message.language === language) {
        return;
      }

      const queueKey = `${message.id}:${language}`;
      if (translationQueueRef.current.has(queueKey)) {
        return;
      }

      translationQueueRef.current.add(queueKey);
      void translateText(sourceText, language)
        .then((translatedReply) => {
          if (translatedReply === sourceText) {
            return;
          }

          setMessagesState((prev) =>
            prev.map((item) => {
              if (item.id !== message.id || item.role !== "assistant") {
                return item;
              }

              const next = {
                ...item,
                content: translatedReply,
                language
              } as Message & { translated?: boolean };
              next.translated = true;
              return next;
            })
          );
        })
        .finally(() => {
          translationQueueRef.current.delete(queueKey);
        });
    });
  }, [language, messages]);

  return {
    messages,
    isLoading,
    sessionId,
    language,
    location,
    error,
    sendMessage,
    sendImageAnalysis,
    addErrorMessage,
    goBack,
    clearChat,
    setSessionId,
    setMessages,
    setLanguage,
    setLocation,
  };
}
