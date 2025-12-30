// src/CyclicQuadAnimator.jsx
import React, { useMemo, useState, useEffect, useCallback } from "react";

/** Cyclic Quadrilateral: opposite angles are supplementary (a + c = 180°)
 * Steps
 * 0 — show cyclic quad ABCD, mark opposite inscribed angles a (∠BAD) and c (∠BCD)
 * 1 — show centre O and radii OB, OD. Show central angles x = ∠BOD (over chord BD)
 *      and y the reflex/other side so that x + y = 360°
 * 2 — tint wedges to show x = 2a and y = 2c (angle-at-centre theorem), display a + c = 180°
 * Includes captions + optional voiceover (Web Speech API).
 */

// ---------- narration ----------
const NARRATION = [
  {
    caption: "A, B, C, D lie on one circle: a cyclic quadrilateral.",
    voiceover:
      "Points A, B, C, and D lie on a circle, forming a cyclic quadrilateral. We mark two opposite angles: angle B A D at A, and angle B C D at C.",
  },
  {
    caption:
      "Chord BD subtends a central angle at O. Its two central angles x and y together make a full turn.",
    voiceover:
      "Draw the centre O. The chord B D determines a central angle at O. Taking both sides around O, we get two angles, x and y, that together make a full turn of three hundred and sixty degrees.",
  },
  {
    caption:
      "Angle at centre is twice angle at circumference → x = 2a and y = 2c ⇒ a + c = 180°.",
    voiceover:
      "By the angle at the centre theorem, x equals two times a, and y equals two times c. Since x plus y equals three hundred and sixty degrees, a plus c equals one hundred and eighty degrees. The opposite angles are supplementary.",
  },
];

const STEP_TO_LINES = [[0], [1], [2]];

