import { useState, useRef, useCallback } from "react";
import { transcribeAudio, speakText as apiSpeakText } from "../utils/api";
import { playAudioBlob } from "../utils/helpers";
import type { LanguageCode, UseVoiceReturn, VoiceTranscribeResponse } from "../types";

export function useVoice(): UseVoiceReturn {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  const startRecording = useCallback(async (): Promise<void> => {
    try {
      setError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          "आपका ब्राउज़र वॉइस सपोर्ट नहीं करता। / Browser does not support voice."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event: BlobEvent): void => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      setError(
        "माइक की अनुमति नहीं मिली। कृपया ब्राउज़र सेटिंग में माइक चालू करें। / Microphone access denied. Please enable it in browser settings."
      );
      setIsRecording(false);
    }
  }, []);

  const stopRecording = useCallback((): void => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream
        .getTracks()
        .forEach((track) => track.stop());
      setIsRecording(false);
    }
  }, []);

  const transcribeRecording = useCallback(
    async (blob: Blob): Promise<VoiceTranscribeResponse | null> => {
      setIsProcessing(true);
      setError(null);
      try {
        const response = await transcribeAudio(blob);
        return response;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "आवाज़ पहचान विफल। / Voice recognition failed."
        );
        return null;
      } finally {
        setIsProcessing(false);
      }
    },
    []
  );

  const stopSpeaking = useCallback((): void => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    async (text: string, language: LanguageCode): Promise<void> => {
      try {
        stopSpeaking();
        const audioBlob = await apiSpeakText(text, language);
        const audioElement = playAudioBlob(audioBlob);
        currentAudioRef.current = audioElement;
        setIsSpeaking(true);

        audioElement.onended = (): void => {
          setIsSpeaking(false);
          currentAudioRef.current = null;
        };
      } catch {
        setError("आवाज़ चलाने में त्रुटि। / Failed to play audio.");
        setIsSpeaking(false);
      }
    },
    [stopSpeaking]
  );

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
  };
}
