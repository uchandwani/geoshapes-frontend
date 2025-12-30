// src/TrianglesPOC.jsx
import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import "./styles/geometry.css";

import AngleSumPOC from "./triangles/AnglesSumPOC.jsx";
import IsoscelesPOC from "./triangles/IsoscelesPOC.jsx";
import ExteriorAnglePOC from "./triangles/ExteriorAnglePOC.jsx";
import MidSegmentPOC from "./triangles/MidSegmentPOC.jsx";
import ProportionalityPOC from "./triangles/ProportionalityPOC.jsx";
import AngleBisectorPOC from "./triangles/AngleBisectorPOC.jsx";

import QASection from "./QASection.jsx";
import SimpleQA from "./components/SimpleQA.jsx";
import InstructionsBar from "./components/InstructionsBar.jsx";

import { useI18n } from "./i18n/I18nProvider";
import LanguageToggle from "./components/LanguageToggle";

import { useSearchParams } from "react-router-dom";



const pill = (on) => ({
  padding: "6px 10px",
  borderRadius: 999,
  fontSize: 13,
  cursor: "pointer",
  border: on ? 0 : "1px solid #CBD5E1",
  background: on ? "#2563EB" : "#fff",
  color: on ? "#fff" : "#0F172A",
});

const ORDER = ["sum", "isosceles", "exterior", "mid", "proportionality", "bisector"];

export default function TrianglesPOC() {
  const { t } = useI18n();
  const [mode, setMode] = useState("mid"); // choose default you like
  const svgRef = useRef(null);

  // Tab titles, questions, instructions from i18n
  const TITLES = useMemo(
    () => ({
      sum: t("triangles.tabs.sum", "Angle Sum"),
      isosceles: t("triangles.tabs.isosceles", "Isosceles"),
      exterior: t("triangles.tabs.exterior", "Exterior Angle"),
      mid: t("triangles.tabs.mid", "Mid-Segment"),
      proportionality: t("triangles.tabs.proportionality", "Proportionality"),
      bisector: t("triangles.tabs.bisector", "Angle Bisector"),
    }),
    [t]
  );

  const INSTRUCTIONS = useMemo(
    () => ({
      sum: t("triangles.instructions.sum", []) || [],
      isosceles: t("triangles.instructions.isosceles", []) || [],
      exterior: t("triangles.instructions.exterior", []) || [],
      mid: t("triangles.instructions.mid", []) || [],
      proportionality: t("triangles.instructions.proportionality", []) || [],
      bisector: t("triangles.instructions.bisector", []) || [],
    }),
    [t]
  );

  const BANK = useMemo(
    () => ({
      sum: t("triangles.questions.sum", []) || [],
      isosceles: t("triangles.questions.isosceles", []) || [],
      exterior: t("triangles.questions.exterior", []) || [],
      mid: t("triangles.questions.mid", []) || [],
      proportionality: t("triangles.questions.proportionality", []) || [],
      bisector: t("triangles.questions.bisector", []) || [],
    }),
    [t]
  );

  const questions = BANK[mode] ?? [];

  // Q&A index handling
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [mode, t]);
  useEffect(() => { if (idx >= questions.length) setIdx(0); }, [idx, questions.length]);
  const current = questions[idx] ?? null;

  const viewW = 800, viewH = 500;

  const goPrev = useCallback(() => setIdx(i => (questions.length ? (i - 1 + questions.length) % questions.length : 0)), [questions.length]);
  const goNext = useCallback(() => setIdx(i => (questions.length ? (i + 1) % questions.length : 0)), [questions.length]);

  const onKeyNav = useCallback((e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); goPrev(); }
    if (e.key === "ArrowRight") { e.preventDefault(); goNext(); }
  }, [goPrev, goNext]);

  // Which POC to render
  const Stage = useMemo(() => {
    switch (mode) {
      case "sum": return AngleSumPOC ?? (() => null);
      case "isosceles": return IsoscelesPOC ?? (() => null);
      case "exterior": return ExteriorAnglePOC ?? (() => null);
      case "mid": return MidSegmentPOC;
      case "proportionality": return ProportionalityPOC;
      case "bisector": return AngleBisectorPOC;
      default: return () => null;
    }
  }, [mode]);

  return (
    <div className="geom-wrapper">
      {/* Header: title + language */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "8px 0 12px" }}>
        <h3 style={{ margin: 0 }}>{t("app.triangles", "Triangle Theorems")}</h3>
        <LanguageToggle />
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
        {ORDER.map((key) => (
          <button key={key} style={pill(mode === key)} aria-pressed={mode === key} onClick={() => setMode(key)}>
            {TITLES[key]}
          </button>
        ))}
      </div>

      <div className="geom-layout">
        {/* Left: instructions + SVG */}
        <div className="stage-panel geom-surface">
          <InstructionsBar items={INSTRUCTIONS[mode]} />
          <div className="stage-viewport">
            <svg
              ref={svgRef}
              className="geom-stage"
              viewBox={`0 0 ${viewW} ${viewH}`}
              role="img"
              aria-label="Triangle theorems interactive stage"
              style={{ width: "100%", height: "auto" }}
            >
              <defs>
                <pattern id="tri-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="0" y="0" width={viewW} height={viewH} fill="url(#tri-grid)" />
              {/* theorem stage */}
              <Stage width={viewW} height={viewH} svgRef={svgRef} />
            </svg>
          </div>
        </div>


        {/* Right: Q&A */}
        <div className="qa-panel" tabIndex={0} onKeyDown={onKeyNav}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <h3 style={{ margin: 0, fontSize: 16, color: "#0F172A" }}>
              {TITLES[mode]} — {t("app.qa", "Q&A")}
            </h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={goPrev} style={pill(false)} aria-label={t("ui.prev", "Previous")}>
                {t("ui.prev", "◀")}
              </button>
              <div style={{ fontSize: 12, color: "#475569", alignSelf: "center" }}>
                {questions.length ? idx + 1 : 0} / {questions.length}
              </div>
              <button onClick={goNext} style={pill(false)} aria-label={t("ui.next", "Next")}>
                {t("ui.next", "▶")}
              </button>
            </div>
          </div>

          {current ? (
            <>
              <QASection
                key={current.id}
                prompt={current.prompt}
                text={current.prompt}
                question={current}
                data={current}
                rubricKey={current.rubricKey}
              >
                {current.prompt}
              </QASection>
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px dashed #E2E8F0" }}>
                <SimpleQA prompt={current.prompt} rubricKey={current.rubricKey} />
              </div>
            </>
          ) : (
            <div style={{ color: "#64748B", fontSize: 14 }}>{t("misc.noQuestions", "No questions found.")}</div>
          )}
        </div>
      </div>
    </div>
  );
}