// ---------- component ----------
export default function CyclicQuadAnimator({
  width = 1000,
  height = 760,
  centerX,
  centerY,
  radius,
}) {
  /* ---------- layout with room for captions ---------- */
  const viewW = width,
    viewH = height;
  const CAPTION_H = 72;
  const usableH = Math.max(220, viewH - CAPTION_H);
  const R0 = radius ?? Math.min(viewW, usableH) * 0.44;
  const R = R0 * 0.86;
  const cx = centerX ?? viewW / 2;
  const cy = (centerY ?? (CAPTION_H / 2 + usableH / 2)) - R * 0.08;

  /* ---------- helpers ---------- */
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const normDeg = (d) => (d % 360 + 360) % 360;
  const pOn = useCallback(
    (deg) => ({ x: cx + R * Math.cos(toRad(deg)), y: cy + R * Math.sin(toRad(deg)) }),
    [cx, cy, R]
  );
  const chord = (P, Q) => `M ${P.x} ${P.y} L ${Q.x} ${Q.y}`;
  const angAt = (P, Q) => normDeg(toDeg(Math.atan2(Q.y - P.y, Q.x - P.x)));

  // minor-sector wedge
  const wedgePath = (ctr, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg),
      a2 = normDeg(a2deg);
    let diff = normDeg(a2 - a1);
    if (diff > 180) {
      [a1, a2] = [a2, a1];
      diff = 360 - diff;
    }
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${ctr.x} ${ctr.y} L ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey} Z`;
  };

  const midAngle = (a1, a2) => {
    a1 = normDeg(a1);
    a2 = normDeg(a2);
    let diff = normDeg(a2 - a1),
      s = a1;
    if (diff > 180) {
      s = a2;
      diff = 360 - diff;
    }
    return normDeg(s + diff / 2);
  };

  /* ---------- points (convex cyclic quad) ---------- */
  // Arrange roughly: A at top, B at right-lower, C at left-lower, D at right
  const A = useMemo(() => pOn(270), [pOn]);
  const B = useMemo(() => pOn(20), [pOn]);
  const C = useMemo(() => pOn(160), [pOn]);
  const D = useMemo(() => pOn(330), [pOn]);
  const O = { x: cx, y: cy };

  /* ---------- storyboard state ---------- */
  const [step, setStep] = useState(0);
  const totalSteps = 3; // 0..2

  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const h = setInterval(() => setStep((s) => (s + 1) % totalSteps), 1800);
    return () => clearInterval(h);
  }, [playing]);

  /* ---------- labels for a (∠BAD) and c (∠BCD) ---------- */
  const aStart = angAt(A, B),
    aEnd = angAt(A, D); // ∠BAD
  const cStart = angAt(C, D),
    cEnd = angAt(C, B); // ∠BCD

  const aWedge = wedgePath(A, 26, aStart, aEnd);
  const cWedge = wedgePath(C, 26, cStart, cEnd);

  const aMid = midAngle(aStart, aEnd);
  const aLbl = { x: A.x + 32 * Math.cos(toRad(aMid)), y: A.y + 32 * Math.sin(toRad(aMid)) };

  const cMid = midAngle(cStart, cEnd);
  const cLbl = { x: C.x + 32 * Math.cos(toRad(cMid)), y: C.y + 32 * Math.sin(toRad(cMid)) };

  /* ---------- central angles over the *same chord* BD ---------- */
  const OBang = angAt(O, B);
  const ODang = angAt(O, D);

  // x = central angle ∠BOD (one side)
  const xWedge = wedgePath(O, 38, OBang, ODang);
  const xMid = midAngle(OBang, ODang);
  const xLbl = { x: O.x + 48 * Math.cos(toRad(xMid)), y: O.y + 48 * Math.sin(toRad(xMid)) };

  // y = the other way round (complement to full turn)
  const yWedge = wedgePath(O, 42, ODang, OBang); // reversed order picks the other side
  const yMid = midAngle(ODang, OBang);
  const yLbl = { x: O.x + 54 * Math.cos(toRad(yMid)), y: O.y + 54 * Math.sin(toRad(yMid)) };

  /* ---------- narration & voiceover ---------- */
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const speak = useCallback((text) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.pitch = 1.0;
    u.volume = 1.0;
    window.speechSynthesis.speak(u);
  }, []);
  const narrateForStep = useCallback(
    (s) => {
      const lines = STEP_TO_LINES[s] ?? [];
      const text = lines.map((i) => NARRATION[i].voiceover).join(" ");
      if (voiceEnabled && text) speak(text);
    },
    [voiceEnabled, speak]
  );
  useEffect(() => {
    narrateForStep(step);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [step, narrateForStep]);

  return (
    <div style={{ padding: 12 }}>
      {/* toolbar */}
      <div style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
        <button className="btn-xs" onClick={() => setStep((s) => Math.max(0, s - 1))}>
          Prev
        </button>
        <button className="btn-xs" onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}>
          Next
        </button>
        <button
          className="btn-xs"
          onClick={() => {
            setStep(0);
            setPlaying(false);
          }}
        >
          Reset
        </button>
        <button className="btn-xs" onClick={() => setPlaying((p) => !p)}>
          {playing ? "Pause" : "Play"}
        </button>
        <span style={{ fontSize: 12, color: "#475569" }}>Step {step} / {totalSteps - 1}</span>
        <span style={{ flex: 1 }} />
        <button className="btn-xs" onClick={() => setVoiceEnabled((v) => !v)}>
          {voiceEnabled ? "🔊 Voice On" : "🔇 Voice Off"}
        </button>
        <button className="btn-xs" onClick={() => narrateForStep(step)}>Replay</button>
      </div>

      {/* caption panel */}
      <div
        style={{
          margin: "6px 0 10px",
          padding: "8px 12px",
          background: "#F8FAFC",
          border: "1px solid #E2E8F0",
          borderRadius: 8,
          fontSize: 13,
          color: "#0f172a",
        }}
      >
        {(STEP_TO_LINES[step] ?? []).map((i) => (
          <div key={i} style={{ margin: "2px 0" }}>
            • {NARRATION[i].caption}
          </div>
        ))}
      </div>

      {/* stage */}
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="geom-stage"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Cyclic quadrilateral storyboard"
        style={{ touchAction: "none" }}
      >
        {/* grid */}
        <defs>
          <pattern id="grid-minor-cq" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          </pattern>
          <pattern id="grid-major-cq" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
          </pattern>
        </defs>
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor-cq)" />
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major-cq)" />

        {/* circle */}
        <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />

        {/* polygon ABCD */}
        <path d={`M ${A.x} ${A.y} L ${B.x} ${B.y} L ${D.x} ${D.y} L ${C.x} ${C.y} Z`} fill="#60A5FA" opacity="0.14" />

        {/* sides + chord BD */}
        <path d={chord(A, B)} stroke="#2563EB" strokeWidth="3" fill="none" />
        <path d={chord(B, D)} stroke="#2563EB" strokeWidth="3" fill="none" />
        <path d={chord(D, C)} stroke="#2563EB" strokeWidth="3" fill="none" />
        <path d={chord(C, A)} stroke="#16A34A" strokeWidth="2" fill="none" />
        <path d={chord(B, D)} stroke="#EF4444" strokeWidth="3" fill="none" opacity="0.9" />

        {/* Step 0: mark opposite inscribed angles a and c */}
        {step === 0 && (
          <>
            <path d={aWedge} fill="#3B82F6" opacity="0.22" stroke="#3B82F6" strokeWidth="2" />
            <text x={aLbl.x} y={aLbl.y} fontSize="12" textAnchor="middle" fill="#1e40af">a</text>

            <path d={cWedge} fill="#3B82F6" opacity="0.22" stroke="#3B82F6" strokeWidth="2" />
            <text x={cLbl.x} y={cLbl.y} fontSize="12" textAnchor="middle" fill="#1e40af">c</text>
          </>
        )}

        {/* Step 1: show centre & central angles x, y around chord BD */}
        {step >= 1 && (
          <>
            {/* centre & radii */}
            <path d={chord(O, B)} stroke="#94A3B8" strokeWidth="2" fill="none" />
            <path d={chord(O, D)} stroke="#94A3B8" strokeWidth="2" fill="none" />
            <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
            <text x={cx + 10} y={cy + 4} className="geom-label">O</text>

            {/* the two central wedges over the same chord BD */}
            <path d={xWedge} fill="#FB923C" opacity="0.28" stroke="#FB923C" strokeWidth="2" />
            <text x={xLbl.x} y={xLbl.y} fontSize="12" textAnchor="middle" fill="#9a3412">x</text>

            <path d={yWedge} fill="#FDBA74" opacity="0.28" stroke="#FB923C" strokeWidth="2" />
            <text x={yLbl.x} y={yLbl.y} fontSize="12" textAnchor="middle" fill="#9a3412">y</text>
          </>
        )}

        {/* Step 2: relate x=2a and y=2c, then conclude a+c=180 */}
        {step >= 2 && (
          <>
            {/* highlight the inscribed angles again */}
            <path d={aWedge} fill="#3B82F6" opacity="0.22" stroke="#3B82F6" strokeWidth="2" />
            <path d={cWedge} fill="#3B82F6" opacity="0.22" stroke="#3B82F6" strokeWidth="2" />

            {/* annotate equalities */}
            <text x={aLbl.x} y={aLbl.y} fontSize="12" textAnchor="middle" fill="#1e40af">a</text>
            <text x={cLbl.x} y={cLbl.y} fontSize="12" textAnchor="middle" fill="#1e40af">c</text>
            <text x={xLbl.x} y={xLbl.y - 10} fontSize="12" textAnchor="middle" fill="#9a3412">x = 2a</text>
            <text x={yLbl.x} y={yLbl.y + 14} fontSize="12" textAnchor="middle" fill="#9a3412">y = 2c</text>

            {/* conclusion */}
            <text
              x={cx}
              y={cy - R * 0.55}
              textAnchor="middle"
              style={{ fontSize: 16, fontWeight: 700 }}
              fill="#0f172a"
            >
              a + c = 180°
            </text>
          </>
        )}

        {/* point handles */}
        <Handle P={A} label="A" color="#16A34A" />
        <Handle P={B} label="B" color="#2563EB" />
        <Handle P={C} label="C" color="#2563EB" />
        <Handle P={D} label="D" color="#2563EB" />
      </svg>
    </div>
  );
}

/* ---------- small atom ---------- */
function Handle({ P, label, color }) {
  return (
    <>
      <circle cx={P.x} cy={P.y} r={7} fill={color} />
      <text x={P.x + 10} y={P.y - 10} className="geom-label">
        {label}
      </text>
    </>
  );
}
