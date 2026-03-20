import React, { useRef, useState } from "react";
import { FaCamera, FaSpinner, FaTimes } from "react-icons/fa";

import type { DomainType, LanguageCode } from "../types";
import { analyzeImage } from "../utils/api";

interface ImageUploadButtonProps {
  sessionId: string;
  language: LanguageCode;
  location: string;
  onAnalysisComplete: (
    reply: string,
    language: LanguageCode,
    domain: DomainType,
    imagePreviewUrl: string
  ) => void;
  onError: (message: string) => void;
  isDisabled: boolean;
}

type UploadState = "idle" | "preview" | "uploading" | "analyzing";

const ImageUploadButton: React.FC<ImageUploadButtonProps> = ({
  sessionId,
  language,
  location,
  onAnalysisComplete,
  onError,
  isDisabled,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [question, setQuestion] = useState<string>("");
  const [showModal, setShowModal] = useState<boolean>(false);

  const ALLOWED_TYPES: string[] = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  const MAX_SIZE_MB = 10;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      onError("केवल JPEG, PNG, WEBP फ़ाइलें अपलोड करें। / Only JPEG, PNG, WEBP files allowed.");
      return;
    }

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_SIZE_MB) {
      onError(
        `फ़ाइल बहुत बड़ी है (${sizeMB.toFixed(1)}MB)। अधिकतम ${MAX_SIZE_MB}MB। / File too large (${sizeMB.toFixed(1)}MB). Max ${MAX_SIZE_MB}MB.`
      );
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setSelectedFile(file);
    setShowModal(true);
    setUploadState("preview");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (): Promise<void> => {
    if (!selectedFile || !previewUrl) return;

    setUploadState("uploading");

    try {
      setUploadState("analyzing");

      const result = await analyzeImage(selectedFile, sessionId, language, location, question);

      onAnalysisComplete(result.reply, result.language, result.domain, previewUrl);

      handleClose();
    } catch (err: unknown) {
      let errorDetail = "";

      if (err && typeof err === "object" && "response" in err) {
        const axiosErr = err as {
          response?: { data?: { detail?: string }; status?: number };
        };
        errorDetail = axiosErr.response?.data?.detail ?? "";
        console.error("❌ Image upload error:", axiosErr.response?.status, errorDetail);
      } else if (err instanceof Error) {
        errorDetail = err.message;
        console.error("❌ Image upload error:", errorDetail);
      }

      const fallbackMessages: Record<string, string> = {
        hi: `तस्वीर विश्लेषण विफल: ${errorDetail || "कृपया दोबारा प्रयास करें।"}`,
        gu: `છબી વિશ્લેષણ નિષ્ફળ: ${errorDetail || "ફરી પ્રયાસ કરો."}`,
        en: `Image analysis failed: ${errorDetail || "Please try again."}`,
        hinglish: `Image analyze nahi ho payi: ${errorDetail || "Dobara try karein."}`,
      };

      onError(fallbackMessages[language] ?? fallbackMessages["hi"]);
      setUploadState("preview");
    }
  };

  const handleClose = (): void => {
    setShowModal(false);
    setPreviewUrl(null);
    setSelectedFile(null);
    setQuestion("");
    setUploadState("idle");
  };

  const isAnalyzing = uploadState === "uploading" || uploadState === "analyzing";

  const statusLabel: Record<UploadState, string> = {
    idle: "फोटो",
    preview: "फोटो",
    uploading: "भेज रहे हैं...",
    analyzing: "विश्लेषण...",
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        onChange={handleFileSelect}
        style={{ display: "none" }}
        aria-label="Upload image"
      />

      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={isDisabled || isAnalyzing}
        className={`
          flex flex-col items-center justify-center
          w-14 h-14 rounded-full
          transition-all duration-200
          ${
            isAnalyzing
              ? "bg-gray-200 cursor-not-allowed"
              : "bg-amber-100 hover:bg-amber-200 active:bg-amber-300 cursor-pointer"
          }
        `}
        title="तस्वीर अपलोड करें / Upload image"
      >
        {isAnalyzing ? (
          <FaSpinner className="text-gray-500 animate-spin" style={{ fontSize: 20 }} />
        ) : (
          <FaCamera className="text-amber-700" style={{ fontSize: 20 }} />
        )}
        <span className="text-xs mt-0.5 text-amber-800 font-medium">{statusLabel[uploadState]}</span>
      </button>

      {showModal && previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isAnalyzing) handleClose();
          }}
        >
          <div className="bg-white w-full max-w-lg rounded-t-2xl p-4 pb-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-gray-800">📷 तस्वीर भेजें / Send Image</h2>
              {!isAnalyzing && (
                <button onClick={handleClose} className="p-2 rounded-full hover:bg-gray-100">
                  <FaTimes className="text-gray-500" />
                </button>
              )}
            </div>

            <img
              src={previewUrl}
              alt="Preview"
              className="w-full max-h-64 object-contain rounded-xl border border-gray-200 bg-gray-50"
            />

            <div>
              <label className="block text-sm text-gray-600 mb-1">
                सवाल पूछें (ज़रूरी नहीं) / Ask a question (optional)
              </label>
              <input
                type="text"
                value={question}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuestion(e.target.value)}
                placeholder="जैसे: इस फसल में क्या बीमारी है? / What disease is this?"
                className="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-green-500"
                disabled={isAnalyzing}
              />
            </div>

            {isAnalyzing && (
              <div className="flex items-center gap-2 text-sm text-amber-700 bg-amber-50 rounded-xl px-3 py-2">
                <FaSpinner className="animate-spin flex-shrink-0" />
                <span>
                  {uploadState === "uploading"
                    ? "तस्वीर भेजी जा रही है... / Uploading image..."
                    : "AI विश्लेषण कर रहा है... / AI is analyzing..."}
                </span>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={handleClose}
                disabled={isAnalyzing}
                className="flex-1 py-3 rounded-xl border border-gray-300 text-gray-700 font-medium text-base hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50"
              >
                रद्द करें / Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={isAnalyzing}
                className="px-6 py-3 rounded-xl font-medium text-base text-white disabled:opacity-50"
                style={{
                  backgroundColor: isAnalyzing ? "#9CA3AF" : "#1a472a",
                  flex: 2,
                }}
              >
                {isAnalyzing ? "विश्लेषण हो रहा है..." : "भेजें / Send"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ImageUploadButton;
