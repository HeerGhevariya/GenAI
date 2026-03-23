import React from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";

const TypingIndicator: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="flex items-end gap-2 px-2 mb-1">
    <div
      className="w-8 h-8 rounded-full bg-primary-800
                 flex items-center justify-center
                 flex-shrink-0 text-sm shadow-sm"
    >
      🌾
    </div>
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-[4px_20px_20px_20px] px-4 py-3
                 flex items-center gap-1"
      style={{
        border: "1px solid #e8f5e9",
        boxShadow: "0 1px 8px rgba(0,0,0,0.07)"
      }}
    >
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.18,
            ease: "easeInOut"
          }}
          className="w-2 h-2 bg-primary-400 rounded-full"
        />
      ))}
      <span className="text-xs text-gray-400 ml-1">{t("typing.thinking")}</span>
    </motion.div>
    </div>
  );
};

export default React.memo(TypingIndicator);
