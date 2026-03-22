import React, { useRef, useState } from "react";
import { FaCamera } from "react-icons/fa";
import * as Dialog from "@radix-ui/react-dialog";
import * as Progress from "@radix-ui/react-progress";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import type { DomainType, LanguageCode } from "../types";
import { analyzeImage } from "../utils/api";
import { cn } from "../utils/cn";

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
  isDisabled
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
    if (!file) {
      return;
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("केवल JPEG, PNG, WEBP फ़ाइलें अपलोड करें।");
      return;
    }

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_SIZE_MB) {
      toast.error(`फ़ाइल बहुत बड़ी है (${sizeMB.toFixed(1)}MB)। अधिकतम ${MAX_SIZE_MB}MB।`);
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
    if (!selectedFile || !previewUrl) {
      return;
    }

    setUploadState("uploading");

    try {
      setUploadState("analyzing");

      const result = await analyzeImage(selectedFile, sessionId, language, location, question);
      onAnalysisComplete(result.reply, result.language, result.domain, previewUrl);
      toast.success("तस्वीर का विश्लेषण हो गया! ✅");
      handleClose();
    } catch (err: unknown) {
      let errorDetail = "";

      if (err && typeof err === "object" && "response" in err) {
        const axiosErr = err as {
          response?: { data?: { detail?: string }; status?: number };
        };
        errorDetail = axiosErr.response?.data?.detail ?? "";
      } else if (err instanceof Error) {
        errorDetail = err.message;
      }

      const fallbackMessages: Record<string, string> = {
        hi: `तस्वीर विश्लेषण विफल: ${errorDetail || "कृपया दोबारा प्रयास करें।"}`,
        gu: `છબી વિશ્લેષણ નિષ્ફળ: ${errorDetail || "ફરી પ્રયાસ કરો."}`,
        en: `Image analysis failed: ${errorDetail || "Please try again."}`,
        hinglish: `Image analyze nahi ho payi: ${errorDetail || "Dobara try karein."}`
      };

      toast.error(fallbackMessages[language] ?? fallbackMessages.hi);
      setUploadState("preview");
    }
  };

  const handleClose = (): void => {
    if (isAnalyzing) {
      return;
    }
    setShowModal(false);
    setPreviewUrl(null);
    setSelectedFile(null);
    setQuestion("");
    setUploadState("idle");
  };

  const isAnalyzing = uploadState === "uploading" || uploadState === "analyzing";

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

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => fileInputRef.current?.click()}
        disabled={isDisabled || isAnalyzing}
        className="flex flex-col items-center gap-0.5"
      >
        <div
          className={cn(
            "w-12 h-12 rounded-full border-2",
            "flex items-center justify-center transition-all",
            isAnalyzing
              ? "bg-gold-50 border-gold-200"
              : "bg-gold-50 border-gold-200 hover:bg-gold-100"
          )}
        >
          {isAnalyzing ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="w-5 h-5 border-2 border-gold-200 border-t-gold-500 rounded-full"
            />
          ) : (
            <FaCamera className="text-gold-500 text-lg" />
          )}
        </div>
        <span className="text-2xs text-gold-500 font-medium">{isAnalyzing ? "..." : "फोटो"}</span>
      </motion.button>

      <Dialog.Root open={showModal} onOpenChange={(open) => (!open ? handleClose() : setShowModal(true))}>
        <Dialog.Portal>
          <Dialog.Overlay
            className="fixed inset-0 z-50"
            style={{ background: "rgba(0,0,0,0.65)" }}
            onClick={isAnalyzing ? undefined : handleClose}
          />
          <Dialog.Content
            className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-[24px_24px_0_0] max-h-[88vh] overflow-y-auto"
            style={{ boxShadow: "0 -8px 32px rgba(0,0,0,0.18)" }}
            asChild
          >
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.34, 1.56, 0.64, 1] }}
            >
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 bg-gray-200 rounded-full" />
              </div>

              <div className="px-5 pb-8 space-y-4">
                <div className="flex items-center justify-between py-1">
                  <Dialog.Title className="text-lg font-semibold text-gray-800">📷 तस्वीर भेजें</Dialog.Title>
                  {!isAnalyzing && (
                    <Dialog.Close asChild>
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200"
                      >
                        ✕
                      </motion.button>
                    </Dialog.Close>
                  )}
                </div>

                {previewUrl && (
                  <motion.img
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    src={previewUrl}
                    alt="Preview"
                    className="w-full max-h-56 object-contain rounded-xl border border-gray-100 bg-gray-50"
                  />
                )}

                <div>
                  <label className="block text-sm text-gray-500 mb-1.5">सवाल पूछें (ज़रूरी नहीं)</label>
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="जैसे: इस फसल में क्या बीमारी है?"
                    disabled={isAnalyzing}
                    className="w-full border-[1.5px] border-gray-200 rounded-xl px-4 py-3 text-sm input-focus disabled:opacity-50"
                  />
                </div>

                <AnimatePresence>
                  {isAnalyzing && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                      <Progress.Root className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <Progress.Indicator
                          className="h-full rounded-full bg-green-gradient"
                          style={{
                            animation: "shimmer 1.5s infinite linear",
                            width: "60%",
                            backgroundSize: "200% 100%"
                          }}
                        />
                      </Progress.Root>
                      <p className="text-sm text-primary-600 text-center mt-2">
                        {uploadState === "uploading" ? "तस्वीर भेजी जा रही है..." : "AI विश्लेषण कर रहा है..."}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex gap-3">
                  <button
                    onClick={handleClose}
                    disabled={isAnalyzing}
                    className="btn-ghost flex-1 h-12 text-sm disabled:opacity-50"
                  >
                    रद्द करें
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void handleSubmit()}
                    disabled={isAnalyzing}
                    className="btn-primary flex-[2] h-12 text-sm"
                  >
                    {isAnalyzing ? "विश्लेषण..." : "भेजें →"}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};

export default ImageUploadButton;
