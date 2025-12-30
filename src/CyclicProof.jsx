// src/CyclicProof.jsx
import React, { useMemo, useState, useEffect, useCallback } from "react";

/** Cyclic Quadrilateral Theorem storyboard
 * 0 — Show cyclic quadrilateral ABCD (base picture)
 * 1 — Subset ABD: chord BD, a = ∠BAD, x = minor ∠BOD  (x = 2a)
 * 2 — Subset BCD: chord BD, c = ∠BCD, y = reflex ∠BOD (y = 2c)
 * 3 — Combine: show BOTH arcs about O (minor red + major dark), so x + y = 360° ⇒ a + c = 180°
 */

// ---------- colours (Tailwind snapshots) ----------
// ---------- colours (Tailwind snapshots) ----------
const COL = {
  lineBlue: "#2563EB",
  lineGreen: "#16A34A",
  lineGray:  "#94A3B8",
  circle:    "#0F172A",
  lightFill: "#60A5FA",
  aWedge:    "#3B82F6",
  xWedge:    "#FB923C",
  textDark:  "#0F172A",
  textBlue:  "#1E40AF",
  textOrange:"#9A3412",
  red:       "#EF4444",

  // NEW — mints used in Steps 1–3
  mintLight: "#A7F3D0",   // light mint
  mintDark:  "#34D399",   // darker mint
};



// narration (caption + optional Web Speech text)
const NARR = [
  {
    cap: "ABCD is a cyclic quadrilateral — all four vertices lie on one circle.",
    v: "ABCD is a cyclic quadrilateral. We will relate the inscribed angles at A and C through the same chord B D.",
  },
  {
    cap: "Subset ABD: minor arc BD (red). x is the minor central angle, so x = 2a.",
    v: "Focus on triangle A B D. The chord B D makes an inscribed angle a at A, and the minor central angle x at the centre O. By the angle at the centre theorem, x equals two a.",
  },
  {
    cap: "Subset BCD: minor arc BD stays red; y is the reflex central angle, so y = 2c.",
    v: "Now look at triangle B C D. The same chord B D also subtends angle c at C. The central angle that corresponds is the reflex angle y at O, which equals two c.",
  },
  {
    cap: "Combine: draw BOTH arcs about O — minor red & major dark. Then x + y = 360°, so a + c = 180°.",
    v: "Combining both central angles, x plus y is a full turn, three hundred sixty degrees. Since x equals two a and y equals two c, we get two a plus two c equals three sixty. Therefore a plus c equals one hundred eighty degrees — opposite angles in a cyclic quadrilateral are supplementary.",
  },
];

// which narration lines to read per step
const STEP_LINES = [[0], [1], [2], [3]];

