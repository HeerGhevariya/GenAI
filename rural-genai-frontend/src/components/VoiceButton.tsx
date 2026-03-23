import React, { useCallback } from "react";
import { FaMicrophone, FaStop } from "react-icons/fa";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import useVoice from "../hooks/useVoice";
import type { LanguageCode } from "../types";

interface VoiceButtonProps {
  onTranscribed: (text: string, language: LanguageCode) => void;
  isDisabled: boolean;
  language: LanguageCode;
}

const VoiceButton: React.FC<VoiceButtonProps> = ({
  onTranscribed,
  isDisabled,
  language,
}) => {
  const { t } = useTranslation();
  const {
    isRecording,
    isProcessing,
    startRecording,
    stopRecording,
    transcribeRecording,
    mediaRecorderRef,
    audioChunksRef,
    voiceState,
  } = useVoice();

  const handleClick = useCallback(async (): Promise<void> => {
    if (isDisabled || isProcessing) {
      return;
    }

    if (!isRecording) {
      await startRecording();
      return;
    }

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      const stopPromise = new Promise<void>((resolve) => {
        const prev = recorder.onstop;
        recorder.onstop = (event: Event): void => {
          if (prev) {
            prev.call(recorder, event);
          }
          resolve();
        };
      });

      stopRecording();
      await Promise.race([
        stopPromise,
        new Promise<void>((resolve) => setTimeout(resolve, 1200)),
      ]);
    } else {
      stopRecording();
      await new Promise<void>((resolve) => setTimeout(resolve, 300));
    }

    const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
    const blob = new Blob(audioChunksRef.current, { type: mimeType });

    if (blob.size < 1000) {
      return;
    }

    const result = await transcribeRecording(blob, language);
    if (result?.transcribed_text) {
      onTranscribed(result.transcribed_text, result.language);
    }
  }, [
    audioChunksRef,
    isDisabled,
    isProcessing,
    isRecording,
    language,
    mediaRecorderRef,
    onTranscribed,
    startRecording,
    stopRecording,
    transcribeRecording,
  ]);

  if (voiceState === "recording") {
    return (
      <motion.button whileTap={{ scale: 0.92 }} onClick={() => void handleClick()} className="flex flex-col items-center gap-0.5 relative">
        {[1, 2].map((i) => (
          <motion.div
            key={i}
            className="absolute rounded-full border-2 border-red-400"
            style={{ width: 48 + i * 16, height: 48 + i * 16 }}
            animate={{ scale: [1, 1.3], opacity: [0.6, 0] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.3, ease: "easeOut" }}
          />
        ))}
        <div className="w-12 h-12 rounded-full bg-red-50 border-2 border-red-400 flex items-center justify-center relative z-10">
          <FaStop className="text-red-500 text-base" />
        </div>
        <span className="text-2xs text-red-500 font-medium">{t("voice.stop")}</span>
      </motion.button>
    );
  }

  if (voiceState === "processing") {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <div className="w-12 h-12 rounded-full bg-gold-50 border-2 border-gold-200 flex items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-5 h-5 border-2 border-gold-200 border-t-gold-500 rounded-full"
          />
        </div>
        <span className="text-2xs text-gold-500 font-medium">{t("voice.processing")}</span>
      </div>
    );
  }

  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      onClick={() => void handleClick()}
      disabled={isDisabled || isProcessing}
      className="flex flex-col items-center gap-0.5"
      aria-label={t("voice.aria")}
    >
      <div className="w-12 h-12 rounded-full bg-primary-50 border-2 border-primary-200 flex items-center justify-center transition-all duration-200">
        <FaMicrophone className="text-primary-600 text-lg" />
      </div>
      <span className="text-2xs text-primary-600 font-medium">{t("voice.speak")}</span>
    </motion.button>
  );
};

export default VoiceButton;
