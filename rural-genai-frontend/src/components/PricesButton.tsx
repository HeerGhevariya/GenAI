import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { getCommodities } from "../utils/pricesApi";

interface PricesButtonProps {
  onClick: () => void;
  commodityCount?: number;
}

const STORAGE_KEY = "prices_commodity_count";

const PricesButton: React.FC<PricesButtonProps> = ({ onClick, commodityCount }) => {
  const [count, setCount] = useState<number>(commodityCount ?? 0);
  const [pulse, setPulse] = useState<boolean>(false);

  useEffect(() => {
    if (typeof commodityCount === "number") {
      setCount(commodityCount);
      return;
    }

    void getCommodities()
      .then((items) => setCount(items.length))
      .catch(() => setCount(0));
  }, [commodityCount]);

  useEffect(() => {
    const previous = Number(localStorage.getItem(STORAGE_KEY) || "0");
    if (count > previous) {
      setPulse(true);
      const timeout = window.setTimeout(() => setPulse(false), 2400);
      localStorage.setItem(STORAGE_KEY, String(count));
      return () => window.clearTimeout(timeout);
    }
    localStorage.setItem(STORAGE_KEY, String(count));
    return undefined;
  }, [count]);

  const badgeText = useMemo(() => (count > 999 ? "999+" : String(count)), [count]);

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.95 }}
      animate={pulse ? { boxShadow: ["0 0 0 0 rgba(214,163,32,0.45)", "0 0 0 14px rgba(214,163,32,0)"] } : {}}
      transition={{ duration: 1.2, repeat: pulse ? Infinity : 0 }}
      className="fixed bottom-24 right-4 z-40 h-12 px-4 rounded-full bg-[#1f5d2f] text-white border border-[#d6a320] shadow-lg inline-flex items-center gap-2"
      aria-label="Open mandi prices dashboard"
      type="button"
    >
      <span className="text-lg">💹</span>
      <span className="text-sm font-semibold">बाजार भाव / Prices</span>
      <span className="min-w-7 h-7 px-2 rounded-full bg-[#d6a320] text-[#1f3b1e] text-xs font-bold inline-flex items-center justify-center">
        {badgeText}
      </span>
    </motion.button>
  );
};

export default PricesButton;
