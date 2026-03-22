/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          950: "#0a1f0e",
          900: "#14381a",
          800: "#1a4721",
          700: "#206128",
          600: "#2d7a34",
          500: "#3a9442",
          400: "#52b788",
          100: "#d8f3dc",
          50: "#f0faf2"
        },
        gold: {
          500: "#f4a021",
          400: "#f6b84b",
          300: "#f9c97c",
          100: "#fef3dc",
          50: "#fffbf0"
        }
      },
      fontFamily: {
        sans: [
          "Noto Sans Devanagari",
          "Noto Sans Gujarati",
          "Inter",
          "system-ui",
          "sans-serif"
        ]
      },
      fontSize: {
        "2xs": ["12px", { lineHeight: "16px" }],
        xs: ["14px", { lineHeight: "20px" }],
        sm: ["16px", { lineHeight: "24px" }],
        base: ["18px", { lineHeight: "28px" }],
        lg: ["20px", { lineHeight: "30px" }],
        xl: ["24px", { lineHeight: "32px" }],
        "2xl": ["28px", { lineHeight: "36px" }]
      },
      borderRadius: {
        sm: "8px",
        md: "12px",
        lg: "16px",
        xl: "20px",
        "2xl": "24px",
        "3xl": "32px"
      },
      boxShadow: {
        xs: "0 1px 2px rgba(0,0,0,0.06)",
        sm: "0 1px 6px rgba(0,0,0,0.08)",
        md: "0 4px 16px rgba(0,0,0,0.10)",
        lg: "0 8px 32px rgba(0,0,0,0.12)",
        xl: "0 16px 48px rgba(0,0,0,0.15)",
        glow: "0 0 24px rgba(52,148,66,0.30)",
        "glow-gold": "0 0 24px rgba(244,160,33,0.30)",
        "inner-green": "inset 0 1px 0 rgba(255,255,255,0.15)"
      },
      backgroundImage: {
        "green-gradient": "linear-gradient(135deg, #1a4721, #3a9442)",
        "green-header": "linear-gradient(135deg, #14381a, #1a4721)",
        "gold-gradient": "linear-gradient(135deg, #f4a021, #f6b84b)",
        "agri-gradient": "linear-gradient(135deg, #1a4721, #2d7a34)",
        "bank-gradient": "linear-gradient(135deg, #1a2f5e, #2a4a8e)",
        "govt-gradient": "linear-gradient(135deg, #5c2a0a, #8b4513)",
        "chat-bg": "linear-gradient(180deg, #f0faf2 0%, #fafafa 100%)"
      },
      animation: {
        "bounce-dot": "bounce-dot 1.4s ease-in-out infinite",
        "pulse-ring": "pulse-ring 1.5s ease-out infinite",
        "float": "float 3s ease-in-out infinite",
        "shimmer": "shimmer 2s linear infinite",
        "slide-up": "slide-up 400ms cubic-bezier(0.34,1.56,0.64,1)",
        "slide-down": "slide-down 300ms ease",
        "fade-in": "fade-in 250ms ease",
        "scale-in": "scale-in 250ms cubic-bezier(0.34,1.56,0.64,1)",
        "modal-in": "modal-in 350ms cubic-bezier(0.34,1.56,0.64,1)"
      },
      keyframes: {
        "bounce-dot": {
          "0%, 80%, 100%": { transform: "scale(0.6)", opacity: "0.4" },
          "40%": { transform: "scale(1)", opacity: "1" }
        },
        "pulse-ring": {
          "0%": { transform: "scale(1)", opacity: "0.8" },
          "100%": { transform: "scale(1.6)", opacity: "0" }
        },
        "float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" }
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" }
        },
        "slide-up": {
          "0%": { transform: "translateY(10px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" }
        },
        "slide-down": {
          "0%": { transform: "translateY(-8px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" }
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" }
        },
        "scale-in": {
          "0%": { transform: "scale(0.88)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" }
        },
        "modal-in": {
          "0%": { transform: "translateY(100%)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" }
        }
      }
    }
  },
  plugins: [
    require("@tailwindcss/typography"),
    require("tailwindcss-animate")
  ]
};
