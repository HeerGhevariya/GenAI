import { useState, useCallback, useEffect, useRef } from "react";
import { sendMessage as apiSendMessage, clearHistory as apiClearHistory } from "../utils/api";
import i18next from "i18next";
import { generateSessionId } from "../utils/helpers";
import { translateText, translateMessages } from "../utils/translate";
import { LANGUAGE_STORAGE_KEY } from "../i18n";
import type { DomainType, Message, LanguageCode, UseChatReturn } from "../types";

const assistantOriginalContent = new Map<string, string>();

export function getOriginalAssistantContent(messageId: string, fallback: string): string {
  return assistantOriginalContent.get(messageId) ?? fallback;
}

function isTranslatableLanguage(code: LanguageCode): code is Exclude<LanguageCode, "en" | "auto"> {
  return code !== "en" && code !== "auto";
}

function normalizeMessage(message: Message): Message {
  const originalContent = message.originalContent ?? message.content;
  const displayContent = message.displayContent ?? originalContent;

  return {
    ...message,
    originalContent,
    displayContent,
  };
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
  const translationRequestRef = useRef<number>(0);
  const messagesRef = useRef<Message[]>([]);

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
        originalContent: text,
        displayContent: text,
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
          localStorage.setItem(LANGUAGE_STORAGE_KEY, response.language);
          void i18next.changeLanguage(response.language);
          setLanguageState(response.language);
        }

        const assistantMessageId = Date.now().toString() + "-assistant";
        const assistantMessage = {
          id: assistantMessageId,
          role: "assistant",
          content: response.reply,
          originalContent: response.reply,
          displayContent: response.reply,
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

                const originalContent = message.originalContent ?? response.reply;
                const next = {
                  ...message,
                  originalContent,
                  displayContent: translatedReply,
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
          originalContent:
            err instanceof Error
              ? err.message
              : i18next.t("error.serverTimedOut"),
          displayContent:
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
        originalContent: `📷 ${i18next.t("image.modalTitle")}`,
        displayContent: `📷 ${i18next.t("image.modalTitle")}`,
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
        originalContent: reply,
        displayContent: reply,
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

              const originalContent = message.originalContent ?? reply;
              const next = {
                ...message,
                originalContent,
                displayContent: translatedReply,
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
      originalContent: message,
      displayContent: message,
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
    const normalizedMessages = nextMessages.map(normalizeMessage);
    normalizedMessages.forEach((message) => {
      if (message.role === "assistant") {
        assistantOriginalContent.set(message.id, message.originalContent ?? message.content);
      }
    });
    setMessagesState(normalizedMessages);
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const translateAllMessages = useCallback(
    async (targetLang: LanguageCode): Promise<void> => {
      const sourceMessages = messagesRef.current;
      if (sourceMessages.length === 0) {
        return;
      }

      const normalizedMessages = sourceMessages.map(normalizeMessage);
      const requestId = translationRequestRef.current + 1;
      translationRequestRef.current = requestId;

      const translated = await translateMessages(normalizedMessages, targetLang);
      if (translationRequestRef.current !== requestId) {
        return;
      }

      const translatedById = new Map(translated.map((message) => [message.id, message]));

      setMessagesState((prev) => {
        let hasChanges = false;

        const nextMessages = prev.map((message) => {
          const translatedMessage = translatedById.get(message.id);
          if (!translatedMessage) {
            return message;
          }

          const originalContent = translatedMessage.originalContent ?? message.originalContent ?? message.content;
          const displayContent = translatedMessage.displayContent ?? originalContent;
          const next = {
            ...message,
            originalContent,
            displayContent,
            language: message.role === "assistant" ? (targetLang === "auto" ? "en" : targetLang) : message.language,
          } as Message & { translated?: boolean };

          next.translated =
            message.role === "assistant" &&
            targetLang !== "en" &&
            targetLang !== "auto" &&
            displayContent !== originalContent;

          if (message.role === "assistant") {
            assistantOriginalContent.set(message.id, originalContent);
          }

          const messageChanged =
            message.originalContent !== next.originalContent ||
            message.displayContent !== next.displayContent ||
            message.language !== next.language ||
            (message as Message & { translated?: boolean }).translated !== next.translated;

          if (messageChanged) {
            hasChanges = true;
          }

          return next;
        });

        return hasChanges ? nextMessages : prev;
      });
    },
    []
  );

  useEffect(() => {
    void translateAllMessages(language);
  }, [language, translateAllMessages]);

  useEffect(() => {
    const handleLanguageChanged = (nextLanguage: string): void => {
      if (nextLanguage === "en" || nextLanguage === "hi" || nextLanguage === "gu" || nextLanguage === "hinglish") {
        setLanguageState(nextLanguage as LanguageCode);
      }
    };

    i18next.on("languageChanged", handleLanguageChanged);
    return () => {
      i18next.off("languageChanged", handleLanguageChanged);
    };
  }, []);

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
