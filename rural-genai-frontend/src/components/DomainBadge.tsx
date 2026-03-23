import React from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../utils/cn";
import type { DomainType } from "../types";

interface DomainBadgeProps {
  domain: DomainType | null;
}

const config = {
  agriculture: {
    class: "domain-badge-agri",
    key: "domain.agriculture"
  },
  banking: {
    class: "domain-badge-bank",
    key: "domain.banking"
  },
  government: {
    class: "domain-badge-govt",
    key: "domain.government"
  }
};

const DomainBadge: React.FC<DomainBadgeProps> = ({ domain }) => {
  const { t } = useTranslation();
  if (!domain || domain === "general") {
    return null;
  }

  const item = config[domain as keyof typeof config];
  if (!item) {
    return null;
  }

  return <span className={cn(item.class)}>{t(item.key)}</span>;
};

export default React.memo(DomainBadge);
