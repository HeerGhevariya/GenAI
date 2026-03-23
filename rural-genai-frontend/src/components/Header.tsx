import React, { useState, useEffect, useMemo, useRef } from "react";
import { FaTrash, FaCog, FaArrowLeft, FaHome, FaChevronDown, FaCheck, FaHistory } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import i18n, { LANGUAGE_STORAGE_KEY } from "../i18n";
import { checkHealth } from "../utils/api";
import { cn } from "../utils/cn";
import type { LanguageCode } from "../types";

interface HeaderProps {
  onBack: () => void;
  onHome: () => void;
  onClearChat: () => void;
  onToggleSettings: () => void;
  onToggleHistory?: () => void;
  isSettingsOpen: boolean;
  isHistoryOpen?: boolean;
  canGoBack: boolean;
  canGoHome: boolean;
  isBusy: boolean;
}

const Header: React.FC<HeaderProps> = ({
  onBack,
  onHome,
  onClearChat,
  onToggleSettings,
  onToggleHistory,
  isSettingsOpen,
  isHistoryOpen = false,
  canGoBack,
  canGoHome,
  isBusy
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  const languageOptions = useMemo(
    () => [
      { code: "en", short: "EN", flag: "EN" },
      { code: "hi", short: "हिं", flag: "🇮🇳" },
      { code: "gu", short: "ગુ", flag: "ગુ" },
      { code: "hinglish", short: "Hi", flag: "🗣" }
    ] as const,
    []
  );

  const selectedLanguage = (i18n.language || "en") as LanguageCode;
  const selectedOption =
    languageOptions.find((item) => item.code === selectedLanguage) ?? languageOptions[0];

  useEffect(() => {
    const check = () => {
      checkHealth()
        .then(() => setIsOnline(true))
        .catch(() => setIsOnline(false));
    };

    check();
    const intervalId = setInterval(check, 10000);

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsLanguageOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleLanguageSelect = (code: LanguageCode): void => {
    if (code === "auto" || code === selectedLanguage) {
      setIsLanguageOpen(false);
      return;
    }

    localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    void i18n.changeLanguage(code);
    toast.success(t("header.languageChanged", { language: t(`language.${code}`) }));
    setIsLanguageOpen(false);
  };

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 h-16 w-full flex items-center justify-between px-3 bg-green-header shadow-md border-b"
      style={{ borderBottomColor: "rgba(255,255,255,0.08)" }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <motion.span
          animate={{ rotate: [0, -5, 5, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="text-xl"
        >
          🌾
        </motion.span>
        <div className="min-w-0">
          <p className="text-white font-semibold text-base leading-tight truncate">{t("header.appName")}</p>
          <p className="text-gold-400 text-2xs leading-tight truncate">{t("header.subtitle")}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={onBack}
          disabled={!canGoBack || isBusy}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={t("header.backAria")}
        >
          <FaArrowLeft className="text-white/85 text-sm" />
        </button>

        <button
          onClick={onHome}
          disabled={!canGoHome || isBusy}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={t("header.homeAria")}
        >
          <FaHome className="text-white/85 text-sm" />
        </button>

        <div className="flex items-center gap-1.5 px-2">
          <motion.div
            animate={{ scale: isOnline ? [1, 1.2, 1] : 1 }}
            transition={{ repeat: Infinity, duration: 2 }}
            className={cn("w-2 h-2 rounded-full", isOnline ? "bg-green-400" : "bg-red-400")}
          />
          <span className={cn("text-2xs font-medium", isOnline ? "text-green-400" : "text-red-400")}>
            {isOnline ? t("header.live") : t("header.offline")}
          </span>
        </div>

        <div ref={containerRef} className="relative">
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setIsLanguageOpen((prev) => !prev)}
            className="h-8 px-3 rounded-full border border-white/45 bg-white/10 backdrop-blur-sm text-white text-xs font-medium flex items-center gap-1.5"
            aria-label={t("language.selectorAria")}
          >
            <span>{selectedOption.flag}</span>
            <span>{t(`language.${selectedOption.code}`)}</span>
            <motion.span animate={{ rotate: isLanguageOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <FaChevronDown className="text-[10px]" />
            </motion.span>
          </motion.button>

          <AnimatePresence>
            {isLanguageOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/40 bg-white/95 backdrop-blur-md shadow-xl p-1.5"
              >
                {languageOptions.map((option) => {
                  const isSelected = selectedLanguage === option.code;
                  return (
                    <button
                      key={option.code}
                      onClick={() => handleLanguageSelect(option.code)}
                      className={cn(
                        "w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition-colors",
                        isSelected ? "bg-green-50" : "hover:bg-gray-50"
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-sm">{option.flag}</span>
                        <span className="text-sm text-gray-800 truncate">{t(`language.${option.code}`)}</span>
                        <span className="text-xs text-gray-500 truncate">{t(`language.native_${option.code}`)}</span>
                      </span>
                      {isSelected && <FaCheck className="text-green-600 text-xs flex-shrink-0" />}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <motion.button
          animate={{ rotate: isSettingsOpen ? 45 : 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          onClick={onToggleSettings}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors"
          aria-label={t("header.settingsAria")}
        >
          <FaCog className={cn("text-base transition-colors", isSettingsOpen ? "text-gold-400" : "text-white/80")} />
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={onToggleHistory}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors"
          aria-label="History / इतिहास"
        >
          <FaHistory className={cn("text-sm transition-colors", isHistoryOpen ? "text-gold-400" : "text-white/80")} />
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClearChat}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-red-500/20 active:bg-red-500/30 text-white/70 hover:text-red-300 transition-all"
          aria-label={t("header.clearAria")}
        >
          <FaTrash className="text-sm" />
        </motion.button>
      </div>
    </header>
  );
};

export default Header;
