import React, { useCallback, useRef } from "react";
import { FaMicrophone, FaStop } from "react-icons/fa";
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
  language,
}) => {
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
    error,
    mediaRecorderRef,
    audioChunksRef,
    voiceState,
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
            console.log("SpeechRecognition error event:", event);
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
          console.log("Browser SpeechRecognition started");
        } catch (speechStartError) {
          console.log("Browser SpeechRecognition unavailable, using backend STT only", speechStartError);
          speechRecognitionRef.current = null;
          speechAvailableRef.current = false;
        }
      }

      await startRecording();
    } else if (voiceState === "recording") {
      const minRecordingMs = 1700;
      const elapsedMs = Date.now() - recordingStartedAtRef.current;
      if (elapsedMs < minRecordingMs) {
        await new Promise<void>((resolve) =>
          setTimeout(resolve, minRecordingMs - elapsedMs)
        );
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
          new Promise<void>((resolve) => setTimeout(resolve, 1200)),
        ]);
      } else {
        stopRecording();
        await new Promise<void>((resolve) => setTimeout(resolve, 500));
      }

      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch (speechStopError) {
          console.log("SpeechRecognition stop error:", speechStopError);
        }
      }

      if (speechAvailableRef.current) {
        const speechStopPromise = speechStopPromiseRef.current;
        if (speechStopPromise) {
          await Promise.race([
            speechStopPromise,
            new Promise<void>((resolve) => setTimeout(resolve, 2200)),
          ]);
        } else {
          await new Promise<void>((resolve) => setTimeout(resolve, 800));
        }

        const browserTranscript = speechTranscriptRef.current.trim();
        if (browserTranscript.length > 1) {
          console.log("Using browser-native STT transcript:", browserTranscript);
          onTranscribed(browserTranscript, language);
          speechTranscriptRef.current = "";
          speechErrorRef.current = null;
          return;
        }

        if (speechErrorRef.current === "no-speech") {
          console.log(
            "SpeechRecognition returned no-speech; trying backend audio fallback"
          );
        }
      }

      const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
      const blob = new Blob(audioChunksRef.current, { type: mimeType });

      console.log(`Final blob: ${blob.size} bytes, type: ${blob.type}`);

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
    isDisabled,
    isProcessing,
    language,
    getSpeechRecognitionCtor,
    mapSpeechLanguage,
    mediaRecorderRef,
    onTranscribed,
    startRecording,
    stopRecording,
    transcribeRecording,
    voiceState,
  ]);

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={handleClick}
        disabled={isDisabled || isProcessing}
        className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-all ${
          voiceState === "idle"
            ? "bg-primary-pale text-primary-dark hover:bg-primary-light hover:text-white active:scale-95"
            : voiceState === "recording"
            ? "bg-red-500 text-white"
            : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`}
        aria-label={
          voiceState === "idle"
            ? "Start recording"
            : voiceState === "recording"
            ? "Stop recording"
            : "Processing"
        }
      >
        {voiceState === "recording" && (
          <span className="absolute inset-0 rounded-full border-2 border-red-400 animate-pulse-ring" />
        )}
        {voiceState === "processing" ? (
          <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        ) : isRecording ? (
          <FaStop size={18} />
        ) : (
          <FaMicrophone size={20} />
        )}
      </button>

      <span className="text-xs text-gray-500">
        {voiceState === "idle"
          ? "बोलें / બોલો"
          : voiceState === "recording"
          ? "रोकें / અટકાવો"
          : "..."}
      </span>

      {error && (
        <span className="text-xs text-red-500 text-center max-w-[140px] leading-tight">
          {error}
        </span>
      )}
    </div>
  );
};

export default VoiceButton;
