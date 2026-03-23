import React, { useCallback, useRef } from "react";
import { FaMicrophone, FaStop } from "react-icons/fa";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import useVoice from "../hooks/useVoice";
import type { LanguageCode } from "../types";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

type SpeechRecognitionEvent = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
};

type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

interface VoiceButtonProps {
  onTranscribed: (text: string, language: LanguageCode) => void;
  isDisabled: boolean;
  language: LanguageCode;
}

const VoiceButton: React.FC<VoiceButtonProps> = ({
  onTranscribed,
  isDisabled,
  language
}) => {
  const { t } = useTranslation();
  const recordingStartedAtRef = useRef<number>(0);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechTranscriptRef = useRef<string>("");
  const speechAvailableRef = useRef<boolean>(false);
  const speechErrorRef = useRef<string | null>(null);
  const speechStopPromiseRef = useRef<Promise<void> | null>(null);
  const speechStopResolveRef = useRef<(() => void) | null>(null);

  const {
    isRecording,
    isProcessing,
    startRecording,
    stopRecording,
    transcribeRecording,
    mediaRecorderRef,
    audioChunksRef,
    voiceState
  } = useVoice();

  const mapSpeechLanguage = useCallback((lang: LanguageCode): string => {
    if (lang === "hi") {
      return "hi-IN";
    }
    if (lang === "gu") {
      return "gu-IN";
    }
    if (lang === "en") {
      return "en-IN";
    }
    if (lang === "hinglish") {
      return "hi-IN";
    }
    return navigator.language || "hi-IN";
  }, []);

  const getSpeechRecognitionCtor = useCallback((): SpeechRecognitionCtor | null => {
    const speechWindow = window as WindowWithSpeechRecognition;
    return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
  }, []);

  const handleClick = useCallback(async (): Promise<void> => {
    if (isDisabled || isProcessing) {
      return;
    }

    if (voiceState === "idle") {
      recordingStartedAtRef.current = Date.now();
      speechTranscriptRef.current = "";
      speechAvailableRef.current = false;
      speechErrorRef.current = null;
      speechStopPromiseRef.current = null;
      speechStopResolveRef.current = null;

      const RecognitionCtor = getSpeechRecognitionCtor();
      if (RecognitionCtor) {
        try {
          const recognizer = new RecognitionCtor();
          recognizer.lang = mapSpeechLanguage(language);
          recognizer.interimResults = false;
          recognizer.continuous = false;

          const stopPromise = new Promise<void>((resolve) => {
            speechStopResolveRef.current = resolve;
          });
          speechStopPromiseRef.current = stopPromise;

          recognizer.onresult = (event: SpeechRecognitionEvent): void => {
            let text = "";
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const result = event.results[i];
              if (result.isFinal) {
                text += ` ${result[0].transcript}`;
              }
            }
            if (text.trim()) {
              speechTranscriptRef.current = `${speechTranscriptRef.current} ${text}`.trim();
            }
          };

          recognizer.onerror = (event: Event): void => {
            const speechEvent = event as { error?: string };
            if (speechEvent.error) {
              speechErrorRef.current = speechEvent.error;
            }
          };

          recognizer.onend = (): void => {
            if (speechStopResolveRef.current) {
              speechStopResolveRef.current();
              speechStopResolveRef.current = null;
            }
          };

          recognizer.start();
          speechRecognitionRef.current = recognizer;
          speechAvailableRef.current = true;
        } catch {
          speechRecognitionRef.current = null;
          speechAvailableRef.current = false;
        }
      }

      await startRecording();
    } else if (voiceState === "recording") {
      const minRecordingMs = 1700;
      const elapsedMs = Date.now() - recordingStartedAtRef.current;
      if (elapsedMs < minRecordingMs) {
        await new Promise<void>((resolve) => setTimeout(resolve, minRecordingMs - elapsedMs));
      }

      const recorder = mediaRecorderRef.current;

      if (recorder && recorder.state !== "inactive") {
        const stopPromise = new Promise<void>((resolve) => {
          const previousOnStop = recorder.onstop;
          recorder.onstop = (event: Event): void => {
            if (previousOnStop) {
              previousOnStop.call(recorder, event);
            }
            resolve();
          };
        });

        stopRecording();
        await Promise.race([
          stopPromise,
          new Promise<void>((resolve) => setTimeout(resolve, 1200))
        ]);
      } else {
        stopRecording();
        await new Promise<void>((resolve) => setTimeout(resolve, 500));
      }

      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Ignore native speech API stop failures.
        }
      }

      if (speechAvailableRef.current) {
        const speechStopPromise = speechStopPromiseRef.current;
        if (speechStopPromise) {
          await Promise.race([
            speechStopPromise,
            new Promise<void>((resolve) => setTimeout(resolve, 2200))
          ]);
        } else {
          await new Promise<void>((resolve) => setTimeout(resolve, 800));
        }

        const browserTranscript = speechTranscriptRef.current.trim();
        if (browserTranscript.length > 1) {
          onTranscribed(browserTranscript, language);
          speechTranscriptRef.current = "";
          speechErrorRef.current = null;
          return;
        }
      }

      const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
      const blob = new Blob(audioChunksRef.current, { type: mimeType });

      if (blob.size < 1000) {
        return;
      }

      const result = await transcribeRecording(blob, language);

      if (result && result.transcribed_text) {
        onTranscribed(result.transcribed_text, result.language);
      }
    }
  }, [
    audioChunksRef,
    getSpeechRecognitionCtor,
    isDisabled,
    isProcessing,
    language,
    mapSpeechLanguage,
    mediaRecorderRef,
    onTranscribed,
    startRecording,
    stopRecording,
    transcribeRecording,
    voiceState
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
        <div
          className="w-12 h-12 rounded-full bg-red-50 border-2 border-red-400 flex items-center justify-center relative z-10"
          style={{ boxShadow: "0 0 0 4px rgba(239,68,68,0.12)" }}
        >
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
