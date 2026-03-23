import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/500.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/noto-sans-gujarati/400.css";
import "@fontsource/noto-sans-gujarati/500.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { Toaster } from "react-hot-toast";
import "./index.css";
import "./i18n";
import App from "./App";

const rootElement = document.getElementById("root");
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: {
            fontFamily: "Noto Sans Devanagari, Inter, sans-serif",
            fontSize: "16px",
            borderRadius: "12px",
            padding: "12px 16px",
            maxWidth: "340px"
          },
          success: {
            iconTheme: { primary: "#1a4721", secondary: "#d8f3dc" }
          },
          error: {
            iconTheme: { primary: "#dc2626", secondary: "#fee2e2" }
          }
        }}
      />
    </React.StrictMode>
  );
}
