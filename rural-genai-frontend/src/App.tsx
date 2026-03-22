import React, { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import Header from "./components/Header";
import ChatWindow from "./components/ChatWindow";
import InputBar from "./components/InputBar";
import LanguageSelector from "./components/LanguageSelector";
import LocationInput from "./components/LocationInput";
import { useChat } from "./hooks/useChat";
import useVoice from "./hooks/useVoice";
import { sendWhatsAppMessage } from "./utils/api";
import type { LanguageCode } from "./types";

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
    setLanguage,
    setLocation
  } = useChat();

  const { speakText, isSpeaking, stopSpeaking } = useVoice();

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  const [whatsappNumber, setWhatsappNumber] = useState<string>("919924358593");
  const [whatsappMessage, setWhatsappMessage] = useState<string>("");
  const [whatsappStatus, setWhatsappStatus] = useState<string>("");

  useEffect(() => {
    if (!isSpeaking) {
      setSpeakingMessageId(null);
    }
  }, [isSpeaking]);

  const memoizedMessages = useMemo(() => messages, [messages]);

  const handleSpeak = useCallback(
    async (text: string, lang: LanguageCode): Promise<void> => {
      const msg = messages.find((m) => m.content === text && m.role === "assistant");
      if (msg) {
        setSpeakingMessageId(msg.id);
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

  const handleClearChat = useCallback((): void => {
    const confirmed = window.confirm("क्या आप पक्का चैट साफ करना चाहते हैं?\nClear chat?");
    if (confirmed) {
      stopSpeaking();
      void clearChat();
      toast.success("चैट साफ कर दी गई");
    }
  }, [clearChat, stopSpeaking]);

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
    toast.success("नई बातचीत शुरू हो गई");
  }, [clearChat, isLoading, stopSpeaking]);

  const handleToggleSettings = useCallback((): void => {
    setIsSettingsOpen((prev) => !prev);
  }, []);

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
      const message = "कृपया व्हाट्सएप नंबर दर्ज करें। / Please enter WhatsApp number.";
      setWhatsappStatus(message);
      toast.error(message);
      return;
    }

    setWhatsappStatus("भेजा जा रहा है... / Sending...");
    try {
      await sendWhatsAppMessage(whatsappNumber.trim(), textToSend);
      const successMessage = "सफलता: संदेश भेज दिया गया। / Sent successfully.";
      setWhatsappStatus(successMessage);
      toast.success(successMessage);
    } catch (err) {
      const failureMessage =
        err instanceof Error
          ? err.message
          : "व्हाट्सएप भेजने में त्रुटि। / Failed to send WhatsApp message.";
      setWhatsappStatus(failureMessage);
      toast.error(failureMessage, { duration: 4000 });
    }
  }, [whatsappMessage, whatsappNumber, messages]);

  return (
    <div className="h-screen min-h-0 flex flex-col overflow-hidden bg-chat-bg">
      <Header
        onBack={handleBack}
        onHome={() => {
          void handleHome();
        }}
        onClearChat={handleClearChat}
        onToggleSettings={handleToggleSettings}
        isSettingsOpen={isSettingsOpen}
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
            <LanguageSelector selectedLanguage={language} onChange={setLanguage} />
            <LocationInput location={location} onChange={setLocation} />

            <div className="px-4 pb-4 border-t border-primary-50 pt-3">
              <h2 className="font-semibold text-sm mb-2 text-gray-700">WhatsApp भेजें / Send WhatsApp</h2>
              <div className="space-y-2">
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={handleWhatsappNumberChange}
                  placeholder="Phone number (e.g. 9199xxxxxxx)"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm input-focus"
                />
                <textarea
                  value={whatsappMessage}
                  onChange={handleWhatsappMessageChange}
                  placeholder="भेजने के लिए संदेश टाइप करें / Type message to send"
                  rows={3}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm input-focus"
                />
                <button
                  onClick={() => void handleSendWhatsApp()}
                  className="w-full btn-primary h-11 text-sm"
                >
                  WhatsApp भेजें / Send WhatsApp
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
    </div>
  );
};

export default App;
