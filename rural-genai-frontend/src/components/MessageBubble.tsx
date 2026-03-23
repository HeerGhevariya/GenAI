import React from "react";
import { FaVolumeUp } from "react-icons/fa";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import DomainBadge from "./DomainBadge";
import { formatTimestamp } from "../utils/helpers";
import { cn } from "../utils/cn";
import type { Message, LanguageCode } from "../types";

interface MessageBubbleProps {
  message: Message;
  onSpeak: (text: string, language: LanguageCode) => void;
  isSpeaking: boolean;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, onSpeak, isSpeaking }) => {
  const { t } = useTranslation();
  const translatedMessage = (message as Message & { translated?: boolean }).translated ?? false;
  const bubbleText = message.displayContent ?? message.originalContent ?? message.content;

  if (message.role === "error") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-2 mb-1 bg-red-50 border border-red-200
                   rounded-xl px-4 py-3 flex items-start gap-3"
      >
        <span className="text-red-500 mt-0.5 flex-shrink-0">⚠️</span>
        <p className="text-sm text-red-700 leading-relaxed">{message.content}</p>
      </motion.div>
    );
  }

  const isUser = message.role === "user";

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
      >
        <div className="flex justify-end mb-1 px-2">
          <div className="max-w-[78%]">
            <div
              className="rounded-[20px_20px_4px_20px] px-4 py-3 text-white text-base"
              style={{
                background: "linear-gradient(135deg, #1a4721, #206128)",
                boxShadow: "0 2px 10px rgba(26,71,33,0.22)"
              }}
            >
              {message.imagePreviewUrl && (
                <img
                  src={message.imagePreviewUrl}
                  alt={t("message.uploadedAlt")}
                  className="w-full max-h-48 object-contain rounded-xl mb-2 bg-white/10"
                />
              )}
              <p className="leading-relaxed whitespace-pre-wrap break-words">{message.content}</p>
            </div>
            <p className="text-2xs text-gray-400 text-right mt-1 px-1">{formatTimestamp(message.timestamp)}</p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
    >
      <div className="flex items-end gap-2 mb-1 px-2">
        <div
          className="w-8 h-8 rounded-full bg-primary-800
                      flex items-center justify-center
                      flex-shrink-0 mb-5 text-sm shadow-sm"
        >
          🌾
        </div>
        <div className="max-w-[82%]">
          <div
            className="rounded-[4px_20px_20px_20px] px-4 py-3
                       bg-white text-gray-800 text-base"
            style={{
              border: "1px solid #e8f5e9",
              boxShadow: "0 1px 8px rgba(0,0,0,0.07)"
            }}
          >
            <p className="leading-relaxed whitespace-pre-wrap break-words">{bubbleText}</p>
          </div>
          <div className="flex items-center justify-between mt-1 px-1">
            <div className="flex items-center gap-1.5">
              <DomainBadge domain={message.domain} />
              {message.language && message.language !== "auto" && (
                <span className="text-2xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full border border-gray-200">
                  {message.language}
                </span>
              )}
              {translatedMessage && (
                <span className="text-2xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                  {t("translated.badge")}
                </span>
              )}
              <span className="text-2xs text-gray-400">{formatTimestamp(message.timestamp)}</span>
            </div>
            <motion.button
              whileTap={{ scale: 0.88 }}
              onClick={() => onSpeak(message.content, message.language ?? "hi")}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center",
                "transition-all duration-200",
                isSpeaking
                  ? "bg-primary-600 text-white shadow-glow"
                  : "bg-primary-50 text-primary-600 hover:bg-primary-100"
              )}
              aria-label={t("message.readAloudAria")}
            >
              {isSpeaking ? (
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 0.8 }}
                >
                  <FaVolumeUp className="text-xs" />
                </motion.div>
              ) : (
                <FaVolumeUp className="text-xs" />
              )}
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default React.memo(MessageBubble);
