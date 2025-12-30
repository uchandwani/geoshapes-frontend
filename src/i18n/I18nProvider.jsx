import React, { createContext, useContext, useMemo, useState } from "react";
import strings from "./strings";

const I18nCtx = createContext(null);

export function I18nProvider({ defaultLang = "en", children }) {
  const [lang, setLang] = useState(defaultLang);

  const t = useMemo(() => {
    const dict = strings[lang] || strings.en;
    // simple dot-path resolver t('triangles.titles.bisector')
    return (key, fallback = "") => key.split(".").reduce((acc, k) => (acc && acc[k] != null ? acc[k] : null), dict) ?? fallback;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nCtx);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
