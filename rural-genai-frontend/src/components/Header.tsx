import React, { useState, useEffect } from "react";
import { FaTrash, FaCog, FaArrowLeft, FaHome } from "react-icons/fa";
import { motion } from "framer-motion";
import { checkHealth } from "../utils/api";
import { cn } from "../utils/cn";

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
  isBusy
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(false);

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
          <p className="text-white font-semibold text-base leading-tight truncate">Gramin Sahayak</p>
          <p className="text-gold-400 text-2xs leading-tight truncate">ग्रामीण सहायक</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={onBack}
          disabled={!canGoBack || isBusy}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Back / पीछे"
        >
          <FaArrowLeft className="text-white/85 text-sm" />
        </button>

        <button
          onClick={onHome}
          disabled={!canGoHome || isBusy}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Home / होम"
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
            {isOnline ? "Live" : "Offline"}
          </span>
        </div>

        <motion.button
          animate={{ rotate: isSettingsOpen ? 45 : 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          onClick={onToggleSettings}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 active:bg-white/20 transition-colors"
          aria-label="Settings / सेटिंग"
        >
          <FaCog className={cn("text-base transition-colors", isSettingsOpen ? "text-gold-400" : "text-white/80")} />
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClearChat}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-red-500/20 active:bg-red-500/30 text-white/70 hover:text-red-300 transition-all"
          aria-label="Clear chat / चैट साफ करें"
        >
          <FaTrash className="text-sm" />
        </motion.button>
      </div>
    </header>
  );
};

export default Header;
