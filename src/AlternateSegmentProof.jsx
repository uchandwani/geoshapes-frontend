// src/AlternateSegmentProof.jsx
import React, { useMemo, useEffect, useState, useCallback } from "react";

const COL = {
  circle: "#0F172A",
  lineBlue: "#2563EB",
  lineGray: "#94A3B8",
  green: "#16A34A",
  red: "#EF4444",
  mint: "#A7F3D0",
  mintDark: "#6EE7B7",
  xWedge: "#FB923C",   // orange for tangent-chord angle t
  aWedge: "#3B82F6",   // blue for inscribed alpha
  text: "#0F172A",
  textBlue: "#1E40AF",
  textOrange: "#9A3412",
};

const NOTE = [
  [
    "Alternate Segment Theorem setup.",
    "Angle between the tangent at B and chord BA will equal the angle in the alternate segment, ∠ACB."
  ],
  [
    "Right angle: OB ⟂ tangent at B.",
    "Isosceles: OA = OB ⇒ base angles at A and B are β.",
    "Hence the tangent–chord angle t = 90° − β."
  ],
  [
    "Subtended theorem: ∠AOB = 2α and α = 90° − β.",
    "Therefore t = α ⇒ angle between tangent and chord equals angle in the alternate segment."
  ],
];

export default function AlternateSegmentProof({
  width = 1000,
  height = 760,
  circleScale = 0.64,
  liftPx = 40,       // move circle up a bit for captions
}) {
  // layout
  const CAP_H = 64;
  const viewW = width, viewH = height;
  const usableH = Math.max(220, viewH - CAP_H);
  const R0 = Math.min(viewW, usableH) * 0.44;
  const R = R0 * circleScale;

  // center (shifted up slightly)
  const cx = viewW * 0.42;
  const cy = CAP_H + usableH * 0.50 - liftPx;

  // helpers
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const norm = (d) => (d % 360 + 360) % 360;
  const pOn = (deg) => ({ x: cx + R * Math.cos(toRad(deg)), y: cy + R * Math.sin(toRad(deg)) });
  const chord = (P, Q) => `M ${P.x} ${P.y} L ${Q.x} ${Q.y}`;
  const angAt = (P, Q) => norm(toDeg(Math.atan2(Q.y - P.y, Q.x - P.x)));

  // 3 nice points: A top, B right-below, C bottom
  const A = useMemo(() => pOn(270), [cx, cy, R]);
  const B = useMemo(() => pOn(330), [cx, cy, R]);
  const C = useMemo(() => pOn(100), [cx, cy, R]); // opposite-ish segment for a clear ∠ACB
  const O = { x: cx, y: cy };

  // tangent line at B: direction perpendicular to OB
  const thetaOB = angAt(O, B);
  const tDir = toRad(thetaOB + 90); // line direction for tangent
  const T1 = { x: B.x - 700 * Math.cos(tDir), y: B.y - 700 * Math.sin(tDir) };
  const T2 = { x: B.x + 700 * Math.cos(tDir), y: B.y + 700 * Math.sin(tDir) };
  const tangentPath = `M ${T1.x} ${T1.y} L ${T2.x} ${T2.y}`;

  // arc helpers
  const arcMinor = (ctr, r, a1deg, a2deg) => {
    let a1 = norm(a1deg), a2 = norm(a2deg);
    let sweep = (a2 - a1 + 360) % 360;
    if (sweep > 180) [a1, a2] = [a2, a1];
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;
  };

  const wedge = (ctr, r, a1deg, a2deg) => {
    // minor wedge
    let a1 = norm(a1deg), a2 = norm(a2deg);
    let diff = (a2 - a1 + 360) % 360;
    if (diff > 180) { [a1, a2] = [a2, a1]; diff = (a2 - a1 + 360) % 360; }
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${ctr.x} ${ctr.y} L ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey} Z`;
  };

  // angles for wedges/labels
  const aB = angAt(O, B), aA = angAt(O, A), aC = angAt(O, C);

  // tangent-chord angle at B is between (tangent direction) and BA
  const aT1 = thetaOB + 90; // one ray of the tangent
  const aBA = angAt(B, A);
  const tWedge = wedge(B, 42, aT1, aBA); // orange

  // base angles β in isosceles △AOB (for step 1 visuals)
  const betaAtB = wedge(B, 30, aBA, aB); // small wedge between BA and BO
  const betaAtA = wedge(A, 30, angAt(A, O), angAt(A, B));

  // inscribed α = ∠ACB at C (between CA and CB)
  const aCA = angAt(C, A), aCB = angAt(C, B);
  const alphaWedge = wedge(C, 32, aCA, aCB);

  // central wedge ∠AOB (for “double” relation)
  const xWedge = wedge(O, 46, aA, aB);

  // Storyboard
  const [step, setStep] = useState(0);
  const total = 3; // 0..2

  // Voice (optional, silent by default)
  const [voiceOn, setVoiceOn] = useState(false);
  const speak = useCallback((text) => {
    if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95; u.pitch = 1; u.volume = 1;
    window.speechSynthesis.speak(u);
  }, [voiceOn]);
  useEffect(() => {
    const text = NOTE[step].join(" ");
    speak(text);
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [step, speak]);

  return (
    <div style={{ padding: 12 }}>
      {/* toolbar */}
      <div style={{ display:"flex", gap:8, marginBottom:6, alignItems:"center" }}>
        <button className="btn-xs" onClick={() => setStep(s => Math.max(0, s-1))}>Prev</button>
        <button className="btn-xs" onClick={() => setStep(s => Math.min(total-1, s+1))}>Next</button>
        <button className="btn-xs" onClick={() => setStep(0)}>Reset</button>
        <span style={{ fontSize:12, color:"#475569" }}>Step {step} / {total-1}</span>
        <span style={{ flex:1 }} />
        <button className="btn-xs" onClick={() => setVoiceOn(v => !v)}>{voiceOn ? "🔊 Voice On" : "🔇 Voice Off"}</button>
      </div>

      {/* caption */}
      <div style={{
        margin:"6px 0 10px", padding:"8px 12px",
        background:"#F8FAFC", border:"1px solid #E2E8F0", borderRadius:8,
        fontSize:13, color:COL.text
      }}>
        {NOTE[step].map((line, i) => <div key={i}>• {line}</div>)}
      </div>

      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="geom-stage"
        preserveAspectRatio="xMidYMid meet"
        style={{ width:"100%", height:"auto" }}
        role="img"
        aria-label="Alternate Segment Theorem storyboard"
      >
        {/* grid */}
        <defs>
          <pattern id="grid-minor-ast" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          </pattern>
          <pattern id="grid-major-ast" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
          </pattern>
        </defs>
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor-ast)" />
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major-ast)" />

        {/* circle */}
        <circle cx={cx} cy={cy} r={R} fill="#fff" stroke={COL.circle} strokeWidth="2" />

        {/* tangent at B (always present) */}
        <path d={tangentPath} stroke={COL.circle} strokeWidth="2" />

        {/* Base triangle edges (blue) */}
        <path d={chord(A, B)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
        {step !== 1 && <path d={chord(B, C)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />}
        {step !== 1 && <path d={chord(C, A)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />}

        {/* STEP 1 visuals */}
        {step >= 1 && (
          <>
            {/* OB and OA (OA only for β at A hint) */}
            <path d={chord(O, B)} stroke={COL.lineGray} strokeWidth="2" />
            <path d={chord(O, A)} stroke={COL.lineGray} strokeWidth="2" />

            {/* right angle marker at B between OB and tangent */}
            {RightAngle({ at: B, along: {x: O.x - B.x, y: O.y - B.y}, tangentAngle: tDir, size: 12 })}

            {/* small β wedges at A and B */}
            <path d={betaAtB} fill={COL.mintDark} opacity="0.4" stroke={COL.green} strokeWidth="1.5" />
            <path d={betaAtA} fill={COL.mintDark} opacity="0.4" stroke={COL.green} strokeWidth="1.5" />

            {/* t at B (tangent-chord) */}
            <path d={tWedge} fill={COL.xWedge} opacity="0.28" stroke={COL.xWedge} strokeWidth="2" />
            <text x={B.x + 18} y={B.y - 6} fontSize="12" fill={COL.textOrange}>t</text>

            {/* light green fill of sector A–B–O (below) */}
            <path d={`M ${A.x} ${A.y} L ${B.x} ${B.y} L ${O.x} ${O.y} Z`} fill={COL.mint} opacity="0.4" />
          </>
        )}

        {/* STEP 2 visuals */}
        {step >= 2 && (
          <>
            {/* minor arc AB in red */}
            <path d={arcMinor(O, R, aA, aB)} stroke={COL.red} strokeWidth="3" fill="none" />

            {/* central wedge ∠AOB */}
            <path d={xWedge} fill={COL.mintDark} opacity="0.35" stroke={COL.mintDark} strokeWidth="2" />

            {/* inscribed α at C */}
            <path d={alphaWedge} fill={COL.aWedge} opacity="0.25" stroke={COL.aWedge} strokeWidth="2" />
            <text x={C.x} y={C.y + 22} textAnchor="middle" fontSize="12" fill={COL.textBlue}>α</text>

            {/* labels “Center Angle” and “Subtended Angle” */}
            <text x={O.x} y={O.y - 18} textAnchor="middle" style={{ fontSize: 13, fontWeight: 700 }} fill={COL.textOrange}>Center Angle</text>
            <text x={C.x} y={C.y + 38} textAnchor="middle" style={{ fontSize: 13, fontWeight: 700 }} fill={COL.textBlue}>Subtended Angle</text>

            {/* Equality label */}
            <text x={cx + R + 140} y={cy + 8} textAnchor="middle" style={{ fontSize: 16, fontWeight: 700 }} fill={COL.text}>
              t = α
            </text>
          </>
        )}

        {/* points */}
        <Dot P={A} label="A" />
        <Dot P={B} label="B" />
        {step !== 1 && <Dot P={C} label="C" />}
        <circle cx={O.x} cy={O.y} r="4" fill={COL.circle} />
        <text x={O.x + 10} y={O.y + 4} className="geom-label">O</text>
      </svg>
    </div>
  );
}

function Dot({ P, label }) {
  return (
    <>
      <circle cx={P.x} cy={P.y} r={7} fill="#2563EB" />
      <text x={P.x + 10} y={P.y - 10} className="geom-label">{label}</text>
    </>
  );
}

// tiny right-angle square at 'at', between vector OB and tangent
function RightAngle({ at, along, tangentAngle, size = 10 }) {
  // unit vectors: u along OB->B (towards O reversed), v along tangent (perp)
  const n = Math.hypot(along.x, along.y) || 1;
  const ux = along.x / n, uy = along.y / n;                 // along OB (B→O)
  const vx = Math.cos(tangentAngle), vy = Math.sin(tangentAngle); // tangent direction
  // small square corner
  const p1 = { x: at.x + ux * size, y: at.y + uy * size };
  const p2 = { x: p1.x + vx * size, y: p1.y + vy * size };
  const p3 = { x: at.x + vx * size, y: at.y + vy * size };
  return (
    <path
      d={`M ${at.x} ${at.y} L ${p3.x} ${p3.y} L ${p2.x} ${p2.y} L ${p1.x} ${p1.y} Z`}
      fill="#F1F5F9" stroke="#9CA3AF" strokeWidth="1"
    />
  );
}
