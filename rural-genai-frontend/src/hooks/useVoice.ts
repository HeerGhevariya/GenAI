import { useState, useRef, useCallback } from "react";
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
      if (MediaRecorder.isTypeSupported(type)) {
        console.log(`Using MIME type: ${type}`);
        return type;
      }
    }
    console.log("Using default MIME type");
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
          noiseSuppression: false,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const [audioTrack] = stream.getAudioTracks();
      if (audioTrack) {
        console.log("Input device label:", audioTrack.label);
        console.log("Track settings:", audioTrack.getSettings());
      }

      const mimeType = getBestMimeType();
      const options: MediaRecorderOptions = mimeType
        ? { mimeType, audioBitsPerSecond: 192000 }
        : { audioBitsPerSecond: 192000 };

      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event: BlobEvent): void => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
          console.log(`Audio chunk: ${event.data.size} bytes`);
        }
      };

      mediaRecorder.onerror = (event: Event): void => {
        console.error("MediaRecorder error:", event);
        setError("रिकॉर्डिंग में समस्या। / રેકોર્ડિંગમાં સમસ્યા। / Recording error. Please try again.");
        setIsRecording(false);
        setVoiceState("idle");
      };

      mediaRecorder.start(1000);
      setIsRecording(true);
      setVoiceState("recording");
      console.log("Recording started");
    } catch (err: unknown) {
      console.error("getUserMedia error:", err);

      if (err instanceof Error) {
        if (
          err.name === "NotAllowedError" ||
          err.name === "PermissionDeniedError"
        ) {
          setError(
            "माइक की अनुमति नहीं मिली। / માઇક્રોફોનની પરવાનગી મળી નથી। / Microphone permission denied. Please allow microphone access in browser settings."
          );
        } else if (err.name === "NotFoundError") {
          setError(
            "माइक नहीं मिला। / માઇક્રોફોન મળ્યો નથી। / Microphone not found. Please connect a microphone and try again."
          );
        } else {
          setError(`Microphone error: ${err.message}`);
        }
      }
      setIsRecording(false);
      setVoiceState("idle");
    }
  }, []);

  const stopRecording = useCallback((): void => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      console.log("Recording stopped");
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

      console.log(`Transcribing blob: ${blob.size} bytes, type: ${blob.type}`);

      try {
        const result = await transcribeAudio(blob, language);
        console.log("Transcription result:", result);
        return result;
      } catch (err: unknown) {
        console.error("Transcription error:", err);

        let errorMsg =
          "आवाज पहचान विफल। / અવાજ ઓળખ નિષ્ફળ. / Voice recognition failed. Please try again.";

        if (err && typeof err === "object" && "response" in err) {
          const axiosErr = err as { response?: { data?: { detail?: string } } };
          errorMsg = axiosErr.response?.data?.detail ?? errorMsg;
        } else if (err instanceof Error) {
          errorMsg = err.message;
        }

        setError(errorMsg);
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
          setError("ऑडियो चलाने में समस्या। / ઓડિયો ચલાવવામાં સમસ્યા. / Audio playback failed.");
        };
      } catch (err: unknown) {
        console.error("TTS error:", err);
        setIsSpeaking(false);
        setError("टेक्स्ट-टू-स्पीच विफल। / ટેક્સ્ટ-ટુ-સ્પીચ નિષ્ફળ. / Text-to-speech failed. Please try again.");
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
