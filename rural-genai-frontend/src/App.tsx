import React, { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import Header from "./components/Header";
import ChatWindow from "./components/ChatWindow";
import InputBar from "./components/InputBar";
import LocationInput from "./components/LocationInput";
import ConversationSidebar from "./components/ConversationSidebar";
import PricesDashboard from "./components/PricesDashboard";
import PricesButton from "./components/PricesButton";
import { useChat, getOriginalAssistantContent } from "./hooks/useChat";
import { useConversationHistory } from "./hooks/useConversationHistory";
import useVoice from "./hooks/useVoice";
import { getChatHistory, sendWhatsAppMessage } from "./utils/api";
import { getCommodities } from "./utils/pricesApi";
import type { HistoryMessage, LanguageCode, Message } from "./types";

const App: React.FC = () => {
  const {
    messages,
    isLoading,
    sessionId,
    language,
    location,
    sendMessage,
    sendImageAnalysis,
    addErrorMessage,
    goBack,
    clearChat,
    setSessionId,
    setMessages,
    setLanguage,
    setLocation
  } = useChat();
  const { t } = useTranslation();

  const { speakText, isSpeaking, stopSpeaking } = useVoice();

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isPricesOpen, setIsPricesOpen] = useState<boolean>(false);
  const [commodityCount, setCommodityCount] = useState<number>(0);

  const {
    sessions,
    currentSessionId,
    setCurrentSessionId,
    loadSession,
    deleteSession,
    createNewSession,
    upsertFromMessages,
  } = useConversationHistory();

  const [whatsappNumber, setWhatsappNumber] = useState<string>("919924358593");
  const [whatsappMessage, setWhatsappMessage] = useState<string>("");
  const [whatsappStatus, setWhatsappStatus] = useState<string>("");

  useEffect(() => {
    if (!isSpeaking) {
      setSpeakingMessageId(null);
    }
  }, [isSpeaking]);

  useEffect(() => {
    void getCommodities()
      .then((items) => setCommodityCount(items.length))
      .catch(() => setCommodityCount(0));
  }, []);

  const memoizedMessages = useMemo(() => messages, [messages]);

  const handleSpeak = useCallback(
    async (text: string, lang: LanguageCode): Promise<void> => {
      const msg = messages.find((m) => m.content === text && m.role === "assistant");
      if (msg) {
        setSpeakingMessageId(msg.id);
        const originalText = getOriginalAssistantContent(msg.id, text);
        await speakText(originalText, originalText === text ? lang : "en");
        return;
      }
      await speakText(text, lang);
    },
    [messages, speakText]
  );

  const handleTranscribed = useCallback(
    (_text: string, lang: LanguageCode): void => {
      if (lang !== "auto") {
        setLanguage(lang);
      }
    },
    [setLanguage]
  );

  const handleClearChat = useCallback(async (): Promise<void> => {
    const confirmed = window.confirm(t("header.clearConfirm"));
    if (confirmed) {
      stopSpeaking();
      await clearChat();
      const nextSession = localStorage.getItem("rural_genai_session");
      if (nextSession) {
        setCurrentSessionId(nextSession);
      }
      toast.success(t("toast.chatCleared"));
    }
  }, [clearChat, setCurrentSessionId, stopSpeaking, t]);

  const handleSelectPrompt = useCallback(
    (text: string): void => {
      void sendMessage(text);
    },
    [sendMessage]
  );

  const handleImageError = useCallback(
    (message: string): void => {
      toast.error(message, { duration: 4000 });
      addErrorMessage(message);
    },
    [addErrorMessage]
  );

  const handleBack = useCallback((): void => {
    if (isLoading) {
      return;
    }
    stopSpeaking();
    goBack();
  }, [goBack, isLoading, stopSpeaking]);

  const handleHome = useCallback(async (): Promise<void> => {
    if (isLoading) {
      return;
    }
    stopSpeaking();
    setIsSettingsOpen(false);
    await clearChat();
    const nextSession = localStorage.getItem("rural_genai_session");
    if (nextSession) {
      setCurrentSessionId(nextSession);
    }
    toast.success(t("toast.newConversation"));
  }, [clearChat, isLoading, setCurrentSessionId, stopSpeaking, t]);

  const handleToggleSettings = useCallback((): void => {
    setIsSettingsOpen((prev) => !prev);
  }, []);

  const handleToggleHistory = useCallback((): void => {
    setIsHistoryOpen((prev) => !prev);
  }, []);

  const handleOpenPrices = useCallback((): void => {
    setIsPricesOpen(true);
  }, []);

  const mapHistoryToMessage = useCallback((item: HistoryMessage, index: number): Message => {
    const idSuffix = item.role || "msg";
    const originalContent = item.content;
    return {
      id: `${item.timestamp || Date.now().toString()}-${index}-${idSuffix}`,
      role: item.role,
      content: item.content,
      originalContent,
      displayContent: originalContent,
      timestamp: item.timestamp || new Date().toISOString(),
      language: item.language ?? "en",
      domain: item.domain ?? "general",
    };
  }, []);

  const handleSelectSession = useCallback(
    async (nextSessionId: string): Promise<void> => {
      try {
        stopSpeaking();
        await loadSession(nextSessionId);
        const history = await getChatHistory(nextSessionId);
        const mapped = history.map(mapHistoryToMessage);
        setSessionId(nextSessionId);
        setMessages(mapped);
        setIsHistoryOpen(false);
      } catch (err) {
        const message = err instanceof Error ? err.message : t("error.historyLoadFailed");
        toast.error(message);
      }
    },
    [loadSession, mapHistoryToMessage, setMessages, setSessionId, stopSpeaking, t]
  );

  const handleDeleteSession = useCallback(
    async (targetSessionId: string): Promise<void> => {
      try {
        await deleteSession(targetSessionId);
        if (targetSessionId !== sessionId) {
          return;
        }

        const nextSessionId = createNewSession();
        setSessionId(nextSessionId);
        setMessages([]);
        setIsHistoryOpen(false);
      } catch (err) {
        const message = err instanceof Error ? err.message : t("error.clearHistoryFailed");
        toast.error(message);
      }
    },
    [createNewSession, deleteSession, sessionId, setMessages, setSessionId, t]
  );

  const handleNewConversation = useCallback((): void => {
    stopSpeaking();
    const nextSessionId = createNewSession();
    setSessionId(nextSessionId);
    setMessages([]);
    setIsHistoryOpen(false);
    toast.success("नई बातचीत शुरू / Started a new chat");
  }, [createNewSession, setMessages, setSessionId, stopSpeaking]);

  const handleWhatsappNumberChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>): void => {
      setWhatsappNumber(e.target.value);
    },
    []
  );

  const handleWhatsappMessageChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
      setWhatsappMessage(e.target.value);
    },
    []
  );

  const handleSendWhatsApp = useCallback(async (): Promise<void> => {
    const textToSend =
      whatsappMessage.trim() ||
      messages.filter((m) => m.role === "assistant").reverse()[0]?.content ||
      "Hello from Rural GenAI";

    if (!whatsappNumber.trim()) {
      const message = t("whatsapp.numberRequired");
      setWhatsappStatus(message);
      toast.error(message);
      return;
    }

    setWhatsappStatus(t("status.sending"));
    try {
      await sendWhatsAppMessage(whatsappNumber.trim(), textToSend);
      const successMessage = t("whatsapp.sentSuccess");
      setWhatsappStatus(successMessage);
      toast.success(successMessage);
    } catch (err) {
      const failureMessage =
        err instanceof Error
          ? err.message
          : t("whatsapp.sendFailed");
      setWhatsappStatus(failureMessage);
      toast.error(failureMessage, { duration: 4000 });
    }
  }, [messages, t, whatsappMessage, whatsappNumber]);

  useEffect(() => {
    if (currentSessionId !== sessionId) {
      setCurrentSessionId(sessionId);
    }
  }, [currentSessionId, sessionId, setCurrentSessionId]);

  useEffect(() => {
    void upsertFromMessages(sessionId, messages);
  }, [messages, sessionId, upsertFromMessages]);

  return (
    <div className="h-screen min-h-0 flex flex-col overflow-hidden bg-chat-bg">
      <ConversationSidebar
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onSelectSession={handleSelectSession}
        currentSessionId={sessionId}
        onNewConversation={handleNewConversation}
        sessions={sessions.map((item) => ({
          ...item,
          isActive: item.sessionId === sessionId,
        }))}
        onDeleteSession={handleDeleteSession}
      />

      <Header
        onBack={handleBack}
        onHome={() => {
          void handleHome();
        }}
        onClearChat={handleClearChat}
        onToggleSettings={handleToggleSettings}
        onToggleHistory={handleToggleHistory}
        isSettingsOpen={isSettingsOpen}
        isHistoryOpen={isHistoryOpen}
        canGoBack={messages.length > 0}
        canGoHome={messages.length > 0}
        isBusy={isLoading}
      />

      <div className="h-16 flex-shrink-0" />

      <AnimatePresence>
        {isSettingsOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden bg-white border-b border-primary-50 z-40 shadow-sm"
          >
            <LocationInput location={location} onChange={setLocation} />

            <div className="px-4 pb-4 border-t border-primary-50 pt-3">
              <h2 className="font-semibold text-sm mb-2 text-gray-700">{t("whatsapp.title")}</h2>
              <div className="space-y-2">
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={handleWhatsappNumberChange}
                  placeholder={t("whatsapp.numberPlaceholder")}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm input-focus"
                />
                <textarea
                  value={whatsappMessage}
                  onChange={handleWhatsappMessageChange}
                  placeholder={t("whatsapp.messagePlaceholder")}
                  rows={3}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm input-focus"
                />
                <button
                  onClick={() => void handleSendWhatsApp()}
                  className="w-full btn-primary h-11 text-sm"
                >
                  {t("whatsapp.sendButton")}
                </button>
                {whatsappStatus && <p className="text-sm text-gray-600">{whatsappStatus}</p>}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ChatWindow
        messages={memoizedMessages}
        isLoading={isLoading}
        onSpeak={handleSpeak}
        speakingMessageId={speakingMessageId}
        onSelectPrompt={handleSelectPrompt}
        onOpenPrices={handleOpenPrices}
      />

      <InputBar
        onSend={(text) => {
          void sendMessage(text);
        }}
        isLoading={isLoading}
        onTranscribed={handleTranscribed}
        sessionId={sessionId}
        language={language}
        location={location}
        onImageAnalysis={sendImageAnalysis}
        onImageError={handleImageError}
      />

      <PricesButton onClick={handleOpenPrices} commodityCount={commodityCount} />

      <AnimatePresence>
        {isPricesOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close prices dashboard"
              className="fixed inset-0 z-[101]"
              style={{ background: "rgba(0,0,0,0.55)" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPricesOpen(false)}
            />
            <motion.div
              className="fixed z-[102] left-1/2 top-1/2 w-[95vw] max-w-[1200px] h-[90vh] bg-white rounded-2xl overflow-hidden"
              style={{ boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}
              initial={{ opacity: 0, scale: 0.9, x: "-50%", y: "-50%" }}
              animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
              exit={{ opacity: 0, scale: 0.9, x: "-50%", y: "-50%" }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <PricesDashboard onClose={() => setIsPricesOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
