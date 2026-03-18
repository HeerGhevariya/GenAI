import React, { useState, useEffect } from "react";
import { FaTrash, FaCog, FaArrowLeft, FaHome } from "react-icons/fa";
import { checkHealth } from "../utils/api";

interface HeaderProps {
  onBack: () => void;
  onHome: () => void;
  onClearChat: () => void;
  onToggleSettings: () => void;
  isSettingsOpen: boolean;
  canGoBack: boolean;
  canGoHome: boolean;
  isBusy: boolean;
}

const Header: React.FC<HeaderProps> = ({
  onBack,
  onHome,
  onClearChat,
  onToggleSettings,
  isSettingsOpen,
  canGoBack,
  canGoHome,
  isBusy,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(false);

  useEffect(() => {
    const check = () => {
      checkHealth()
        .then(() => setIsOnline(true))
        .catch(() => setIsOnline(false));
    };

    check(); // Initial check
    const intervalId = setInterval(check, 10000); // Poll every 10s

    return () => clearInterval(intervalId);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-primary-dark h-16 flex items-center justify-between px-4 shadow-lg">
      <div className="flex flex-col justify-center min-w-0">
        <h1 className="text-white font-bold text-lg leading-tight truncate">🌾 Gramin Sahayak</h1>
        <p className="text-green-300 text-xs leading-tight truncate">ग्रामीण सहायक — Rural Assistant</p>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="flex items-center gap-1 mr-1">
          <span className={`inline-block w-2 h-2 rounded-full ${isOnline ? "bg-green-400" : "bg-red-500"}`} />
          <span className="text-xs text-green-200">{isOnline ? "Live" : "Offline"}</span>
        </div>

        <button
          onClick={onBack}
          disabled={!canGoBack || isBusy}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-green-200 hover:bg-primary-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Go back"
          title="Previous"
        >
          <FaArrowLeft size={14} />
        </button>

        <button
          onClick={onHome}
          disabled={!canGoHome || isBusy}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-green-200 hover:bg-primary-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Go home"
          title="Home"
        >
          <FaHome size={14} />
        </button>

        <button
          onClick={onToggleSettings}
          className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
            isSettingsOpen ? "bg-primary-light text-white" : "text-green-200 hover:bg-primary-medium"
          }`}
          aria-label="Settings"
        >
          <FaCog size={16} />
        </button>

        <button
          onClick={onClearChat}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-green-200 hover:bg-red-600 hover:text-white transition-colors"
          aria-label="Clear chat"
        >
          <FaTrash size={14} />
        </button>
      </div>
    </header>
  );
};

export default Header;
