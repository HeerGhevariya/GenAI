import React, { useState, useCallback, useEffect } from "react";
import Header from "./components/Header";
import ChatWindow from "./components/ChatWindow";
import InputBar from "./components/InputBar";
import LanguageSelector from "./components/LanguageSelector";
import LocationInput from "./components/LocationInput";
import { useChat } from "./hooks/useChat";
import useVoice from "./hooks/useVoice";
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
