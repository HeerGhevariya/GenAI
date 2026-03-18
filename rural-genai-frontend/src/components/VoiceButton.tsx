import React, { useCallback, useRef } from "react";
import { FaMicrophone, FaStop } from "react-icons/fa";
import { useVoice } from "../hooks/useVoice";
import type { LanguageCode } from "../types";

type VoiceState = "idle" | "recording" | "processing";

interface VoiceButtonProps {
  onTranscribed: (text: string, language: LanguageCode) => void;
  isDisabled: boolean;
}

const VoiceButton: React.FC<VoiceButtonProps> = ({ onTranscribed, isDisabled }) => {
  const {
    isRecording,
    isProcessing,
    startRecording,
    stopRecording,
    transcribeRecording,
    error,
  } = useVoice();

  const chunksRef = useRef<Blob[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const voiceState: VoiceState = isProcessing
    ? "processing"
    : isRecording
    ? "recording"
    : "idle";

  const handleClick = useCallback(async (): Promise<void> => {
    if (isDisabled || isProcessing) return;

    if (!isRecording) {
      // Start recording — also capture our own chunks for transcription
      chunksRef.current = [];
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (e: BlobEvent): void => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.start();
      } catch {
        // useVoice will handle error display
      }
      await startRecording();
    } else {
      // Stop recording & transcribe
      stopRecording();
      if (recorderRef.current && recorderRef.current.state === "recording") {
        recorderRef.current.stop();
        recorderRef.current.stream.getTracks().forEach((t) => t.stop());
      }
      // Wait a tiny bit for chunks to finalize
      await new Promise<void>((r) => setTimeout(r, 300));
      if (chunksRef.current.length > 0) {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const result = await transcribeRecording(blob);
        if (result) {
          onTranscribed(result.transcribed_text, result.language);
        }
      }
    }
  }, [isDisabled, isProcessing, isRecording, startRecording, stopRecording, transcribeRecording, onTranscribed]);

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
        ) : voiceState === "recording" ? (
          <FaStop size={18} />
        ) : (
          <FaMicrophone size={20} />
        )}
      </button>
      <span className="text-xs text-gray-500">
        {voiceState === "idle"
          ? "बोलें"
          : voiceState === "recording"
          ? "रोकें"
          : "..."}
      </span>
      {error && (
        <span className="text-xs text-red-500 text-center max-w-[100px] leading-tight">
          {error}
        </span>
      )}
    </div>
  );
};

export default VoiceButton;
