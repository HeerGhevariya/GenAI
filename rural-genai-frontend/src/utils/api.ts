import axios from "axios";
import { API_BASE_URL } from "../config";
import type {
  ChatResponse,
  ImageAnalysisResponse,
  LanguageCode,
  VoiceTranscribeResponse,
  HistoryMessage,
  HealthResponse,
} from "../types";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNABORTED") {
        return Promise.reject(
          new Error(
            "सर्वर से जवाब आने में ज़्यादा समय लग रहा है। कृपया दोबारा प्रयास करें। / Server response timed out. Please try again."
          )
        );
      }

      const message =
        (error.response?.data as Record<string, string> | undefined)?.detail ??
        (error.response?.status === 503
          ? "सेवा अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें। / Service is temporarily unavailable."
          : undefined) ??
        error.message ??
        "सर्वर से कनेक्ट नहीं हो पा रहा। / Cannot connect to server.";
      return Promise.reject(new Error(message));
    }
    return Promise.reject(
      new Error("अज्ञात त्रुटि। / An unknown error occurred.")
    );
  }
);

export async function sendMessage(
  message: string,
  sessionId: string,
  language: LanguageCode,
  location: string
): Promise<ChatResponse> {
  try {
    const response = await apiClient.post<ChatResponse>(
      "/chat/",
      {
        message,
        session_id: sessionId,
        language,
        location,
      },
      {
        timeout: 90000,
      }
    );
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(
          "संदेश भेजने में त्रुटि। / Failed to send message."
        );
  }
}

export async function transcribeAudio(
  audioBlob: Blob,
  language: LanguageCode = "hi"
): Promise<VoiceTranscribeResponse> {
  try {
    const formData = new FormData();

    const extension = audioBlob.type.includes("ogg")
      ? "ogg"
      : audioBlob.type.includes("mp4")
      ? "mp4"
      : "webm";

    const audioFile = new File([audioBlob], `recording.${extension}`, {
      type: audioBlob.type || "audio/webm",
    });

    formData.append("file", audioFile);
    formData.append("language", language);

    console.log(
      `Sending audio: ${audioFile.size} bytes, type: ${audioFile.type}, language: ${language}`
    );

    const response = await apiClient.post<VoiceTranscribeResponse>(
      "/voice/transcribe",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      }
    );
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(
          "आवाज़ पहचान विफल। / Voice recognition failed."
        );
  }
}

export async function speakText(
  text: string,
  language: LanguageCode
): Promise<Blob> {
  try {
    const response = await apiClient.post(
      "/voice/speak",
      null,
      {
        params: { text, language },
        responseType: "blob",
      }
    );
    return response.data as Blob;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("आवाज़ चलाने में त्रुटि। / Failed to play audio.");
  }
}

export async function getChatHistory(
  sessionId: string
): Promise<HistoryMessage[]> {
  try {
    const response = await apiClient.get<HistoryMessage[]>(
      `/history/${sessionId}`
    );
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(
          "चैट इतिहास प्राप्त करने में त्रुटि। / Failed to load chat history."
        );
  }
}

export async function clearHistory(sessionId: string): Promise<void> {
  try {
    await apiClient.delete(`/history/${sessionId}`);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(
          "चैट साफ करने में त्रुटि। / Failed to clear chat history."
        );
  }
}

export async function sendWhatsAppMessage(
  to: string,
  text: string
): Promise<any> {
  try {
    const response = await apiClient.post("/whatsapp/send", {
      to,
      text,
    });
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("व्हाट्सएप भेजने में त्रुटि। / Failed to send WhatsApp message.");
  }
}

export async function checkHealth(): Promise<HealthResponse> {
  try {
    const response = await apiClient.get<HealthResponse>("/");
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("सर्वर ऑफलाइन है। / Server is offline.");
  }
}

export async function analyzeImage(
  file: File,
  sessionId: string,
  language: LanguageCode,
  location: string,
  question: string
): Promise<ImageAnalysisResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("session_id", sessionId);
  formData.append("language", language);
  formData.append("location", location);
  formData.append("question", question);

  try {
    const response = await apiClient.post<ImageAnalysisResponse>(
      "/image/analyze-image",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 90000,
      }
    );
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("तस्वीर भेजने में त्रुटि। / Failed to analyze image.");
  }
}
