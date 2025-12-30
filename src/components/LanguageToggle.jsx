import React from "react";
import { useI18n } from "../i18n/I18nProvider";

const pill = (on) => ({
  padding: "6px 10px", borderRadius: 999, fontSize: 13, cursor: "pointer",
  border: on ? 0 : "1px solid #CBD5E1",
  background: on ? "#2563EB" : "#fff",
  color: on ? "#fff" : "#0F172A",
});

export default function LanguageToggle() {
  const { lang, setLang } = useI18n();
  return (
    <div style={{ display: "flex", gap: 6 }}>
      <button style={pill(lang === "en")} onClick={() => setLang("en")}>English</button>
      <button style={pill(lang === "hi")} onClick={() => setLang("hi")}>हिंदी</button>
    </div>
  );
}
