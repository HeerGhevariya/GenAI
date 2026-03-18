import type { DomainType } from "../types";

export function generateSessionId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const timestamp = Date.now().toString(36);
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${result}${timestamp.slice(-4)}`;
}

export function formatTimestamp(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 12) return "🌅 सुप्रभात! नमस्ते";
  if (hour >= 12 && hour < 17) return "☀️ नमस्ते!";
  if (hour >= 17 && hour < 21) return "🌆 शुभ संध्या!";
  return "🌙 शुभ रात्रि!";
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

export function playAudioBlob(blob: Blob): HTMLAudioElement {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.addEventListener("ended", () => URL.revokeObjectURL(url));
  audio.play().catch(() => {
    URL.revokeObjectURL(url);
  });
  return audio;
}

export function getDomainColor(domain: DomainType | null): string {
  switch (domain) {
    case "agriculture":
      return "bg-green-100 text-domain-agriculture";
    case "banking":
      return "bg-blue-100 text-domain-banking";
    case "government":
      return "bg-orange-100 text-domain-government";
    case "general":
      return "bg-gray-100 text-domain-general";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

export function getDomainBorderColor(domain: DomainType): string {
  switch (domain) {
    case "agriculture":
      return "border-domain-agriculture";
    case "banking":
      return "border-domain-banking";
    case "government":
      return "border-domain-government";
    case "general":
      return "border-gray-400";
    default:
      return "border-gray-300";
  }
}
