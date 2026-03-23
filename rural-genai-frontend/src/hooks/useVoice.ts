import { useState, useRef, useCallback } from "react";
import i18next from "i18next";
import { transcribeAudio, speakText as apiSpeakText } from "../utils/api";
import { playAudioBlob } from "../utils/helpers";
import type {
  UseVoiceReturn,
  VoiceTranscribeResponse,
  LanguageCode,
} from "../types";

type VoiceState = "idle" | "recording" | "processing";

const useVoice = (): UseVoiceReturn => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  const getBestMimeType = (): string => {
    const types = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/ogg",
      "audio/mp4",
    ];

    for (const type of types) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return "";
  };

  const startRecording = useCallback(async (): Promise<void> => {
    setError(null);
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 48000 },
          sampleSize: { ideal: 16 },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const mimeType = getBestMimeType();
      const options: MediaRecorderOptions = mimeType
        ? { mimeType, audioBitsPerSecond: 192000 }
        : { audioBitsPerSecond: 192000 };

      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent): void => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (): void => {
        setError(i18next.t("error.recordingError"));
        setIsRecording(false);
        setVoiceState("idle");
      };

      recorder.start(1000);
      setIsRecording(true);
      setVoiceState("recording");
    } catch (err: unknown) {
      if (err instanceof Error) {
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setError(i18next.t("error.microphonePermissionDenied"));
        } else if (err.name === "NotFoundError") {
          setError(i18next.t("error.microphoneNotFound"));
        } else {
          setError(err.message || i18next.t("error.recordingError"));
        }
      } else {
        setError(i18next.t("error.recordingError"));
      }
      setIsRecording(false);
      setVoiceState("idle");
    }
  }, []);

  const stopRecording = useCallback((): void => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setIsRecording(false);
    setVoiceState("idle");
  }, []);

  const transcribeRecording = useCallback(
    async (
      blob: Blob,
      language: LanguageCode = "hi"
    ): Promise<VoiceTranscribeResponse | null> => {
      setIsProcessing(true);
      setVoiceState("processing");
      setError(null);

      try {
        return await transcribeAudio(blob, language);
      } catch (err: unknown) {
        let message = i18next.t("error.voiceRecognitionFailed");
        if (err instanceof Error && err.message) {
          message = err.message;
        }
        setError(message);
        return null;
      } finally {
        setIsProcessing(false);
        setVoiceState("idle");
      }
    },
    []
  );

  const speakText = useCallback(
    async (text: string, language: LanguageCode): Promise<void> => {
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }

      setIsSpeaking(true);
      setError(null);

      try {
        const blob = await apiSpeakText(text, language);
        const audio = playAudioBlob(blob);
        currentAudioRef.current = audio;

        audio.onended = (): void => {
          setIsSpeaking(false);
          currentAudioRef.current = null;
        };

        audio.onerror = (): void => {
          setIsSpeaking(false);
          currentAudioRef.current = null;
          setError(i18next.t("error.voicePlaybackFailed"));
        };
      } catch {
        setIsSpeaking(false);
        setError(i18next.t("error.ttsFailed"));
      }
    },
    []
  );

  const stopSpeaking = useCallback((): void => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  return {
    isRecording,
    isProcessing,
    isSpeaking,
    error,
    startRecording,
    stopRecording,
    transcribeRecording,
    speakText,
    stopSpeaking,
    mediaRecorderRef,
    audioChunksRef,
    voiceState,
  };
};

export { useVoice };
export default useVoice;
