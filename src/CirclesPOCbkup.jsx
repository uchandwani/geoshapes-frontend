// src/CirclesPOC.jsx
import React, { useRef, useState, useMemo, useEffect, useCallback } from "react";
import "./styles/geometry.css";

import SubtendedAnglesPOC from "./SubtendedAnglesPOC.jsx";
import CyclicQuadrilateralPOC from "./CyclicQuadrilateralPOC.jsx";
import AlternateSegmentPOC from "./AlternateSegmentPOC.jsx";

import LanguageToggle from "./components/LanguageToggle";
import FlowerShower from "./components/FlowerShower";
import "./components/flower.css";

import { useI18n } from "./i18n/I18nProvider";

/* ---------- tiny UI helpers ---------- */
const pillMini = (on) => `pill-mini ${on ? "on" : ""}`;

function HintTip({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className={`hint-tip ${open ? "is-open" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Hint"
      onClick={() => setOpen((o) => !o)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setOpen((o) => !o);
        }
      }}
      style={{
        marginLeft: 6,
        fontSize: 12,
        lineHeight: 1,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 16,
        height: 16,
        borderRadius: 999,
        background: "#e2e8f0",
        color: "#0f172a",
      }}
      title={text}
    >
      i
    </span>
  );
}

/* ---------- Compact Milestone list (mode-agnostic) ---------- */
function MilestoneList({ items, answers, setAnswers, progressPct, onReset }) {
  const handleAnswer = (id, val) => setAnswers((a) => ({ ...a, [id]: val }));

  return (
    <div className="ms-compact">
      {/* top bar: progress + tiny controls */}
      <div className="ms-top">
        <div
          className="ms-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPct)}
        >
          <div className="ms-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <button className="btn-xs" onClick={onReset} title="Clear saved progress">
          Reset
        </button>
      </div>

      {items.map((m) => (
        <div key={m.id} className="ms-row">
          <span className={`ms-dot ${m.done ? "ok" : "todo"}`} />
          <div className="ms-col">
            <div className="ms-line">
              <span className="ms-label">{m.label}</span>
              {m.hint && <HintTip text={m.hint} />}
              {m.done && <span className="ms-pill">Done</span>}
            </div>

            {/* compact inline Q */}
            {m.question && !m.done && (
              <div className="ms-qrow">
                <span className="ms-q">{m.question.prompt}</span>
                <div className="ms-ans">
                  {m.question.type === "mc" ? (
                    <div className="ms-radio-inline">
                      {m.question.options.map((opt) => (
                        <label key={opt} className="ms-radio">
                          <input
                            type="radio"
                            name={`q-${m.id}`}
                            value={opt}
                            checked={answers[m.id] === opt}
                            onChange={(e) => handleAnswer(m.id, e.target.value)}
                          />
                          {opt}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      className="ms-input-xs"
                      placeholder="Ans…"
                      value={answers[m.id] ?? ""}
                      onChange={(e) => handleAnswer(m.id, e.target.value)}
                      inputMode="numeric"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ================================================================== */

const STORAGE_KEY = "circle-milestones-v1";

export default function CirclesPOC() {
  const { t } = useI18n();
  const [mode, setMode] = useState("subtended"); // 'subtended' | 'cyclic' | 'altsegment'
  const svgRef = useRef(null);

  // Collapsible panel state (auto-collapse on phones)
  const [showPanel, setShowPanel] = useState(true);
  useEffect(() => {
    if (window.innerWidth <= 860) setShowPanel(false);
  }, []);

  // Sizing + geometry (shared)
  const viewW = 1000,
    viewH = 1200;
  const cx = viewW * 0.45,
    cy = viewH * 0.5;
  const R = Math.min(viewW, viewH) * 0.4;

  // Red target markers for Subtended
  const toRad = (deg) => (deg * Math.PI) / 180;
  const onCircle = (deg, label) => ({
    x: cx + R * Math.cos(toRad(deg)),
    y: cy + R * Math.sin(toRad(deg)),
    label,
  });
  const targets = useMemo(() => [onCircle(225, "X"), onCircle(9, "Y")], [cx, cy, R]);

  // Telemetry from active POC
  const [tele, setTele] = useState(null);

  // Persisted progress + answers
  const [doneMap, setDoneMap] = useState({});
  const [answers, setAnswers] = useState({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        setDoneMap(saved?.done || {});
        setAnswers(saved?.answers || {});
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ done: doneMap, answers }));
    } catch {}
  }, [doneMap, answers]);

  // Helpers
  const nearPt = (p, q, tol = 16) => p && q && Math.hypot(p.x - q.x, p.y - q.y) <= tol;
  const nearDeg = (a, b, tol) => typeof a === "number" && Math.abs(a - b) <= tol;

  /* ---------------- Milestone specs by mode ---------------- */
  // Subtended (3)
  const CENTER_GOAL = 60,
    CENTER_TOL = 1.5;
  const subtendedSpecs = [
    {
      id: "sub-1-center-60",
      label: "Make ∠AOB ≈ 60°",
      hint: "Drag A or B until ∠AOB ≈ 60° (±1.5°).",
      question: { type: "input", prompt: "If ∠AOB = 60°, ∠ACB = ?" }, // 30
      check: (t, ans) =>
        nearDeg(t?.centerDeg, CENTER_GOAL, CENTER_TOL) &&
        (ans?.["sub-1-center-60"] || "").trim() === "30",
    },
    {
      id: "sub-2-hit-targets",
      label: "Put C and D on the red dots",
      hint: "Touch both X and Y (any order).",
      question: {
        type: "mc",
        prompt: "∠ACB & ∠ADB subtend which chord?",
        options: ["AB", "BC", "CA"],
      }, // AB
      check: (t, ans) => {
        const tg = t?.targets || [];
        const ok =
          t?.C &&
          t?.D &&
          tg.length >= 2 &&
          ((nearPt(t.C, tg[0]) && nearPt(t.D, tg[1])) ||
            (nearPt(t.C, tg[1]) && nearPt(t.D, tg[0])));
        return ok && (ans?.["sub-2-hit-targets"] || "") === "AB";
      },
    },
    {
      id: "sub-3-max-subtended",
      label: "Max subtended: make AB a diameter",
      hint: "When central ≈ 180°, inscribed angle ≈ 90°.",
      question: { type: "input", prompt: "If AB is a diameter, ∠ACB = ?" }, // 90
      check: (t, ans) => {
        const centerOk = nearDeg(t?.centerDeg, 180, 3);
        const inscOk = nearDeg(t?.inscribedC, 90, 2) || nearDeg(t?.inscribedD, 90, 2);
        return centerOk && inscOk && (ans?.["sub-3-max-subtended"] || "").trim() === "90";
      },
    },
  ];

  // Cyclic Quadrilateral (3)
  const CYCLIC_TOL = 2;
  const cyclicSpecs = [
    {
      id: "cyc-1-opposite-AC",
      label: "Show ∠A + ∠C ≈ 180°",
      hint: "Opposite angles in a cyclic quad are supplementary.",
      question: { type: "input", prompt: "If ∠A = 72°, ∠C = ?" }, // 108
      check: (t, ans) =>
        typeof t?.sumAC === "number" &&
        Math.abs(t.sumAC - 180) <= CYCLIC_TOL &&
        (ans?.["cyc-1-opposite-AC"] || "").trim() === "108",
    },
    {
      id: "cyc-2-opposite-BD",
      label: "Show ∠B + ∠D ≈ 180°",
      hint: "The other opposite pair is also supplementary.",
      question: { type: "input", prompt: "If ∠D = 95°, ∠B = ?" }, // 85
      check: (t, ans) =>
        typeof t?.sumBD === "number" &&
        Math.abs(t.sumBD - 180) <= CYCLIC_TOL &&
        (ans?.["cyc-2-opposite-BD"] || "").trim() === "85",
    },
    {
      id: "cyc-3-exterior",
      label: "Exterior @A equals interior ∠C",
      hint: "Extend AB beyond A; exterior angle at A ≈ ∠C.",
      question: {
        type: "mc",
        prompt: "Exterior @A equals which interior angle?",
        options: ["A", "B", "C", "D"],
      }, // C
      check: (t, ans) =>
        typeof t?.exteriorA === "number" &&
        typeof t?.angleC === "number" &&
        Math.abs(t.exteriorA - t.angleC) <= CYCLIC_TOL &&
        (ans?.["cyc-3-exterior"] || "") === "C",
    },
  ];

  // Alternate Segment (3)
  // Telemetry expected from POC: tangentA, inscribedACB, centerDegAB
  const ALT_TOL = 2;
  const altSpecs = [
    {
      id: "alt-1-equality",
      label: "Show tangent–chord @A equals ∠ACB",
      hint:
        "Angle between tangent at A and AB equals the angle in the alternate segment.",
      question: {
        type: "mc",
        prompt: "Which inscribed angle equals the tangent–chord angle at A?",
        options: ["∠ACB", "∠ABC", "∠BAC"],
      }, // ∠ACB
      check: (t, ans) =>
        typeof t?.tangentA === "number" &&
        typeof t?.inscribedACB === "number" &&
        Math.abs(t.tangentA - t.inscribedACB) <= ALT_TOL &&
        (ans?.["alt-1-equality"] || "") === "∠ACB",
    },
    {
      id: "alt-2-diameter-90",
      label: "Diameter case gives 90°",
      hint:
        "If AB is a diameter, ∠ACB and the tangent–chord angle are right angles.",
      question: {
        type: "input",
        prompt: "If AB is a diameter, the tangent–chord angle at A = ?",
      }, // 90
      check: (t, ans) => {
        const isDiameter = nearDeg(t?.centerDegAB, 180, 3);
        const bothRight =
          nearDeg(t?.inscribedACB, 90, 2) && nearDeg(t?.tangentA, 90, 2);
        return isDiameter && bothRight && (ans?.["alt-2-diameter-90"] || "").trim() === "90";
      },
    },
    {
      id: "alt-3-numeric-example",
      label: "Example: 72° ↔ 72°",
      hint: "Try to make either angle ≈ 72°; they should match.",
      question: { type: "input", prompt: "If ∠ACB = 72°, tangent–chord @A = ?" }, // 72
      check: (t, ans) =>
        (ans?.["alt-3-numeric-example"] || "").trim() === "72" &&
        typeof t?.tangentA === "number" &&
        typeof t?.inscribedACB === "number" &&
        Math.abs(t.tangentA - t.inscribedACB) <= ALT_TOL,
    },
  ];

  // Pick active spec list
  const milestoneSpecs = useMemo(() => {
    if (mode === "cyclic") return cyclicSpecs;
    if (mode === "subtended") return subtendedSpecs;
    if (mode === "altsegment") return altSpecs;
    return [];
  }, [mode]);

  // Compute milestone state (sticky latch)
  const milestones = useMemo(
    () =>
      milestoneSpecs.map((spec) => {
        const already = !!doneMap[spec.id];
        const nowOk = spec.check(tele || {}, answers);
        return { ...spec, done: already || nowOk };
      }),
    [milestoneSpecs, tele, answers, doneMap]
  );

  // Celebration on transitions
  const [celebrate, setCelebrate] = useState(false);
  const prevDoneRef = useRef({});
  const fireConfetti = useCallback(() => {
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 900);
  }, []);
  useEffect(() => {
    const prev = prevDoneRef.current;
    const newlyDone = milestones.filter((m) => m.done && !prev[m.id]);
    if (newlyDone.length) {
      setDoneMap((d) => {
        const next = { ...d };
        newlyDone.forEach((m) => (next[m.id] = true));
        return next;
      });
      newlyDone.forEach((_, i) => setTimeout(fireConfetti, i * 250));
    }
    prevDoneRef.current = Object.fromEntries(milestones.map((m) => [m.id, m.done]));
  }, [milestones, fireConfetti]);

  // Progress for the active mode
  const progressPct = useMemo(() => {
    const total = milestones.length || 1;
    const done = milestones.filter((m) => m.done).length;
    return (done / total) * 100;
  }, [milestones]);

  // Reset (clears both progress and answers)
  const resetMilestones = useCallback(() => {
    setDoneMap({});
    setAnswers({});
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  // Show targets only until Subtended #2 is done
  const showTargets = mode === "subtended" ? !doneMap["sub-2-hit-targets"] : false;

  return (
    <div className="geom-wrapper">
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          margin: "8px 0 12px",
        }}
      >
        <h3 style={{ margin: 0 }}>{t("app.circles", "Circle Theorems")}</h3>
        <LanguageToggle />
      </div>

      <div className="geom-layout">
        <div className="stage-panel geom-surface">
          {celebrate && <FlowerShower />}

          {/* Tiny toolbar: mini tabs + tiny progress + Show/Hide */}
          <div className="toolbar">
            <div className="tabs-mini">
              <button
                className={pillMini(mode === "subtended")}
                onClick={() => setMode("subtended")}
              >
                Subtended
              </button>
              <button
                className={pillMini(mode === "cyclic")}
                onClick={() => setMode("cyclic")}
              >
                Cyclic
              </button>
              <button
                className={pillMini(mode === "altsegment")}
                onClick={() => setMode("altsegment")}
              >
                Alt seg
              </button>
            </div>

            {(mode === "subtended" || mode === "cyclic" || mode === "altsegment") && (
              <div className="ms-bar" style={{ width: 120 }}>
                <div className="ms-bar-fill" style={{ width: `${progressPct}%` }} />
              </div>
            )}

            <button className="pill-outline-mini" onClick={() => setShowPanel((s) => !s)}>
              {showPanel ? "Hide tasks" : "Show tasks"}
            </button>
          </div>

          {/* Collapsible milestones for all supported modes */}
          {(mode === "subtended" || mode === "cyclic" || mode === "altsegment") &&
            showPanel && (
              <MilestoneList
                items={milestones}
                answers={answers}
                setAnswers={setAnswers}
                progressPct={progressPct}
                onReset={resetMilestones}
              />
            )}

          {/* Stage */}
          <div className="stage-viewport stage-bleed" style={{ marginTop: showPanel ? 6 : 0 }}>
            <svg
              ref={svgRef}
              className="geom-stage"
              viewBox={`0 0 ${viewW} ${viewH}`}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Geometry interactive stage"
            >
              <defs>
                <pattern id="grid-minor" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#CBD5E1" strokeWidth="1" />
                </pattern>
                <pattern id="grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
                </pattern>
              </defs>
              <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor)" />
              <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major)" />

              {mode === "subtended" && (
                <SubtendedAnglesPOC
                  width={viewW}
                  height={viewH}
                  svgRef={svgRef}
                  centerX={cx}
                  centerY={cy}
                  radius={R}
                  showTargets={showTargets}
                  targets={targets}
                  centerGoal={CENTER_GOAL}
                  centerTol={CENTER_TOL}
                  highlightCenterGoal={!!doneMap["sub-1-center-60"]}
                  onTelemetry={setTele}
                />
              )}

              {mode === "cyclic" && (
                <CyclicQuadrilateralPOC
                  width={viewW}
                  height={viewH}
                  svgRef={svgRef}
                  centerX={cx}
                  centerY={cy}
                  radius={R}
                  onTelemetry={setTele}
                />
              )}

              {mode === "altsegment" && (
                <AlternateSegmentPOC
                  width={viewW}
                  height={viewH}
                  svgRef={svgRef}
                  centerX={cx}
                  centerY={cy}
                  radius={R}
                  onTelemetry={setTele}
                />
              )}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
