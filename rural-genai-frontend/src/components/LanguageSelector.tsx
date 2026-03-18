import React from "react";
import { LANGUAGES } from "../config";
import type { LanguageCode } from "../types";

interface LanguageSelectorProps {
  selectedLanguage: LanguageCode;
  onChange: (code: LanguageCode) => void;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ selectedLanguage, onChange }) => {
  return (
    <div>
      <p className="text-sm text-gray-600 mb-1.5 font-medium">भाषा चुनें / Language:</p>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
        {LANGUAGES.map((lang) => (
          <button
            key={lang.code}
            onClick={() => onChange(lang.code)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
              selectedLanguage === lang.code
                ? "bg-primary-dark text-white shadow-sm"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200 active:bg-gray-300"
            }`}
          >
            <span>{lang.flag}</span>
            <span>{lang.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default LanguageSelector;
