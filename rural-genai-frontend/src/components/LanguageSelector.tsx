import React from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../config";
import { cn } from "../utils/cn";
import type { LanguageCode } from "../types";

interface LanguageSelectorProps {
  selectedLanguage: LanguageCode;
  onChange: (code: LanguageCode) => void;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ selectedLanguage, onChange }) => {
  const { t } = useTranslation();

  const allowed = LANGUAGES.filter((lang) => lang.code !== "auto");

  return (
    <div className="px-4 py-3 bg-white border-b border-primary-50">
      <p className="text-xs text-gray-400 mb-2">जवाब की भाषा / Response Language</p>
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {allowed.map((lang) => (
          <motion.button
            key={lang.code}
            whileTap={{ scale: 0.94 }}
            onClick={() => onChange(lang.code)}
            className={cn(
              "flex-shrink-0 h-9 px-4 rounded-full",
              "text-sm font-medium transition-all duration-200",
              "whitespace-nowrap",
              selectedLanguage === lang.code
                ? "text-white shadow-md"
                : "bg-gray-100 border border-gray-200 text-gray-600"
            )}
            style={
              selectedLanguage === lang.code
                ? {
                    background: "linear-gradient(135deg, #1a4721, #3a9442)",
                    boxShadow: "0 2px 10px rgba(26,71,33,0.30)"
                  }
                : {}
            }
          >
            {lang.flag} {t(`language.${lang.code}`)}
          </motion.button>
        ))}
      </div>
    </div>
  );
};

export default LanguageSelector;
