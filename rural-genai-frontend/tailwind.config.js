/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          dark: "#1a472a",
          medium: "#2d6a4f",
          light: "#52b788",
          pale: "#d8f3dc",
        },
        accent: {
          orange: "#f4a261",
          yellow: "#ffd166",
        },
        domain: {
          agriculture: "#2d6a4f",
          banking: "#1d4e89",
          government: "#c05621",
          general: "#4a5568",
        },
      },
      keyframes: {
        "bounce-dot": {
          "0%, 80%, 100%": { transform: "scale(0)" },
          "40%": { transform: "scale(1)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.8)", opacity: "1" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
      },
      animation: {
        "bounce-dot": "bounce-dot 1.4s infinite ease-in-out both",
        "pulse-ring": "pulse-ring 1.25s cubic-bezier(0.215, 0.61, 0.355, 1) infinite",
      },
    },
  },
  plugins: [],
};
