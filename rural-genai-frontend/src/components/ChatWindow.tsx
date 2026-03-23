import React, { useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import MessageBubble from "./MessageBubble";
import TypingIndicator from "./TypingIndicator";
import WelcomeScreen from "./WelcomeScreen";
import type { Message, LanguageCode } from "../types";

interface ChatWindowProps {
  messages: Message[];
  isLoading: boolean;
  onSpeak: (text: string, language: LanguageCode) => void;
  speakingMessageId: string | null;
  onSelectPrompt: (text: string) => void;
  onOpenPrices?: () => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  isLoading,
  onSpeak,
  speakingMessageId,
  onSelectPrompt,
  onOpenPrices
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const renderedMessages = useMemo(
    () =>
      messages.map((message) => (
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
        >
          <MessageBubble
            message={message}
            onSpeak={onSpeak}
            isSpeaking={speakingMessageId === message.id}
          />
        </motion.div>
      )),
    [messages, onSpeak, speakingMessageId]
  );

  if (messages.length === 0 && !isLoading) {
    return (
      <div ref={containerRef} className="flex-1 min-h-0 h-full chat-scroll">
        <WelcomeScreen onSelectPrompt={onSelectPrompt} onOpenPrices={onOpenPrices} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 min-h-0 h-full chat-scroll"
      style={{ background: "linear-gradient(180deg, #f0faf2 0%, #fafafa 100%)" }}
    >
      <div className="px-2 py-4 pb-6 space-y-1">
        <AnimatePresence initial={false}>{renderedMessages}</AnimatePresence>
        {isLoading && <TypingIndicator />}
        <div ref={bottomRef} className="h-20" />
      </div>
    </div>
  );
};

export default ChatWindow;
