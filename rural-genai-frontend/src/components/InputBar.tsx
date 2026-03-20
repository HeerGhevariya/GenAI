import React, { useState, useRef, useCallback, useEffect } from "react";
import { FaPaperPlane } from "react-icons/fa";
import VoiceButton from "./VoiceButton";
import ImageUploadButton from "./ImageUploadButton";
import type { DomainType, LanguageCode } from "../types";

interface InputBarProps {
  onSend: (text: string) => void;
  isLoading: boolean;
  onTranscribed: (text: string, language: LanguageCode) => void;
  sessionId: string;
  language: LanguageCode;
  location: string;
  onImageAnalysis: (
    reply: string,
    language: LanguageCode,
    domain: DomainType,
    imagePreviewUrl: string
  ) => void;
  onImageError: (message: string) => void;
}

const InputBar: React.FC<InputBarProps> = ({
  onSend,
  isLoading,
  onTranscribed,
  sessionId,
  language,
  location,
  onImageAnalysis,
  onImageError,
}) => {
  const [inputText, setInputText] = useState<string>("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 96) + "px";
    }
  }, [inputText]);

  const handleSend = useCallback((): void => {
    const trimmed = inputText.trim();
    if (trimmed && !isLoading) {
      onSend(trimmed);
      setInputText("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  }, [inputText, isLoading, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>): void => {
    setInputText(e.target.value);
  }, []);

  const handleVoiceTranscribed = useCallback(
    (text: string, detectedLanguage: LanguageCode): void => {
      const transcript = text.trim();
      if (!transcript) {
        return;
      }

      setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      onTranscribed(transcript, detectedLanguage);

      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    },
    [onTranscribed]
  );

  const canSend = inputText.trim().length > 0 && !isLoading;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 px-3 py-2 pb-[env(safe-area-inset-bottom,8px)]">
      <div className="flex items-end gap-2 max-w-3xl mx-auto">
        <VoiceButton
          onTranscribed={handleVoiceTranscribed}
          isDisabled={isLoading}
          language={language}
        />

        <ImageUploadButton
          sessionId={sessionId}
          language={language}
          location={location}
          onAnalysisComplete={onImageAnalysis}
          onError={onImageError}
          isDisabled={isLoading}
        />

        <textarea
          ref={textareaRef}
          value={inputText}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="यहाँ टाइप करें... Type here..."
          rows={1}
          className="flex-1 resize-none rounded-2xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary-light focus:border-transparent bg-gray-50"
          style={{ fontSize: "16px", maxHeight: "96px" }}
        />

        <button
          onClick={handleSend}
          disabled={!canSend}
          className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
            canSend
              ? "bg-primary-dark text-white hover:bg-primary-medium active:scale-95"
              : "bg-gray-200 text-gray-400 cursor-not-allowed"
          }`}
          aria-label="Send message"
        >
          <FaPaperPlane size={16} />
        </button>
      </div>
    </div>
  );
};

export default InputBar;
