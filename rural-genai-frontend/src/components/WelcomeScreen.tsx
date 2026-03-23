import React from "react";
import { motion } from "framer-motion";
import { useInView } from "react-intersection-observer";
import { useTranslation } from "react-i18next";
import { cn } from "../utils/cn";

interface WelcomeScreenProps {
  onSelectPrompt: (text: string) => void;
  onOpenPrices?: () => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.34, 1.56, 0.64, 1] as const
    }
  }
};

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectPrompt, onOpenPrices }) => {
  const { t } = useTranslation();
  const { ref } = useInView({
    triggerOnce: true,
    threshold: 0.1
  });

  const hour = new Date().getHours();
  const greetingKey =
    hour >= 6 && hour < 12
      ? "welcome.morning"
      : hour >= 12 && hour < 17
      ? "welcome.afternoon"
      : hour >= 17 && hour < 21
      ? "welcome.evening"
      : "welcome.night";

  const cards = [
    {
      bg: "bg-agri-gradient",
      icon: "🌾",
      title: t("cards.krishiTitle"),
      sub: t("cards.krishiSub"),
      subColor: "text-green-200"
    },
    {
      bg: "bg-bank-gradient",
      icon: "🏦",
      title: t("cards.bankingTitle"),
      sub: t("cards.bankingSub"),
      subColor: "text-blue-200"
    },
    {
      bg: "bg-govt-gradient",
      icon: "📋",
      title: t("cards.yojanaTitle"),
      sub: t("cards.yojanaSub"),
      subColor: "text-orange-200"
    },
    {
      bg: "",
      icon: "💹",
      title: "Mandi Prices",
      sub: "eNAM • AGMARKNET • Live",
      subColor: "text-amber-100"
    }
  ];

  const quickPrompts = [
    { text: t("quickask.prompt1Text"), label: t("quickask.prompt1Label"), domain: "agriculture" },
    { text: t("quickask.prompt2Text"), label: t("quickask.prompt2Label"), domain: "agriculture" },
    { text: t("quickask.prompt3Text"), label: t("quickask.prompt3Label"), domain: "banking" },
    { text: t("quickask.prompt4Text"), label: t("quickask.prompt4Label"), domain: "banking" },
    { text: t("quickask.prompt5Text"), label: t("quickask.prompt5Label"), domain: "government" },
    { text: t("quickask.prompt6Text"), label: t("quickask.prompt6Label"), domain: "government" },
    { text: t("quickask.prompt7Text"), label: t("quickask.prompt7Label"), domain: "government" },
    { text: t("quickask.prompt8Text"), label: t("quickask.prompt8Label"), domain: "banking" }
  ] as const;

  const domainIcons: Record<string, string> = {
    agriculture: "🌾",
    banking: "🏦",
    government: "📋",
    general: "💬"
  };

  return (
    <div ref={ref} className="h-full chat-scroll">
      <motion.div
        className="px-4 py-6 pb-28 flex flex-col gap-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={itemVariants} className="text-center pt-4">
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
            className="text-5xl mb-4"
          >
            🌾
          </motion.div>
          <h1 className="text-xl font-semibold text-primary-800 mb-1">{t(greetingKey)}</h1>
          <p className="text-sm text-gray-500">{t("welcome.subtitle")}</p>
          <div className="mt-3 mx-auto w-16 h-0.5 bg-primary-100 rounded-full" />
        </motion.div>

        <motion.div variants={itemVariants}>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory sm:overflow-visible sm:snap-none sm:justify-center">
            {cards.map((card, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -3, boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}
                whileTap={{ scale: 0.97 }}
                className={cn(
                  "flex-shrink-0 snap-start w-36 rounded-xl p-4",
                  "border border-white/10",
                  i === 3 ? "cursor-pointer" : "cursor-default",
                  card.bg
                )}
                style={
                  i === 3
                    ? {
                        background: "linear-gradient(135deg, #f6c453 0%, #c78f16 60%, #9a6a00 100%)",
                      }
                    : undefined
                }
                onClick={i === 3 ? onOpenPrices : undefined}
              >
                <div className="text-2xl mb-2">{card.icon}</div>
                <p className="text-white font-semibold text-sm">{card.title}</p>
                <p className={cn("text-xs mt-0.5", card.subColor)}>{card.sub}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <p className="text-sm font-medium text-gray-500 mb-3">{t("quickask.label")}</p>
          <div className="grid grid-cols-2 gap-3">
            {quickPrompts.map((prompt, i) => {
              const borderColors: Record<string, string> = {
                agriculture: "border-primary-300 hover:border-primary-500",
                banking: "border-blue-200 hover:border-blue-400",
                government: "border-orange-200 hover:border-orange-400",
                general: "border-gray-200 hover:border-gray-400"
              };
              const arrowColors: Record<string, string> = {
                agriculture: "text-primary-500",
                banking: "text-blue-500",
                government: "text-orange-500",
                general: "text-gray-500"
              };

              return (
                <motion.button
                  key={i}
                  variants={itemVariants}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onSelectPrompt(prompt.text)}
                  className={cn(
                    "text-left bg-white rounded-xl p-3",
                    "border-[1.5px] transition-all duration-200",
                    "shadow-xs hover:shadow-sm",
                    borderColors[prompt.domain]
                  )}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="flex items-start gap-2">
                      <span className="text-sm mt-0.5">{domainIcons[prompt.domain]}</span>
                      <span className="text-sm text-gray-800 leading-snug">{prompt.label}</span>
                    </div>
                    <span className={cn("text-xs mt-0.5 flex-shrink-0", arrowColors[prompt.domain])}>
                      →
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default React.memo(WelcomeScreen);
