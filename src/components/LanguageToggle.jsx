// src/components/LanguageToggle.jsx
import React from "react";

export default function LanguageToggle({ value = "en", onChange }) {
  return (
    <div style={{ display: "flex", gap: 6, flex: "0 0 auto" }}>
      <button
        type="button"
        className={`pill-mini ${value === "en" ? "on" : ""}`}
        onClick={() => onChange?.("en")}
        aria-pressed={value === "en"}
      >
        English
      </button>

      <button
        type="button"
        className={`pill-mini ${value === "hi" ? "on" : ""}`}
        onClick={() => onChange?.("hi")}
        aria-pressed={value === "hi"}
      >
        हिंदी
      </button>
    </div>
  );
}
