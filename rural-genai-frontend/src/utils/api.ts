import axios from "axios";
import i18next from "i18next";
import { API_BASE_URL } from "../config";
import type {
  ChatResponse,
  ImageAnalysisResponse,
  LanguageCode,
  VoiceTranscribeResponse,
  HistoryMessage,
  HealthResponse,
  SessionPreview,
} from "../types";

const GRAMIN_SESSIONS_KEY = "gramin_sessions";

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
          new Error(i18next.t("error.timeout"))
        );
      }

      const message =
        (error.response?.data as Record<string, string> | undefined)?.detail ??
        (error.response?.status === 503
          ? i18next.t("error.serviceUnavailable")
          : undefined) ??
        error.message ??
        i18next.t("error.serverDown");
      return Promise.reject(new Error(message));
    }
    return Promise.reject(
      new Error(i18next.t("error.unknown"))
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
      : new Error(i18next.t("error.sendMessageFailed"));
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
      : new Error(i18next.t("error.voiceRecognitionFailed"));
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
      : new Error(i18next.t("error.voicePlaybackFailed"));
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
      : new Error(i18next.t("error.historyLoadFailed"));
  }
}

export async function clearHistory(sessionId: string): Promise<void> {
  try {
    await apiClient.delete(`/history/${sessionId}`);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(i18next.t("error.clearHistoryFailed"));
  }
}

export function getAllSessions(): SessionPreview[] {
  const raw = localStorage.getItem(GRAMIN_SESSIONS_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as SessionPreview[];
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((item) => Boolean(item?.sessionId))
      .map((item) => ({
        sessionId: item.sessionId,
        title: item.title || "New Conversation / नई बातचीत",
        domain: item.domain || "general",
        timestamp: item.timestamp || new Date(0).toISOString(),
        messageCount: Number.isFinite(item.messageCount) ? item.messageCount : 0,
        isActive: Boolean(item.isActive),
      }))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);
  } catch {
    return [];
  }
}

export async function deleteSession(sessionId: string): Promise<void> {
  try {
    await apiClient.delete(`/history/${sessionId}`);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(i18next.t("error.clearHistoryFailed"));
  }
}

export async function getSessionPreview(sessionId: string): Promise<HistoryMessage | null> {
  try {
    const response = await apiClient.get<HistoryMessage[]>(`/history/${sessionId}`, {
      params: { limit: 1 },
    });
    const first = response.data[0];
    return first ?? null;
  } catch {
    return null;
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
      : new Error(i18next.t("whatsapp.sendFailed"));
  }
}

export async function checkHealth(): Promise<HealthResponse> {
  try {
    const response = await apiClient.get<HealthResponse>("/");
    return response.data;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(i18next.t("error.serverDown"));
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
      : new Error(i18next.t("error.imageAnalyzeFailed"));
  }
}
