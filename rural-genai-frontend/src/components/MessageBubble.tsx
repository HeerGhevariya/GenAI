import React from "react";
import { FaVolumeUp } from "react-icons/fa";
import DomainBadge from "./DomainBadge";
import { formatTimestamp } from "../utils/helpers";
import type { Message, LanguageCode } from "../types";

interface MessageBubbleProps {
  message: Message;
  onSpeak: (text: string, language: LanguageCode) => void;
  isSpeaking: boolean;
}

const LANGUAGE_DISPLAY_NAMES: Record<LanguageCode, string> = {
  auto: "Auto Detect",
  hi: "Hindi",
  gu: "Gujarati",
  en: "English",
  hinglish: "Hinglish",
};

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, onSpeak, isSpeaking }) => {
  if (message.role === "error") {
    return (
      <div className="w-full my-2 px-4 py-3 bg-red-500 text-white rounded-xl text-base">
        <span className="mr-2">⚠️</span>
        {message.content}
      </div>
    );
  }

  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} my-2`}>
      <div
        className={`max-w-[85%] px-4 py-3 shadow-sm ${
          isUser
            ? "bg-primary-dark text-white rounded-tl-2xl rounded-tr-sm rounded-bl-2xl rounded-br-2xl"
            : "bg-white text-gray-800 border border-gray-200 rounded-tl-sm rounded-tr-2xl rounded-bl-2xl rounded-br-2xl"
        }`}
      >
        {message.isImageMessage && message.imagePreviewUrl && (
          <img
            src={message.imagePreviewUrl}
            alt="Uploaded"
            className="w-full max-w-xs rounded-xl mb-2 object-contain max-h-48 bg-white/10"
          />
        )}

        <p className="text-base leading-relaxed whitespace-pre-wrap break-words select-text">
          {message.content}
        </p>

        <div className={`flex items-center gap-2 mt-2 flex-wrap ${isUser ? "justify-end" : "justify-between"}`}>
          {!isUser && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <DomainBadge domain={message.domain} />
              {message.language && (
                <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-full">
                  {LANGUAGE_DISPLAY_NAMES[message.language] ?? message.language}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className={`text-xs ${isUser ? "text-green-200" : "text-gray-400"}`}>
              {formatTimestamp(message.timestamp)}
            </span>
            {!isUser && (
              <button
                onClick={() => onSpeak(message.content, message.language ?? "hi")}
                className={`w-7 h-7 flex items-center justify-center rounded-full transition-all ${
                  isSpeaking
                    ? "bg-primary-light text-white animate-pulse"
                    : "text-primary-medium hover:bg-primary-pale hover:text-primary-dark"
                }`}
                aria-label="Speak message"
              >
                <FaVolumeUp size={12} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
