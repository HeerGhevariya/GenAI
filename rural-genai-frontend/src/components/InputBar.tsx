import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  Suspense
} from "react";
import { motion } from "framer-motion";
import { useDebounce } from "react-use";
import { FaPaperPlane } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import VoiceButton from "./VoiceButton";
import { cn } from "../utils/cn";
import type { DomainType, LanguageCode } from "../types";

const ImageUploadButton = React.lazy(() => import("./ImageUploadButton"));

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
  onImageError
}) => {
  const { t } = useTranslation();
  const [inputText, setInputText] = useState<string>("");
  const [debouncedInput, setDebouncedInput] = useState<string>("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useDebounce(
    () => {
      setDebouncedInput(inputText);
    },
    100,
    [inputText]
  );

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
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

  return (
    <div
      className={cn(
        "bg-white border-t border-green-50",
        "px-3 py-2 safe-bottom",
        "shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
      )}
    >
      <div className="flex items-end gap-2">
        <VoiceButton
          onTranscribed={handleVoiceTranscribed}
          isDisabled={isLoading}
          language={language}
        />

        <Suspense fallback={<div className="w-12 h-12" />}>
          <ImageUploadButton
            sessionId={sessionId}
            language={language}
            location={location}
            onAnalysisComplete={onImageAnalysis}
            onError={onImageError}
            isDisabled={isLoading}
          />
        </Suspense>

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={t("input.placeholder")}
            rows={1}
            className={cn(
              "w-full resize-none bg-primary-50",
              "border-[1.5px] border-primary-100",
              "rounded-xl px-4 py-3 pr-2",
              "text-sm text-gray-800 placeholder:text-gray-400",
              "leading-relaxed",
              "input-focus",
              "transition-all duration-200"
            )}
            style={{ minHeight: "48px", maxHeight: "120px", fontSize: "16px" }}
          />
        </div>

        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={handleSend}
          disabled={!debouncedInput.trim() || isLoading}
          className={cn(
            "w-12 h-12 rounded-full flex items-center justify-center",
            "flex-shrink-0 transition-all duration-300",
            debouncedInput.trim() && !isLoading
              ? "btn-primary"
              : "bg-gray-100 text-gray-400 cursor-not-allowed"
          )}
          aria-label={t("input.sendAria")}
        >
          {isLoading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
            />
          ) : (
            <FaPaperPlane className="text-sm ml-0.5" />
          )}
        </motion.button>
      </div>
    </div>
  );
};

export default InputBar;
