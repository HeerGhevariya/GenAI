import type { MutableRefObject } from "react";

export type Role = "user" | "assistant" | "error";

export type LanguageCode = "auto" | "hi" | "gu" | "en" | "hinglish";

export type DomainType = "agriculture" | "banking" | "government" | "general";

export interface Language {
  code: LanguageCode;
  label: string;
  flag: string;
}

export interface Domain {
  label: string;
  icon: string;
  color: "green" | "blue" | "orange" | "gray";
}

export interface QuickPrompt {
  text: string;
  label: string;
  domain: DomainType;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  originalContent?: string;
  displayContent?: string;
  timestamp: string;
  language: LanguageCode | null;
  domain: DomainType | null;
  imagePreviewUrl?: string;
  isImageMessage?: boolean;
}

export interface ChatRequest {
  message: string;
  session_id: string;
  language: LanguageCode;
  location: string;
}

export interface ChatResponse {
  reply: string;
  language: LanguageCode;
  domain: DomainType;
  session_id: string;
}

export interface ImageAnalysisResponse {
  reply: string;
  language: LanguageCode;
  domain: DomainType;
  session_id: string;
  image_analyzed: boolean;
  filename: string;
}

export type ImageUploadState = "idle" | "uploading" | "analyzing" | "done" | "error";

export interface ImageMessage extends Message {
  imagePreviewUrl?: string;
  isImageMessage: boolean;
}

export interface VoiceTranscribeResponse {
  transcribed_text: string;
  language: LanguageCode;
}

export interface TTSRequest {
  text: string;
  language: LanguageCode;
}

export interface HistoryMessage {
  role: Role;
  content: string;
  language: LanguageCode;
  domain: DomainType;
  timestamp: string;
}

export interface HealthResponse {
  status: string;
  message: string;
}

export interface SessionPreview {
  sessionId: string;
  title: string;
  domain: DomainType;
  timestamp: string;
  messageCount: number;
  isActive: boolean;
}

export interface ConversationSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSession: (sessionId: string) => Promise<void> | void;
  currentSessionId: string;
  onNewConversation: () => void;
}

export interface UseChatReturn {
  messages: Message[];
  isLoading: boolean;
  sessionId: string;
  language: LanguageCode;
  location: string;
  error: string | null;
  sendMessage: (text: string) => Promise<void>;
  sendImageAnalysis: (
    reply: string,
    language: LanguageCode,
    domain: DomainType,
    imagePreviewUrl: string
  ) => void;
  addErrorMessage: (message: string) => void;
  goBack: () => void;
  clearChat: () => Promise<void>;
  setSessionId: (sessionId: string) => void;
  setMessages: (messages: Message[]) => void;
  setLanguage: (code: LanguageCode) => void;
  setLocation: (loc: string) => void;
}

export interface UseVoiceReturn {
  isRecording: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  transcribeRecording: (
    blob: Blob,
    language?: LanguageCode
  ) => Promise<VoiceTranscribeResponse | null>;
  speakText: (text: string, language: LanguageCode) => Promise<void>;
  stopSpeaking: () => void;
  mediaRecorderRef: MutableRefObject<MediaRecorder | null>;
  audioChunksRef: MutableRefObject<Blob[]>;
  voiceState: "idle" | "recording" | "processing";
}