export default function CyclicProof({
  width = 1000,
  height = 760,
  centerX,
  centerY,
  radius,
  circleScale = 0.64,
  liftPx = 80,
  diagramOffsetX = -140,   // ← move the circle left (negative = left)
  notePadRight = 220,       // ← visual margin for notes area on the right
}) {


  // Global time scale for animations (1 = current speed, 2 = half as fast, 0.75 = faster)
const TIME_SCALE = 2.2;               // ← try 1.8–2.2 for slower
const T = (ms) => Math.round(ms * TIME_SCALE);

// Put this near top of component or in your CSS file
const fade = (on, extra = {}) => ({
  opacity: on ? 1 : 0,
  transition: `opacity ${T(420)}ms ease`,
  ...extra,
});




  // layout (leave room for captions)
    const CAP_H = 70;
  const viewW = width, viewH = height;

  // where the circle is drawn
  const cx = (centerX ?? viewW / 2) + diagramOffsetX;
  const usableH = Math.max(220, viewH - CAP_H);
  const R0 = radius ?? Math.min(viewW - notePadRight, usableH) * 0.44;
  const R  = R0 * circleScale;

  // base center, then lift upward by liftPx
  const cyBase = (centerY ?? (CAP_H / 2 + usableH / 2)) - R * 0.04;
  const cy = cyBase - liftPx;



  // helpers
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const normDeg = (d) => (d % 360 + 360) % 360;
  const pOn = useCallback(
    (deg) => ({ x: cx + R * Math.cos(toRad(deg)), y: cy + R * Math.sin(toRad(deg)) }),
    [cx, cy, R]
  );
  const chord = (P, Q) => `M ${P.x} ${P.y} L ${Q.x} ${Q.y}`;
  const angAt = (P, Q) => normDeg(toDeg(Math.atan2(Q.y - P.y, Q.x - P.x)));

  // minor-sector wedge (≤ 180°)
  const wedgePath = (ctr, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg), a2 = normDeg(a2deg);
    let diff = (a2 - a1 + 360) % 360;
    if (diff > 180) { [a1, a2] = [a2, a1]; diff = (a2 - a1 + 360) % 360; }
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${ctr.x} ${ctr.y} L ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey} Z`;
  };

  // reflex (> 180°) central wedge between a1 and a2 about ctr
  const wedgePathReflex = (ctr, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg), a2 = normDeg(a2deg);
    let sweep = (a2 - a1 + 360) % 360;
    if (sweep <= 180) { [a1, a2] = [a2, a1]; sweep = (a2 - a1 + 360) % 360; }
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${ctr.x} ${ctr.y} L ${sx} ${sy} A ${r} ${r} 0 1 1 ${ex} ${ey} Z`;
  };

  // minor & major circle arcs (no radius lines)
  const arcPathMinor = (ctr, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg), a2 = normDeg(a2deg);
    let sweep = (a2 - a1 + 360) % 360;
    if (sweep > 180) [a1, a2] = [a2, a1];
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;
  };
  const arcPathMajor = (ctr, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg), a2 = normDeg(a2deg);
    let sweep = (a2 - a1 + 360) % 360;
    if (sweep <= 180) [a1, a2] = [a2, a1]; // force large-arc
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${sx} ${sy} A ${r} ${r} 0 1 1 ${ex} ${ey}`;
  };

  // points (ordered nicely: A top; D left-below; C bottom; B right-below)
  // points (A top; C bottom; D below-left; B below-right)
    const A = useMemo(() => pOn(270), [pOn]); // top
    const C = useMemo(() => pOn( 90), [pOn]); // bottom (opposite A)

    // ↓↓↓ use angles with positive sine so they sit below O
    const D = useMemo(() => pOn(150), [pOn]); // below-left
    const B = useMemo(() => pOn( 30), [pOn]); // below-right

    const O = { x: cx, y: cy };


  // storyboard
  const [step, setStep] = useState(0);
  const totalSteps = 4; // 0..3
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const h = setInterval(() => setStep((s) => (s + 1) % totalSteps), 1800);
    return () => clearInterval(h);
  }, [playing]);

  // Step 2 animation flags
const [s2AHidden, setS2AHidden] = useState(false);       // fade out A content
const [s2ShowMajorArc, setS2ShowMajorArc] = useState(false);
const [s2ShowReflex, setS2ShowReflex] = useState(false);
const [s2ShowFills, setS2ShowFills] = useState(false);
const [s2ShowCStuff, setS2ShowCStuff] = useState(false); // C point + CB/CD + arc at C


  // angles & wedges for ABD (a, x[minor])
  const aStart = angAt(A, B), aEnd = angAt(A, D);
  const aWedge = wedgePath(A, 26, aStart, aEnd);
  const aMid = useMemo(() => {
    let m = (aStart + ((aEnd - aStart + 360) % 360 <= 180 ? (aEnd - aStart + 360) % 360 : -((aStart - aEnd + 360) % 360)) / 2);
    return normDeg(m);
  }, [aStart, aEnd]);
  const aLbl = { x: A.x + 32 * Math.cos(toRad(aMid)), y: A.y + 32 * Math.sin(toRad(aMid)) };

  const aB = angAt(O, B), aD = angAt(O, D);
  const xWedgeMinor = wedgePath(O, 40, aB, aD);           // minor
  const xMid = useMemo(() => {
    let a1 = normDeg(aB), a2 = normDeg(aD);
    let diff = (a2 - a1 + 360) % 360; if (diff > 180) diff = 360 - diff;
    const start = ((a2 - a1 + 360) % 360 <= 180) ? a1 : a2;
    return normDeg(start + diff / 2);
  }, [aB, aD]);
  const xLbl = { x: O.x + 48 * Math.cos(toRad(xMid)), y: O.y + 48 * Math.sin(toRad(xMid)) };

  // angles & wedges for BCD (c, y[reflex])
  const cStart = angAt(C, D), cEnd = angAt(C, B);
  const cWedge = wedgePath(C, 26, cStart, cEnd);
  const cMid = useMemo(() => {
    let a1 = normDeg(cStart), a2 = normDeg(cEnd);
    let diff = (a2 - a1 + 360) % 360; if (diff > 180) diff = 360 - diff;
    const start = ((a2 - a1 + 360) % 360 <= 180) ? a1 : a2;
    return normDeg(start + diff / 2);
  }, [cStart, cEnd]);

  // --- Step 1 animation controller (0..4) ---
    const [s1Phase, setS1Phase] = useState(0);
    useEffect(() => {
      if (step !== 1) { setS1Phase(0); return; } // reset when leaving Step 1
    }, [step]);

    // Timing controls (tweak to taste)
// Timing controls (now scaled by TIME_SCALE via T())
const STEP2_FADE_A   = T(700);  // fade out A content
const STEP2_ARC_FLIP = T(520);  // wait before showing major arc
const STEP2_REFLEX   = T(720);  // wait before showing reflex wedge
const STEP2_FILLS    = T(520);  // wait before mint fills
const STEP2_C_REVEAL = T(720);  // wait before C + arcs/edges


useEffect(() => {
  // Reset flags whenever we leave step 2
  if (step !== 2) {
    setS2AHidden(false);
    setS2ShowMajorArc(false);
    setS2ShowReflex(false);
    setS2ShowFills(false);
    setS2ShowCStuff(false);
    return;
  }

  // Sequence: A-out → major-arc → reflex wedge + fills → C-in
  setS2AHidden(true);
  const t1 = setTimeout(() => setS2ShowMajorArc(true), STEP2_FADE_A);
  const t2 = setTimeout(() => setS2ShowReflex(true), STEP2_FADE_A + STEP2_ARC_FLIP);
  const t3 = setTimeout(() => setS2ShowFills(true), STEP2_FADE_A + STEP2_ARC_FLIP + STEP2_REFLEX);
  const t4 = setTimeout(() => setS2ShowCStuff(true),
    STEP2_FADE_A + STEP2_ARC_FLIP + STEP2_REFLEX + STEP2_FILLS
  );

  return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
}, [step]);


  const cLbl = { x: C.x + 32 * Math.cos(toRad(cMid)), y: C.y + 32 * Math.sin(toRad(cMid)) };

  const yWedgeReflex = wedgePathReflex(O, 46, aB, aD);    // reflex
  const yMid = useMemo(() => {
    let a1 = normDeg(aB), a2 = normDeg(aD);
    let sweep = (a2 - a1 + 360) % 360; if (sweep <= 180) sweep = 360 - sweep;
    // mid of reflex: take start of reflex (the one making >180 CCW from a1 to a2) and add sweep/2
    const start = ((a2 - a1 + 360) % 360) > 180 ? a1 : a2;
    return normDeg(start + sweep / 2);
  }, [aB, aD]);
  const yLbl = { x: O.x + 56 * Math.cos(toRad(yMid)), y: O.y + 56 * Math.sin(toRad(yMid)) };

  // arcs: we’ll always draw the MINOR arc BD in red on steps 1/2/3 (per request)
  const arcBD_minor = useMemo(() => arcPathMinor(O, R, aB, aD), [O, R, aB, aD]);
  const arcBD_major = useMemo(() => arcPathMajor(O, R, aB, aD), [O, R, aB, aD]);

  // narration + voice
  const [voiceOn, setVoiceOn] = useState(true);
  const speak = useCallback((text) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0; u.pitch = 1.0; u.volume = 1.0;
    window.speechSynthesis.speak(u);
  }, []);

  const arcAtPointMinor = (px, py, r, a1deg, a2deg) => {
  const norm = (d) => (d % 360 + 360) % 360;
  const toRad = (d) => (d * Math.PI) / 180;
  let a1 = norm(a1deg), a2 = norm(a2deg);
  let sweep = (a2 - a1 + 360) % 360;
  if (sweep > 180) [a1, a2] = [a2, a1];          // force minor arc
  const sx = px + r * Math.cos(toRad(a1));
  const sy = py + r * Math.sin(toRad(a1));
  const ex = px + r * Math.cos(toRad(a2));
  const ey = py + r * Math.sin(toRad(a2));
  return `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;
};

  const narrate = useCallback((s) => {
    const ids = STEP_LINES[s] ?? [];
    const text = ids.map(i => NARR[i].v).join(" ");
    if (voiceOn && text) speak(text);
  }, [voiceOn, speak]);
  useEffect(() => {
    narrate(step);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [step, narrate]);

  const poly = (...pts) =>
  `M ${pts.map(p => `${p.x} ${p.y}`).join(" L ")} Z`;

  // ------- tiny note helper (top-right lines) -------
// ------- cumulative notes (persist across steps) -------
const stepNoteLines = (s) => {
  const out = [];
  if (s >= 1) {
    out.push("Step 1:  x = 2a");
  }
  if (s >= 2) {
    out.push(
      "Step 2:  y = 2c",
      
    );
  }
  if (s >= 3) {
    out.push(
      "Step 3: x + y = 360°",
      "2a + 2c = 360°",
      "a + c = 180°",
      "a + b + c + d = 360° ",
       "⇒ b + d = 180°");
  }
  return out;
};

const NOTE_BODY_SIZE = 26;   // normal lines
const NOTE_STEP_SIZE = 26;   // "Step N:" lines
const NOTE_LINE_GAP  = 6;    // extra vertical padding

function StepNote({ stepIdx }) {
  const lines = stepNoteLines(stepIdx);
  if (!lines.length) return null;

  const lineH = Math.max(NOTE_BODY_SIZE, NOTE_STEP_SIZE) + NOTE_LINE_GAP;

  return (
    <g transform={`translate(${viewW - 16}, ${CAP_H + 22})`} style={{ pointerEvents: "none" }}>
      {lines.map((ln, i) => {
        const isStep = ln.startsWith("Step");
        return (
          <text
            key={i}
            x={0}
            y={i * lineH}
            textAnchor="end"
            fontSize={isStep ? NOTE_STEP_SIZE : NOTE_BODY_SIZE}
            fontWeight={isStep ? 800 : 500}
            fill="#0F172A"
          >
            {ln}
          </text>
        );
      })}
    </g>
  );
}



  // --- AnimatedStroke: draws an SVG path from nothing to full length ---
function AnimatedStroke({
  d,                   // path "d"
  stroke = "#000",
  strokeWidth = 2,
  dur = 600,           // ms
  delay = 0,           // ms
  onDone = () => {},
  dashPad = 2,         // tiny padding to avoid visible cap gap
}) {
  const ref = React.useRef(null);
  const [ready, setReady] = React.useState(false);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const L = el.getTotalLength() + dashPad;
    el.style.strokeDasharray = `${L}`;
    el.style.strokeDashoffset = `${L}`;
    // kick the animation after paint
    const t = setTimeout(() => {
      setReady(true);
      el.style.transition = `stroke-dashoffset ${dur}ms ease`;
      el.style.strokeDashoffset = "0";
    }, delay);
    const done = () => onDone();
    el.addEventListener("transitionend", done, { once: true });
    return () => { clearTimeout(t); el.removeEventListener("transitionend", done); };
  }, [d, dur, delay, onDone, dashPad]);

  return (
    <path
      ref={ref}
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      style={{ willChange: "stroke-dashoffset" }}
    />
  );
}



  return (
    <div style={{ padding: 12 }}>
      {/* toolbar */}
      <div style={{ display:"flex", gap:8, marginBottom:6, alignItems:"center" }}>
        <button className="btn-xs" onClick={() => setStep(s => Math.max(0, s-1))}>Prev</button>
        <button className="btn-xs" onClick={() => setStep(s => Math.min(totalSteps-1, s+1))}>Next</button>
        <button className="btn-xs" onClick={() => { setStep(0); setPlaying(false); }}>Reset</button>
        <button className="btn-xs" onClick={() => setPlaying(p => !p)}>{playing ? "Pause" : "Play"}</button>
        <span style={{ fontSize:12, color:"#475569" }}>Step {step} / {totalSteps - 1}</span>
        <span style={{ flex:1 }} />
        <button className="btn-xs" onClick={() => setVoiceOn(v => !v)}>{voiceOn ? "🔊 Voice On" : "🔇 Voice Off"}</button>
        <button className="btn-xs" onClick={() => narrate(step)}>Replay</button>
      </div>

      {/* captions */}
      <div style={{
        margin:"6px 0 10px", padding:"8px 12px",
        background:"#F8FAFC", border:"1px solid #E2E8F0", borderRadius:8,
        fontSize:13, color:COL.textDark
      }}>
        {(STEP_LINES[step] ?? []).map(i => (
          <div key={i} style={{ margin:"2px 0" }}>• {NARR[i].cap}</div>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="geom-stage"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Cyclic quadrilateral proof storyboard"
        style={{ touchAction:"none" }}
      >
        {/* grid */}
        <defs>
          <pattern id="grid-minor-cyc" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          </pattern>
          <pattern id="grid-major-cyc" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
          </pattern>
        </defs>
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor-cyc)" />
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major-cyc)" />

        {/* circle */}
        <circle cx={cx} cy={cy} r={R} fill="#fff" stroke={COL.circle} strokeWidth="2" />

        {/* base quad ABCD (Step 0 shows only this) */}
       {/* base quad ABCD — fill only on Step 0 (no fill in steps 1/2/3) */}
       {/* base quad ABCD — fill only on Step 0 */}
{/* Base quad ABCD */}
{/* base quad ABCD (Step 0 only) */}
{step === 0 && (
  <>
    <path d={`M ${A.x} ${A.y} L ${B.x} ${B.y} L ${C.x} ${C.y} L ${D.x} ${D.y} Z`} fill={COL.lightFill} opacity="0.14" />
    <path d={chord(A, B)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
    <path d={chord(B, C)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
    <path d={chord(C, D)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
    <path d={chord(D, A)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
  </>
)}

    {/* CB: hidden on Step 1 */}
      {step !== 1 && (
        <path d={chord(B, C)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
      )}

      {/* CD: dashed/faint on Step 1, normal otherwise */}
     /* Step 1 — ABD focus (no C/CB; arc BD red; fills: A-D-O-B light, sector O-B-arcBD-D dark) */
   {/* Step 1 — animate: OB ➜ OD, then show central angle & hide C-edges, then show ∠a */}
{step === 1 && (
  <>
    {/* Circle & static AB/AD edges remain visible (context) */}
    {/* (Your outer circle is already drawn above this block) */}
    <path d={chord(A, B)} stroke={COL.lineBlue} strokeWidth="3" />
    <path d={chord(D, A)} stroke={COL.lineBlue} strokeWidth="3" />

    {/* 1) Draw OB */}
    <AnimatedStroke
      d={chord(O, B)}
      stroke={COL.lineGray}
      strokeWidth={2}
      dur={650}
      delay={50}
      onDone={() => setS1Phase((p) => Math.max(p, 1))}
    />

    {/* 2) Draw OD (starts after OB finishes) */}
    {s1Phase >= 1 && (
      <AnimatedStroke
        d={chord(O, D)}
        stroke={COL.lineGray}
        strokeWidth={2}
        dur={650}
        delay={40}
        onDone={() => setS1Phase((p) => Math.max(p, 2))}
      />
    )}

    {/* 3) Central angle x (minor, at O) fades in after OD */}
    {s1Phase >= 2 && (
      <>
        <path
          d={xWedgeMinor}
          fill={COL.xWedge}
          stroke={COL.xWedge}
          strokeWidth="2"
          opacity={0.28}
          style={{ transition: "opacity 300ms ease" }}
        />
        <text
          x={xLbl.x}
          y={xLbl.y}
          fontSize="24"
          textAnchor="middle"
          fill={COL.textOrange}
          style={{ opacity: 1, transition: "opacity 300ms ease" }}
        >
          x
        </text>
      </>
    )}

    {/* 4) While we are still animating, keep C/BC/DC visible; after x shows, hide them */}
    {s1Phase < 3 && (
      <>
        <path d={chord(D, C)} stroke={COL.lineBlue} strokeWidth="3" />
        <path d={chord(C, B)} stroke={COL.lineBlue} strokeWidth="3" />
        <Handle P={C} label="C" color={COL.lineBlue} />
      </>
    )}
    {/* schedule the hide one tick later (small delay for nicer feel) */}
    {s1Phase === 2 && (
      <React.Fragment>
        {setTimeout(() => setS1Phase(3), 120) && null}
      </React.Fragment>
    )}

    {/* 5) Minor arc BD (red) appears once C is hidden */}
    {s1Phase >= 3 && (
      <path d={arcBD_minor} stroke={COL.red} strokeWidth="3" fill="none" />
    )}

    {/* 6) Fills: top ABDO light-mint, bottom ODB darker-mint — after C is hidden */}
    {s1Phase >= 3 && (
      <>
       <text
          x={xLbl.x}
          y={xLbl.y}
          fontSize="24"
          textAnchor="middle"
          fill={COL.textOrange}
          style={{ opacity: 1, transition: "opacity 300ms ease" }}
        >
          x
        </text>
        {/* top A–D–O–B (light) */}
        <path d={`M ${A.x} ${A.y} L ${D.x} ${D.y} L ${O.x} ${O.y} L ${B.x} ${B.y} Z`}
              fill={COL.mintLight} opacity="0.22" />
        {/* bottom O–D–B (darker) */}
        <path d={`M ${O.x} ${O.y} L ${D.x} ${D.y} L ${B.x} ${B.y} Z`}
              fill={COL.mintDark} opacity="0.22" />
      </>
    )}

    {/* 7) Subtended angle at A (blue wedge + 'a') appears last */}
    {s1Phase >= 3 && (
      <>
        <path d={aWedge} fill={COL.aWedge} opacity="0.22" stroke={COL.aWedge} strokeWidth="2" />
        <text x={aLbl.x} y={aLbl.y} fontSize="24" textAnchor="middle" fill={COL.textBlue}>a</text>
      </>
    )}

    {/* Always show handles/labels for A, B, D; C is hidden after phase 3 */}
    <Handle P={A} label="A" color="#16A34A" />
    <Handle P={B} label="B" color={COL.lineBlue} />
    <Handle P={D} label="D" color={COL.lineBlue} />
     <StepNote stepIdx={1} />
  </>
)}


          {/* Step 2 — BCD focus (show MAJOR arc BD on top; fill bottom sector light) */}
          {/* Step 2 — BCD focus */}
{/* Step 2 — BCD focus (no A; major arc BD in red; bottom fill only inside O–D–B–C) */}
{/* Step 2 — BCD focus (no A; major arc BD in red; bottom area filled cleanly) */}
{step === 2 && (
  <>
    {/* 2a) A-content fades OUT */}
    <g style={fade(!s2AHidden)}>
      {/* Anything belonging to A goes here (AB, AD, label A, wedge 'a', minor wedge 'x') */}
      {/* We only render AB/AD here for the fade-out; their "base quad" strokes are still drawn above,
          but Step 2 will visually kick them out quickly. */}
      <path d={chord(A, B)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
      <path d={chord(D, A)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
      {/* If you still render the tiny A wedge/label in Step 2 elsewhere, guard them so they inherit this fade */}
    </g>

    {/* 2b) Core skeleton that remains: OB & OD, chord BD removed (as requested) */}
    <path d={chord(O, B)} stroke={COL.lineGray} strokeWidth="2" />
    <path d={chord(O, D)} stroke={COL.lineGray} strokeWidth="2" />

    {/* 2c) ARC FLIP: show the MAJOR red arc BD (upper side).
            We keep the minor arc hidden here, only the major arc fades in. */}
    <g style={fade(s2ShowMajorArc)}>
      <path d={arcBD_major} stroke={COL.red} strokeWidth="3" fill="none" />
    </g>

    {/* 2d) REFLEX central wedge 'y' (in orange) */}
    <g style={fade(s2ShowReflex)}>
      <path d={yWedgeReflex} fill={COL.xWedge} opacity="0.28" stroke={COL.xWedge} strokeWidth="2" />
      <text x={yLbl.x} y={yLbl.y} fontSize="24" textAnchor="middle" fill={COL.textOrange}>y</text>
    </g>

    {/* 2e) FILLS: upper (major) dark-mint; lower O-D-C-B light-mint */}
    {s2ShowFills && (
      <>
        {/* upper fill: whole circle sector of the major arc (use a big polygon fan from O) */}
        <path
          d={`M ${O.x} ${O.y} L ${D.x} ${D.y}
              A ${R} ${R} 0 1 1 ${B.x} ${B.y} Z`}
          fill="#A7F3D0"  /* dark mint */
          opacity="0.28"
        />

        {/* lower fill: O-D-C-B (light mint) */}
        <path
          d={`M ${O.x} ${O.y} L ${D.x} ${D.y} L ${C.x} ${C.y} L ${B.x} ${B.y} Z`}
          fill="#CCFBEF"  /* lighter mint */
          opacity="0.9"
        />
      </>
    )}

    {/* 2f) C stuff enters last: point C, blue sides CD & CB, and blue subtended arc at C */}
    <g style={fade(s2ShowCStuff)}>
      <path d={chord(C, D)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />
      <path d={chord(C, B)} stroke={COL.lineBlue} strokeWidth="3" fill="none" />

      {/* Blue inscribed arc at C (∠BCD). Reuse your cWedge/cLbl if you like, or draw a thin arc: */}
      <path d={arcPathMinor(C, 26, angAt(C, D), angAt(C, B))}
            stroke={COL.lineBlue} strokeWidth="3" fill="none" />
      <text x={cLbl.x} y={cLbl.y} fontSize="24" textAnchor="middle" fill={COL.textBlue}>c</text>

      {/* C handle/label */}
      <Handle P={C} label="C" color={COL.lineBlue} />
    </g>
    <StepNote stepIdx={2} />

  </>
)}

{/* Step 3 — combine: BOTH arcs about O (minor red + major dark), x (minor) & y (reflex) */}
{step === 3 && (
  <>
    {/* helper radii to O */}
    <path d={chord(O, B)} stroke={COL.lineGray} strokeWidth="2" />
    <path d={chord(O, D)} stroke={COL.lineGray} strokeWidth="2" />

    {/* boundary chords of the quad so the whole shape is visible */}
    <path d={chord(B, D)} stroke={COL.lineBlue} strokeWidth="3" />
    <path d={chord(A, B)} stroke={COL.lineBlue} strokeWidth="3" />
    <path d={chord(C, B)} stroke={COL.lineBlue} strokeWidth="3" />
    <path d={chord(C, D)} stroke={COL.lineBlue} strokeWidth="3" />
    <path d={chord(D, A)} stroke={COL.lineBlue} strokeWidth="3" />

    {/* BOTH arcs for chord BD */}
    <path d={arcBD_minor} stroke={COL.red} strokeWidth="3" fill="none" />
    <path d={arcBD_major} stroke={COL.circle} strokeWidth="2" fill="none" />

    {/* CENTRAL wedges — draw first so labels sit on top */}
    <path d={yWedgeReflex} fill={COL.xWedge} opacity="0.22" stroke={COL.xWedge} strokeWidth="2" />
    <path d={xWedgeMinor} fill={COL.xWedge} opacity="0.28" stroke={COL.xWedge} strokeWidth="2" />

    {/* CENTRAL labels x, y */}
    <text x={xLbl.x} y={xLbl.y} fontSize="24" textAnchor="middle" fill={COL.textOrange} style={{fontWeight:700}}>
      x
    </text>
    <text x={yLbl.x} y={yLbl.y} fontSize="24" textAnchor="middle" fill={COL.textOrange} style={{fontWeight:700}}>
      y
    </text>

    {/* INSCRIBED wedges a, c */}
    <path d={aWedge} fill={COL.aWedge} opacity="0.22" stroke={COL.aWedge} strokeWidth="2" />
    <text x={aLbl.x} y={aLbl.y} fontSize="24" textAnchor="middle" fill={COL.textBlue}>a</text>

    <path d={cWedge} fill={COL.aWedge} opacity="0.22" stroke={COL.aWedge} strokeWidth="2" />
    <text x={cLbl.x} y={cLbl.y} fontSize="24" textAnchor="middle" fill={COL.textBlue}>c</text>

    {/* headline inside the disk (optional; keep if you like) */}
   
    <StepNote stepIdx={3} />
  </>
)}


  
    {/* Bottom region O–D–C–B 
    <path d={poly(O, D, C, B)} fill={COL.mintLight} opacity="0.26" />

     Central sectors: x (minor) + y (reflex) */}
   



        {/* centre + labels (shown on all steps) */}
        <circle cx={cx} cy={cy} r="4" fill={COL.circle} />
        <text x={cx + 10} y={cy + 4} className="geom-label">O</text>
       {step !== 2 && <Handle P={A} label="A" color="#16A34A" />} 
        <Handle P={B} label="B" color={COL.lineBlue} />
       {step !== 1 && <Handle P={C} label="C" color={COL.lineBlue} />}  {/* hide C on step 1 */}
        <Handle P={D} label="D" color={COL.lineBlue} />
      </svg>
    </div>
  );
}

/* ---------- small atom ---------- */
function Handle({ P, label, color }) {
  return (
    <>
      <circle cx={P.x} cy={P.y} r={7} fill={color} />
      <text x={P.x + 10} y={P.y - 10} className="geom-label">{label}</text>
    </>
  );
}
