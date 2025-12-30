// SubtendedAnglesPOC.jsx
import React, { useMemo, useRef, useState } from "react";

export default function SubtendedAnglesPOC({ embedQuestions = false }) {
  const size = 360, cx = size / 2, cy = size / 2, R = 140;

  // center (fixed)
  const P = useMemo(() => ({ x: cx, y: cy }), []);

  // draggable points (store angles)
  const [thetaA, setThetaA] = useState(-40);
  const [thetaB, setThetaB] = useState(40);
  const [thetaC, setThetaC] = useState(160);
  const [thetaD, setThetaD] = useState(-160);

  const A = useMemo(() => polar(cx, cy, R, degToRad(thetaA)), [thetaA]);
  const B = useMemo(() => polar(cx, cy, R, degToRad(thetaB)), [thetaB]);
  const C = useMemo(() => polar(cx, cy, R, degToRad(thetaC)), [thetaC]);
  const D = useMemo(() => polar(cx, cy, R, degToRad(thetaD)), [thetaD]);

  const angleACB = useMemo(() => angleAtVertex(A, C, B), [A, B, C]);
  const angleADB = useMemo(() => angleAtVertex(A, D, B), [A, B, D]);
  const angleAPB = useMemo(() => angleAtVertex(A, P, B), [A, B, P]);

  // Q&A bank
  const QUESTIONS = [
    {
      id: 1,
      prompt: "Drag C on arc AB. What do you notice about ∠APB vs ∠ACB?",
      placeholder: "e.g., center looks double / circumference half",
      rubric: (ans) =>
        includesAny(ans, ["double", "twice", "half", "2x"])
          ? ok("Yes — ∠APB is about twice ∠ACB.")
          : hint("Look again: does the center angle look about double?"),
    },
    {
      id: 2,
      prompt: "Now drag D on the same arc. How does ∠ADB compare with ∠ACB?",
      placeholder: "e.g., equal / same",
      rubric: (ans) =>
        includesAny(ans, ["equal", "same"])
          ? ok("Right — angles at the circumference on the same arc are equal.")
          : hint("Try dragging D more: do ∠ADB and ∠ACB look the same?"),
    },
    {
      id: 3,
      prompt:
        "Drag C (or D) until ∠ACB looks ~90°. What is special about AB?",
      placeholder: "e.g., diameter / passes through center",
      rubric: (ans) =>
        includesAny(ans, ["diameter", "through the center", "center"])
          ? ok("Yes — when the subtended angle is 90°, AB is a diameter.")
          : hint("Which chord subtends a right angle anywhere on the circle?"),
    },
    {
      id: 4,
      prompt:
        "Generalize the rule for ∠APB, ∠ACB, ∠ADB on the same arc.",
      placeholder: "e.g., center is double; circumference angles equal",
      rubric: (ans) =>
        includesAny(ans, ["double", "twice", "2x"]) &&
        includesAny(ans, ["equal", "same"])
          ? ok(
              "Perfect — center angle is double; circumference angles on the same arc are equal."
            )
          : hint("Include BOTH parts."),
    },
  ];

  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);

  function onSubmit() {
    const fb = QUESTIONS[step].rubric(answer.trim().toLowerCase());
    setFeedback(fb);
    setTimeout(() => {
      setStep((s) => Math.min(s + 1, QUESTIONS.length - 1));
      setAnswer("");
      setTimeout(() => setFeedback(null), 1200);
    }, 350);
  }

  /* ---------- Drag logic (SVG + pointer events) ---------- */
  const dragRef = useRef(null);

  function onPointerDown(e, id) {
    if (e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId);
    dragRef.current = { id };
    document.body.classList.add("draglock"); // lock scroll during drag
    if (e.cancelable) e.preventDefault();
  }

  function onPointerMove(e) {
    if (!dragRef.current) return;
    const pt = clientToSvg(e, e.currentTarget);
    const ang = Math.atan2(pt.y - cy, pt.x - cx);
    const d = normalizeDeg(radToDeg(ang));
    switch (dragRef.current.id) {
      case "A":
        setThetaA(d);
        break;
      case "B":
        setThetaB(d);
        break;
      case "C":
        setThetaC(d);
        break;
      case "D":
        setThetaD(d);
        break;
      default:
        break;
    }
    if (e.cancelable) e.preventDefault();
  }

  function onPointerUp(e) {
    try {
      if (e.target.releasePointerCapture)
        e.target.releasePointerCapture(e.pointerId);
    } catch {}
    dragRef.current = null;
    document.body.classList.remove("draglock"); // unlock scroll
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "grid",
        gridTemplateRows: "auto 1fr auto",
        background: "#F8FAFC",
        color: "#0B1220",
      }}
    >
      {/* Top bar — render only when this component owns Q&A */}
      {embedQuestions && (
        <div
          style={{
            height: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 16px",
            background: "#fff",
            boxShadow: "0 1px 6px rgba(0,0,0,.08)",
            position: "sticky",
            top: 0,
            zIndex: 2,
          }}
        >
          <strong>Circle — Subtended Angles</strong>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <ProgressDots count={QUESTIONS.length} active={step} />
            <button
              onClick={() => {
                setStep(0);
                setAnswer("");
                setFeedback(null);
              }}
              style={pillBtn({ outline: true })}
            >
              Restart
            </button>
          </div>
        </div>
      )}

      {/* Diagram */}
      <div style={{ padding: 12, display: "grid", placeItems: "center" }}>
        <div style={{ width: "100%", maxWidth: 420 }}>
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              boxShadow: cardShadow(),
            }}
          >
            <svg
              viewBox={`0 0 ${size} ${size}`}
              width="100%"
              style={{
                display: "block",
                borderRadius: 16,
                touchAction: "none", // critical on mobile
                WebkitTapHighlightColor: "transparent",
                userSelect: "none",
              }}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerLeave={onPointerUp}
            >
              <rect x={0} y={0} width={size} height={size} fill="#fff" />

              {/* Circle */}
              <circle cx={cx} cy={cy} r={R} fill="#F1F5F9" stroke="#CBD5E1" />

              {/* Chord AB & central angle */}
              <line
                x1={A.x}
                y1={A.y}
                x2={B.x}
                y2={B.y}
                stroke="#334155"
                strokeWidth={2}
              />
              {segment(A, P, true)}
              {segment(B, P, true)}
              {angleSector({
                A,
                V: P,
                B,
                color: "#F59E0B",
                r0: 18,
                r1: 40,
                opacity: 0.25,
                pointer: "none",
              })}
              {labelText(
                { x: P.x, y: P.y - 22 },
                `∠APB = ${deg(angleAPB)}°`
              )}

              {/* chords to C & D */}
              {segment(A, C, true)}
              {segment(B, C, true)}
              {segment(A, D, true)}
              {segment(B, D, true)}

              {/* sectors at C & D */}
              {angleSector({
                A,
                V: C,
                B,
                color: "#2563EB",
                r0: 26,
                r1: 46,
                opacity: 0.45,
              })}
              {angleSector({
                A,
                V: D,
                B,
                color: "#16A34A",
                r0: 26,
                r1: 46,
                opacity: 0.45,
              })}

              {/* draggable handles */}
              {draggableDot({
                id: "A",
                P: A,
                onDown: onPointerDown,
                fill: "#38BDF8",
                stroke: "#0369A1",
              })}
              {draggableDot({
                id: "B",
                P: B,
                onDown: onPointerDown,
                fill: "#38BDF8",
                stroke: "#0369A1",
              })}
              {dot(P, "P", "#F59E0B", "#B45309")}
              {draggableDot({
                id: "C",
                P: C,
                onDown: onPointerDown,
                fill: "#22C55E",
                stroke: "#166534",
              })}
              {draggableDot({
                id: "D",
                P: D,
                onDown: onPointerDown,
                fill: "#22C55E",
                stroke: "#166534",
              })}

              {/* labels */}
              {labelText(midpoint(C, cx, cy), `∠ACB = ${deg(angleACB)}°`)}
              {labelText(midpoint(D, cx, cy), `∠ADB = ${deg(angleADB)}°`)}
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Q&A — only when embedQuestions is true */}
      {embedQuestions && (
        <div
          style={{
            background: "#fff",
            padding: "12px 16px 16px",
            borderTop: "1px solid #E2E8F0",
            boxShadow: "0 -4px 12px rgba(0,0,0,.06)",
          }}
        >
          <div style={{ fontSize: 12, color: "#64748B", marginBottom: 6 }}>
            Question {step + 1} of {QUESTIONS.length}
          </div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            {QUESTIONS[step].prompt}
          </div>
          <input
            type="text"
            value={answer}
            placeholder={QUESTIONS[step].placeholder}
            onChange={(e) => setAnswer(e.target.value)}
            style={inputStyle()}
          />
          <button onClick={onSubmit} style={primaryBtn()}>
            Submit
          </button>
          {feedback && (
            <div
              style={{
                marginTop: 10,
                fontSize: 14,
                color: feedback.ok ? "#16A34A" : "#0F172A",
              }}
            >
              {feedback.text}
            </div>
          )}
          <div
            style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}
          >
            <span style={chip("#2563EB")}>∠ACB</span>
            <span style={chip("#16A34A")}>∠ADB</span>
            <span style={chip("#F59E0B")}>∠APB</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Helpers ---------------- */
function includesAny(s, words) {
  return words.some((w) => s.includes(w));
}
function ok(text) {
  return { ok: true, text };
}
function hint(text) {
  return { ok: false, text };
}

/* geometry helpers */
function polar(cx, cy, r, a) {
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function degToRad(d) {
  return (d * Math.PI) / 180;
}
function radToDeg(r) {
  return (r * 180) / Math.PI;
}
function normalizeDeg(d) {
  return ((d % 360) + 360) % 360;
}
function clamp(x, a, b) {
  return Math.max(a, Math.min(b, x));
}
function angleAtVertex(A, V, B) {
  const v1 = [A.x - V.x, A.y - V.y];
  const v2 = [B.x - V.x, B.y - V.y];
  const dot = v1[0] * v2[0] + v1[1] * v2[1];
  const m1 = Math.hypot(v1[0], v1[1]),
    m2 = Math.hypot(v2[0], v2[1]);
  const c = clamp(dot / (m1 * m2), -1, 1);
  return Math.acos(c);
}
function deg(rad) {
  return Math.round(radToDeg(rad));
}

/* svg helpers */
function segment(P, Q, hi) {
  return (
    <line
      x1={P.x}
      y1={P.y}
      x2={Q.x}
      y2={Q.y}
      stroke={hi ? "#2563EB" : "#94A3B8"}
      strokeWidth={hi ? 3 : 2}
      strokeLinecap="round"
      opacity={hi ? 0.95 : 0.8}
    />
  );
}
function angleSector({
  A,
  V,
  B,
  color,
  r0 = 24,
  r1 = 44,
  opacity = 0.4,
  pointer = "auto",
}) {
  const a0 = Math.atan2(A.y - V.y, A.x - V.x);
  const a1 = Math.atan2(B.y - V.y, B.x - V.x);
  let da = normalizeAngle(a1 - a0);
  const pOut = pathArc(V.x, V.y, r1, a0, a0 + da);
  const pIn = pathArc(V.x, V.y, r0, a0 + da, a0);
  const d = `${pOut} L ${polar(V.x, V.y, r0, a0 + da).x} ${
    polar(V.x, V.y, r0, a0 + da).y
  } ${pIn} Z`;
  return (
    <g style={{ pointerEvents: pointer }}>
      <path d={d} fill={color} opacity={opacity} />
    </g>
  );
}
function pathArc(cx, cy, r, a0, a1) {
  const p0 = polar(cx, cy, r, a0),
    p1 = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} ${sweep} ${p1.x} ${p1.y}`;
}
function dot(P, label, fill = "#0EA5E9", stroke = "#0369A1") {
  return (
    <g>
      <circle cx={P.x} cy={P.y} r={6} fill={fill} stroke={stroke} strokeWidth={2} />
      <text
        x={P.x + 10}
        y={P.y - 10}
        fontSize={12}
        fill="#0F172A"
        style={{ userSelect: "none", pointerEvents: "none" }}
      >
        {label}
      </text>
    </g>
  );
}
function draggableDot({ id, P, onDown, fill = "#22C55E", stroke = "#166534" }) {
  return (
    <g>
      {/* finger-friendly hit area */}
      <circle
        cx={P.x}
        cy={P.y}
        r={18}
        fill="transparent"
        onPointerDown={(e) => {
          if (e.cancelable) e.preventDefault();
          onDown(e, id);
        }}
        style={{ cursor: "grab", touchAction: "none" }}
      />
      {/* visible point */}
      <circle cx={P.x} cy={P.y} r={8} fill={fill} stroke={stroke} strokeWidth={2} />
      <text
        x={P.x + 10}
        y={P.y - 10}
        fontSize={12}
        fill="#0F172A"
        style={{ userSelect: "none", pointerEvents: "none" }}
      >
        {id}
      </text>
    </g>
  );
}
function normalizeAngle(a) {
  a = ((a + Math.PI) % (2 * Math.PI)) - Math.PI; // [-π, π]
  if (a < 0) a = -a;
  if (a > Math.PI) a = 2 * Math.PI - a;
  return a;
}
function labelText(P, text) {
  return (
    <text
      x={P.x}
      y={P.y}
      fontSize={12}
      textAnchor="middle"
      fill="#334155"
      style={{ userSelect: "none" }}
    >
      {text}
    </text>
  );
}
function midpoint(P, cx, cy) {
  return { x: (P.x + cx) / 2, y: (P.y + cy) / 2 };
}

/* styles */
function primaryBtn() {
  return {
    background: "#2563EB",
    color: "#fff",
    border: 0,
    padding: "10px 14px",
    fontSize: 16,
    borderRadius: 10,
    width: "100%",
    cursor: "pointer",
  };
}
function inputStyle() {
  return {
    width: "100%",
    padding: "10px 12px",
    fontSize: 15,
    border: "1px solid #CBD5E1",
    borderRadius: 10,
    marginBottom: 10,
  };
}
function pillBtn({ outline = false } = {}) {
  return {
    padding: "8px 12px",
    borderRadius: 999,
    border: outline ? "1px solid #CBD5E1" : "0",
    background: outline ? "#fff" : "#2563EB",
    color: outline ? "#0F172A" : "#fff",
    fontSize: 14,
    cursor: "pointer",
  };
}
function cardShadow() {
  return "0 6px 18px rgba(0,0,0,.08)";
}
function ProgressDots({ count, active }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            background: i <= active ? "#2563EB" : "#CBD5E1",
          }}
        />
      ))}
    </div>
  );
}
function clientToSvg(e, svg) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = pt.matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}
