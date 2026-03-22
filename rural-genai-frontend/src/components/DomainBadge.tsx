import React from "react";
import { cn } from "../utils/cn";
import type { DomainType } from "../types";

interface DomainBadgeProps {
  domain: DomainType | null;
}

const config = {
  agriculture: {
    class: "domain-badge-agri",
    label: "🌾 Krishi"
  },
  banking: {
    class: "domain-badge-bank",
    label: "🏦 Banking"
  },
  government: {
    class: "domain-badge-govt",
    label: "📋 Yojana"
  }
};

const DomainBadge: React.FC<DomainBadgeProps> = ({ domain }) => {
  if (!domain || domain === "general") {
    return null;
  }

  const item = config[domain as keyof typeof config];
  if (!item) {
    return null;
  }

  return <span className={cn(item.class)}>{item.label}</span>;
};

export default React.memo(DomainBadge);
