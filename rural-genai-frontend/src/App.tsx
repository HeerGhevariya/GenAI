import React, { useState, useCallback, useEffect } from "react";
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
    setLocation,
  } = useChat();

  const { speakText, isSpeaking, stopSpeaking } = useVoice();

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  const [whatsappNumber, setWhatsappNumber] = useState<string>("919924358593");
  const [whatsappMessage, setWhatsappMessage] = useState<string>("");
  const [whatsappStatus, setWhatsappStatus] = useState<string>("");

  // When isSpeaking goes from true→false, clear speakingMessageId
  useEffect(() => {
    if (!isSpeaking) {
      setSpeakingMessageId(null);
    }
  }, [isSpeaking]);

  const handleSpeak = useCallback(
    async (text: string, lang: LanguageCode): Promise<void> => {
      // Find the message that matches
      const msg = messages.find((m : any) => m.content === text && m.role === "assistant");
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
    const confirmed = window.confirm(
      "क्या आप पक्का चैट साफ करना चाहते हैं?\nClear chat?"
    );
    if (confirmed) {
      stopSpeaking();
      clearChat();
    }
  }, [clearChat, stopSpeaking]);

  const handleSelectPrompt = useCallback(
    (text: string): void => {
      sendMessage(text);
    },
    [sendMessage]
  );

  const handleImageError = useCallback(
    (message: string): void => {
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
  }, [clearChat, isLoading, stopSpeaking]);
  const handleSendWhatsApp = useCallback(async (): Promise<void> => {
    const textToSend = whatsappMessage.trim() ||
      messages.filter((m) => m.role === "assistant").reverse()[0]?.content ||
      "Hello from Rural GenAI";

    if (!whatsappNumber.trim()) {
      setWhatsappStatus("कृपया व्हाट्सएप नंबर दर्ज करें। / Please enter WhatsApp number.");
      return;
    }

    setWhatsappStatus("भेजा जा रहा है... / Sending...");
    try {
      await sendWhatsAppMessage(whatsappNumber.trim(), textToSend);
      setWhatsappStatus("सफलता: संदेश भेज दिया गया। / Sent successfully.");
    } catch (err) {
      setWhatsappStatus(
        err instanceof Error
          ? err.message
          : "व्हाट्सएप भेजने में त्रुटि। / Failed to send WhatsApp message."
      );
    }
  }, [whatsappMessage, whatsappNumber, messages]);

  return (
    <div className="h-screen min-h-0 flex flex-col overflow-hidden bg-gray-50">
      <Header
        onBack={handleBack}
        onHome={() => {
          void handleHome();
        }}
        onClearChat={handleClearChat}
        onToggleSettings={() => setIsSettingsOpen((prev) => !prev)}
        isSettingsOpen={isSettingsOpen}
        canGoBack={messages.length > 0}
        canGoHome={messages.length > 0}
        isBusy={isLoading}
      />

      {/* Spacer for fixed header */}
      <div className="h-16 flex-shrink-0" />

      {/* Collapsible settings panel */}
      {isSettingsOpen && (
        <div className="bg-white border-b border-gray-200 px-4 py-3 space-y-3 flex-shrink-0 shadow-sm">
          <LanguageSelector selectedLanguage={language} onChange={setLanguage} />
          <LocationInput location={location} onChange={setLocation} />

          <div className="py-2 border-t border-gray-200 pt-3">
            <h2 className="font-semibold text-sm mb-2">WhatsApp भेजें / Send WhatsApp</h2>
            <div className="space-y-2">
              <input
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="Phone number (e.g. 9199xxxxxxx)"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <textarea
                value={whatsappMessage}
                onChange={(e) => setWhatsappMessage(e.target.value)}
                placeholder=" भेजने के लिए संदेश टाइप करें (खाली रखने पर नवीनतम उत्तर भेजेगा) / Type message to send (uses latest reply if empty)"
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <button
                onClick={handleSendWhatsApp}
                className="w-full bg-green-600 text-white font-semibold rounded-lg px-4 py-2 hover:bg-green-700"
              >
                WhatsApp भेजें / Send WhatsApp
              </button>
              {whatsappStatus && (
                <p className="text-sm text-gray-600">{whatsappStatus}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chat area */}
      <ChatWindow
        messages={messages}
        isLoading={isLoading}
        onSpeak={handleSpeak}
        speakingMessageId={speakingMessageId}
        onSelectPrompt={handleSelectPrompt}
      />

      {/* Input bar */}
      <InputBar
        onSend={sendMessage}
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
