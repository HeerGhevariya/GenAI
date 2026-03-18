import React from "react";
import { DOMAINS } from "../config";
import type { DomainType } from "../types";

interface DomainBadgeProps {
  domain: DomainType | null;
}

const colorClasses: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  blue: "bg-blue-100 text-blue-800",
  orange: "bg-orange-100 text-orange-800",
  gray: "bg-gray-100 text-gray-600",
};

const DomainBadge: React.FC<DomainBadgeProps> = ({ domain }) => {
  if (!domain || domain === "general") return null;

  const domainData = DOMAINS[domain];
  const classes = colorClasses[domainData.color] || colorClasses.gray;

  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${classes}`}>
      {domainData.icon} {domainData.label}
    </span>
  );
};

export default DomainBadge;
