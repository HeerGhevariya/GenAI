import React from "react";
import { QUICK_PROMPTS, DOMAINS } from "../config";
import { getGreeting, getDomainBorderColor } from "../utils/helpers";
import type { DomainType } from "../types";

interface WelcomeScreenProps {
  onSelectPrompt: (text: string) => void;
}

const featureCards: { icon: string; title: string; subtitle: string; domain: DomainType }[] = [
  { icon: "🌱", title: "Krishi Sahayata", subtitle: "फसल, मौसम, बीमारी", domain: "agriculture" },
  { icon: "🏦", title: "Banking Suraksha", subtitle: "UPI, ATM, Fraud", domain: "banking" },
  { icon: "📋", title: "Sarkari Yojana", subtitle: "PM Kisan, Ration, Pension", domain: "government" },
];

const domainBgClasses: Record<DomainType, string> = {
  agriculture: "bg-green-50 border-green-200",
  banking: "bg-blue-50 border-blue-200",
  government: "bg-orange-50 border-orange-200",
  general: "bg-gray-50 border-gray-200",
};

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectPrompt }) => {
  return (
    <div className="flex flex-col items-center px-4 py-6 text-center">
      <div className="text-6xl mb-4">🌾</div>
      <h2 className="text-xl font-bold text-primary-dark mb-1">{getGreeting()}</h2>
      <h3 className="text-lg font-semibold text-primary-dark mb-1">मैं आपका सहायक हूँ</h3>
      <p className="text-base text-gray-500 mb-6">Namaste! I am your Rural Assistant</p>

      <div className="grid grid-cols-3 gap-2 w-full max-w-md mb-6">
        {featureCards.map((card) => (
          <div
            key={card.domain}
            className={`flex flex-col items-center p-3 rounded-xl border ${domainBgClasses[card.domain]}`}
          >
            <span className="text-2xl mb-1">{card.icon}</span>
            <p className="text-sm font-semibold text-gray-800">{card.title}</p>
            <p className="text-xs text-gray-500">{card.subtitle}</p>
          </div>
        ))}
      </div>

      <h4 className="text-base font-semibold text-gray-700 mb-3">जल्दी से पूछें:</h4>
      <div className="grid grid-cols-2 gap-2 w-full max-w-md">
        {QUICK_PROMPTS.map((prompt, index) => (
          <button
            key={index}
            onClick={() => onSelectPrompt(prompt.text)}
            className={`text-left p-3 rounded-xl border-2 transition-all hover:shadow-md active:scale-[0.98] ${getDomainBorderColor(prompt.domain)} bg-white`}
          >
            <span className="text-base mr-1">{DOMAINS[prompt.domain].icon}</span>
            <span className="text-sm font-medium text-gray-800">{prompt.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default WelcomeScreen;
