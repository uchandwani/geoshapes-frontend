// src/ExteriorAngleAnimator.jsx
import React, { useMemo, useState, useEffect, useCallback } from "react";

/**
 * Exterior-angle storyboard (Ext angle tab)
 * - Red CB arc (that always avoids A) is drawn in ALL steps.
 * 0 — base diagram (filled ∠CAB, filled ∠COB)
 * 1 — tint △AOB and animate bisector A→D (guide only)
 * 2 — show D on chord BC, fill △DOB darker blue + exterior/interior wedges
 * 3 — Flip △ADB across AD (animate B → B′), tint ∠ACO same as ∠ABO,
 *     and show ∠BAC = ½·∠BOC
 */
export default function ExteriorAngleAnimator({
  width = 1000,
  height = 1200,
  centerX,
  centerY,
  radius,
}) {


// --- Narration script ---
const NARRATION = [
  {
    caption: "Same chord AB → central angle ∠BOC & subtended angle ∠BAC.",
    voiceover:
      "Two angles stand on chord A B: the central angle B O C at O and the subtended angle B A C at the circumference.",
  },
  {
    caption: "Draw AD through O; it bisects ∠CAB and ∠COB.",
    voiceover:
      "Send a line A D from A through the centre O. In this symmetric setting it bisects both angle C A B and angle C O B.",
  },
  {
    caption: "OA = OB ⇒ △AOB is isosceles ⇒ ∠BAO = ∠ABO.",
    voiceover:
      "Since O A and O B are radii, triangle A O B is isosceles; its base angles are equal.",
  },
  {
    caption: "Exterior-angle theorem: ∠BOD = ∠BAO + ∠ABO = 2·∠BAO.",
    voiceover:
      "Extending A O to D makes angle B O D an exterior angle of triangle A O B. The exterior angle equals the sum of the two opposite interior angles; those are equal, so B O D equals two times B A O.",
  },
  {
    caption:
      "Halves match: ∠AOB is half of ∠BOD; AD also halves ∠COB and ∠CAB. Hence, ∠BOC is double of ∠BAC",
    voiceover:
      "Because A D bisects the central and subtended angles, each splits into two equal halves. The exterior angle is double the interior at O, so angle B A C is half of angle B O C. We tint the matching halves with the same colours.",
  },
];

// Which narration lines go with each storyboard step (0..3)
const STEP_TO_LINES = [
  [0],      // step 0: base diagram
  [1, 2],   // step 1: draw AD + isosceles fact
  [3],      // step 2: exterior-angle at O
  [4],      // step 3: flip + concluding statement
];




  /* ---------- layout ---------- */
  const viewW = width, viewH = height;
  const R0 = radius ?? Math.min(viewW, viewH) * 0.42;
  const R  = R0 * 0.8;
  const cx = centerX ?? viewW / 2;
  const cy = (centerY ?? viewH / 2) - R * 0.22;

  /* ---------- helpers ---------- */
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const normDeg = (d) => (d % 360 + 360) % 360;
  const pOn = useCallback(
    (deg) => ({ x: cx + R * Math.cos(toRad(deg)), y: cy + R * Math.sin(toRad(deg)) }),
    [cx, cy, R]
  );

  // A at top, B right-lower, C left-lower
  const A = useMemo(() => pOn(270), [pOn]);
  const B = useMemo(() => pOn( 20), [pOn]);
  const C = useMemo(() => pOn(160), [pOn]);
  const O = { x: cx, y: cy };

  const angleBetween = (P, X, Y) => {
    const v1x = X.x - P.x, v1y = X.y - P.y;
    const v2x = Y.x - P.x, v2y = Y.y - P.y;
    const dot = v1x * v2x + v1y * v2y;
    const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
    if (!n1 || !n2) return 0;
    const c = Math.min(1, Math.max(-1, dot / (n1 * n2)));
    return Math.abs(toDeg(Math.acos(c)));
  };

  const centralCOB   = useMemo(() => angleBetween(O, C, B), [C, B, O]);
  const inscribedAtA = useMemo(() => angleBetween(A, C, B), [A, B, C]);

  const angAt = (P, Q) => normDeg(toDeg(Math.atan2(Q.y - P.y, Q.x - P.x)));
  const chord = (P, Q) => `M ${P.x} ${P.y} L ${Q.x} ${Q.y}`;

  // sector wedge (minor)
  const wedgePath = (ctr, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg), a2 = normDeg(a2deg);
    let diff = normDeg(a2 - a1);
    if (diff > 180) { [a1, a2] = [a2, a1]; diff = 360 - diff; }
    const sx = ctr.x + r * Math.cos(toRad(a1));
    const sy = ctr.y + r * Math.sin(toRad(a1));
    const ex = ctr.x + r * Math.cos(toRad(a2));
    const ey = ctr.y + r * Math.sin(toRad(a2));
    return `M ${ctr.x} ${ctr.y} L ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey} Z`;
  };

  // robust red arc along the SAME circle (center O), choosing span that avoids 'avoidDeg'
  const arcPathByCenterAvoiding = (ctr, r, startDeg, endDeg, avoidDeg) => {
    startDeg = normDeg(startDeg);
    endDeg   = normDeg(endDeg);
    avoidDeg = normDeg(avoidDeg);

    const ccwLen = (endDeg - startDeg + 360) % 360; // length of CCW C→B
    const dA     = (avoidDeg - startDeg + 360) % 360;
    const onCCW  = dA > 0 && dA < ccwLen;

    // Choose direction so the span does NOT include 'avoidDeg'
    let from = startDeg, span = ccwLen, dir = +1;
    if (onCCW) { dir = -1; span = 360 - ccwLen; }

    // Sample points exactly on the rim
    const steps = Math.max(8, Math.ceil(span / 6)); // ~6° step
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = normDeg(from + dir * t * span);
      pts.push({
        x: ctr.x + r * Math.cos(toRad(ang)),
        y: ctr.y + r * Math.sin(toRad(ang)),
      });
    }
    const [p0, ...rest] = pts;
    return `M ${p0.x} ${p0.y}` + rest.map(p => ` L ${p.x} ${p.y}`).join("");
  };

  /* ---------- storyboard state ---------- */
  const [step, setStep] = useState(0);
  const totalSteps = 4; // 0..3

  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const h = setInterval(() => setStep((s) => (s + 1) % totalSteps), 1500);
    return () => clearInterval(h);
  }, [playing]);

  /* ---------- common geometry for all steps ---------- */
  const aStart = angAt(A, C), aEnd = angAt(A, B);
  const oStart = angAt(O, C), oEnd = angAt(O, B);
  const oA     = angAt(O, A);

  const subtendWedge0 = wedgePath(A, 30, aStart, aEnd); // Step 0 only
  const centralWedge0 = wedgePath(O, 32, oStart, oEnd); // Step 0 only
  const arcCB = arcPathByCenterAvoiding(O, R, oStart, oEnd, oA); // always draw

  // labels inside wedges (Step 0 only)
  const midAngle = (a1, a2) => {
    a1 = normDeg(a1); a2 = normDeg(a2);
    let diff = (a2 - a1 + 360) % 360, s = a1;
    if (diff > 180) { s = a2; diff = 360 - diff; }
    return normDeg(s + diff / 2);
  };
  const aMid0 = midAngle(aStart, aEnd);
  const aLbl0 = { x: A.x + 22 * Math.cos(toRad(aMid0)), y: A.y + 22 * Math.sin(toRad(aMid0)) };
  const oMid0 = midAngle(oStart, oEnd);
  const oLbl0 = { x: cx + 24 * Math.cos(toRad(oMid0)), y: cy + 24 * Math.sin(toRad(oMid0)) };

  /* ---------- Step 1: dashed A→O guide ---------- */
  const vAO = useMemo(() => ({ x: cx - A.x, y: cy - A.y }), [A, cx, cy]);
  const lenAO = Math.hypot(vAO.x, vAO.y);
  const dirAO = lenAO ? { x: vAO.x / lenAO, y: vAO.y / lenAO } : { x: 0, y: 0 };

  const [tGuide, setTGuide] = useState(0);
  useEffect(() => {
    if (step < 1) { setTGuide(0); return; }
    let raf; const start = performance.now(); const dur = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setTGuide(p); if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  const lineAto = useMemo(() => ({
    x: A.x + dirAO.x * (R * 1.6),
    y: A.y + dirAO.y * (R * 1.6),
  }), [A, dirAO, R]);

  const headStep1 = useMemo(() => ({
    x: A.x + (lineAto.x - A.x) * tGuide,
    y: A.y + (lineAto.y - A.y) * tGuide,
  }), [A, lineAto, tGuide]);

  /* ---------- Step 2: D on chord BC (perpendicular foot from O) ---------- */
  const D = useMemo(() => {
    // project O onto segment BC
    const BCx = C.x - B.x, BCy = C.y - B.y;
    const denom = BCx * BCx + BCy * BCy || 1;
    const tproj = ((O.x - B.x) * BCx + (O.y - B.y) * BCy) / denom;
    const tclamp = Math.max(0, Math.min(1, tproj));
    return { x: B.x + BCx * tclamp, y: B.y + BCy * tclamp };
  }, [B, C, O]);

  const extDeg = useMemo(() => angleBetween(O, B, D), [O, B, D]);
  const halfDeg = Math.round(extDeg / 2);

  const extWedgePath = wedgePath(O, 42, angAt(O, B), angAt(O, D));
  const aWedgePath   = wedgePath(A, 26, angAt(A, B), angAt(A, O));
  const bWedgePath   = wedgePath(B, 26, angAt(B, A), angAt(B, O));

  // NEW: interior wedge at C for ∠ACO (same as ∠ABO style)
  const cWedgePath   = wedgePath(C, 26, angAt(C, A), angAt(C, O));

  const mid2 = (a1, a2) => {
    a1 = normDeg(a1); a2 = normDeg(a2);
    let diff = (a2 - a1 + 360) % 360, s = a1;
    if (diff > 180) { s = a2; diff = 360 - diff; }
    return normDeg(s + diff / 2);
  };
  const extMid = mid2(angAt(O, B), angAt(O, D));
  const extLbl = { x: cx + 52 * Math.cos(toRad(extMid)), y: cy + 52 * Math.sin(toRad(extMid)) };
  const aMid = mid2(angAt(A, B), angAt(A, O));
  const aLbl = { x: A.x + 32 * Math.cos(toRad(aMid)), y: A.y + 32 * Math.sin(toRad(aMid)) };
  const bMid = mid2(angAt(B, A), angAt(B, O));
  const bLbl = { x: B.x + 32 * Math.cos(toRad(bMid)), y: B.y + 32 * Math.sin(toRad(bMid)) };

  // --- Voiceover controls ---
const [voiceEnabled, setVoiceEnabled] = useState(true);

const speak = useCallback((text) => {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.0;   // adjust if you want faster/slower
  u.pitch = 1.0;
  u.volume = 1.0;
  window.speechSynthesis.speak(u);
}, []);

const narrateForStep = useCallback((s) => {
  try {
    const lines = STEP_TO_LINES[s] ?? [];
    const text = lines.map(i => NARRATION[i].voiceover).join(" ");
    if (voiceEnabled && text) speak(text);
  } catch {}
}, [voiceEnabled, speak]);

useEffect(() => {
  narrateForStep(step);
  return () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };
}, [step, narrateForStep]);


  /* ---------- Step 3: flip △ADB across AD ---------- */
  const reflectAcrossLine = (P, L1, L2) => {
    const vx = L2.x - L1.x, vy = L2.y - L1.y;
    const ux = P.x - L1.x,  uy = P.y - L1.y;
    const v2 = vx*vx + vy*vy || 1;
    const t  = (ux*vx + uy*vy) / v2;
    const hx = L1.x + t*vx, hy = L1.y + t*vy;
    return { x: 2*hx - P.x, y: 2*hy - P.y };
  };
  const B_reflected = useMemo(() => reflectAcrossLine(B, A, D), [A, D, B]);

  const [flipT, setFlipT] = useState(0);
  useEffect(() => {
    if (step !== 3) { setFlipT(0); return; }
    let raf; const start = performance.now(); const dur = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setFlipT(p); if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  const lerp = (a, b, t) => a + (b - a) * t;
  const B_cur = useMemo(
    () => ({ x: lerp(B.x, B_reflected.x, flipT), y: lerp(B.y, B_reflected.y, flipT) }),
    [B, B_reflected, flipT]
  );

  return (
    <div style={{ padding: 12 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
        <button className="btn-xs" onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
        <button className="btn-xs" onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}>Next</button>
        <button className="btn-xs" onClick={() => { setStep(0); setPlaying(false); }}>Reset</button>
        <button className="btn-xs" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</button>
        <span style={{ fontSize: 12, color: "#475569" }}>Step {step} / {totalSteps - 1}</span>
      </div>

      {/* On-screen caption(s) for the current step */}
    <div style={{
      margin: "6px 0 10px",
      padding: "8px 12px",
      background: "#F8FAFC",
      border: "1px solid #E2E8F0",
      borderRadius: 8,
      fontSize: 13,
      color: "#0f172a",
    }}>
      { (STEP_TO_LINES[step] ?? []).map((i) => (
        <div key={i} style={{ margin: "2px 0" }}>• {NARRATION[i].caption}</div>
      )) }
    </div>


      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="geom-stage"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Exterior angle storyboard"
        style={{ touchAction: "none" }}
      >
        {/* grid */}
        <defs>
          <pattern id="grid-minor-ext" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          </pattern>
          <pattern id="grid-major-ext" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
          </pattern>
        </defs>
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor-ext)" />
        <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major-ext)" />

        {/* circle */}
        <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />

        {/* chord & radii */}
        <path d={chord(C, A)} stroke="#16a34a" strokeWidth="2" fill="none" />
        <path d={chord(A, B)} stroke="#2563eb" strokeWidth="3" fill="none" />
        <path d={chord(O, B)} stroke="#94a3b8" strokeWidth="2" fill="none" />
        <path d={chord(O, C)} stroke="#94a3b8" strokeWidth="2" fill="none" />
        <path d={chord(B, C)} stroke="#2563eb" strokeWidth="2" fill="none" />

        {/* Always show the red CB arc that avoids A */}
        <path d={arcCB} stroke="#ef4444" strokeWidth="3" fill="none" />

        {/* Step 1+ tint △AOB */}
        {step >= 1 && (
          <path d={`M ${A.x} ${A.y} L ${cx} ${cy} L ${B.x} ${B.y} Z`} fill="#60a5fa" opacity="0.18" />
        )}

        {/* Step 0: wedges + labels inside wedges */}
        {step === 0 && (
          <>
            <path d={subtendWedge0} fill="#3b82f6" opacity="0.22" stroke="#3b82f6" strokeWidth="2" />
            <path d={centralWedge0} fill="#fb923c" opacity="0.28" stroke="#fb923c" strokeWidth="2" />
            <text x={aLbl0.x} y={aLbl0.y} fontSize="14" textAnchor="middle" fill="#1e3a8a">
              {Math.round(inscribedAtA)}°
            </text>
            <text x={oLbl0.x} y={oLbl0.y} fontSize="14" textAnchor="middle" fill="#7c2d12">
              {Math.round(centralCOB)}°
            </text>
          </>
        )}

        {/* Step 1: bisector guide (dashed) */}
        {step >= 1 && (
          <>
            <line x1={A.x} y1={A.y} x2={lineAto.x} y2={lineAto.y}
                  stroke="#f97316" strokeWidth="2" strokeDasharray="6 6" opacity="0.5" />
            <line x1={A.x} y1={A.y} x2={headStep1.x} y2={headStep1.y}
                  stroke="#f97316" strokeWidth="3" strokeDasharray="6 6" />
          </>
        )}

        {/* Step 2: D on BC + exterior+interior arcs */}
        {step >= 2 && (
        <>

            <line
          x1={A.x}
          y1={A.y}
          x2={D.x}
          y2={D.y}
          stroke="#f97316"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
          {/* 1) Neutralize the background under the base region (so both greens blend the same) */}
          <path d={`M ${C.x} ${C.y} L ${cx} ${cy} L ${B.x} ${B.y} Z`} fill="#ffffff" />

          {/* 2) Two translucent green triangles (same color + opacity) */}
          <path d={`M ${D.x} ${D.y} L ${cx} ${cy} L ${B.x} ${B.y} Z`} fill="#A7F3D0" opacity="0.26" />
         
          {/* 3) Re-draw the grey radii on top of the white patch */}
          <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#94a3b8" strokeWidth="2" fill="none" />
          <path d={`M ${cx} ${cy} L ${C.x} ${C.y}`} stroke="#94a3b8" strokeWidth="2" fill="none" />

          {/* 4) Exterior angle wedge + labels (unchanged) */}
          <path d={extWedgePath} fill="#fb923c" opacity="0.28" stroke="#fb923c" strokeWidth="2" />
          <text x={extLbl.x} y={extLbl.y} fontSize="12" textAnchor="middle" fill="#9a3412">
            external ≈ {Math.round(extDeg)}°
          </text>

          {/* 5) Interior wedges at A and B (unchanged) */}
          <path d={aWedgePath} fill="#3b82f6" opacity="0.22" stroke="#3b82f6" strokeWidth="2" />
          <text x={aLbl.x} y={aLbl.y} fontSize="12" textAnchor="middle" fill="#1e40af">
            internal ≈ {halfDeg}°
          </text>
          <path d={bWedgePath} fill="#3b82f6" opacity="0.22" stroke="#3b82f6" strokeWidth="2" />
          <text x={bLbl.x} y={bLbl.y} fontSize="12" textAnchor="middle" fill="#1e40af">
            internal ≈ {halfDeg}°
          </text>
        </>
      )}

        


        {step >= 3 && (
        <>
          {/* 1) Neutralize background under base region */}
          <path d={`M ${C.x} ${C.y} L ${cx} ${cy} L ${B.x} ${B.y} Z`} fill="#ffffff" />

          {/* 2) Keep both base triangles with same translucent green */}
          <path d={`M ${D.x} ${D.y} L ${cx} ${cy} L ${B.x} ${B.y} Z`} fill="#A7F3D0" opacity="0.26" />
          <path d={`M ${C.x} ${C.y} L ${cx} ${cy} L ${D.x} ${D.y} Z`} fill="#A7F3D0" opacity="0.26" />

          {/* 3) Re-draw grey radii on top */}
          <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#94a3b8" strokeWidth="2" fill="none" />
          <path d={`M ${cx} ${cy} L ${C.x} ${C.y}`} stroke="#94a3b8" strokeWidth="2" fill="none" />

          {/* 4) Light △AOC (stays light blue) */}
          <path d={`M ${A.x} ${A.y} L ${cx} ${cy} L ${C.x} ${C.y} Z`} fill="#60a5fa" opacity="0.18" />

          {/* 5) Original △ADB outline + mirrored △ADB′ outline */}
          <path d={`M ${A.x} ${A.y} L ${D.x} ${D.y} L ${B.x} ${B.y} Z`}
                fill="none" stroke="#2563eb" strokeWidth="2" opacity="0.35" />
          <path d={`M ${A.x} ${A.y} L ${D.x} ${D.y} L ${B_cur.x} ${B_cur.y} Z`}
                fill="none" stroke="#2563eb" strokeWidth="2" opacity="0.9" />

          {/* 6) ∠ACO wedge (unchanged) */}
          <path d={cWedgePath} fill="#3b82f6" opacity="0.22" stroke="#3b82f6" strokeWidth="2" />

          {/* 7) Mirror axis + statement */}
          <line x1={A.x} y1={A.y} x2={D.x} y2={D.y}
                stroke="#f97316" strokeWidth="2" strokeDasharray="6 6" opacity="0.9" />
          <text x={cx} y={cy - R * 0.55} textAnchor="middle"
                style={{ fontSize: 16, fontWeight: 700 }} fill="#0f172a">
            ∠BAC = ½ · ∠BOC
          </text>
        </>
      )}




        {/* points */}
        <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
        <text x={cx + 10} y={cy + 4} className="geom-label">O</text>
        <Handle P={A} label="A" color="#16a34a" />
        <Handle P={B} label="B" color="#2563eb" />
        <Handle P={C} label="C" color="#2563eb" />
        {step >= 2 && (
          <>
            <circle cx={D.x} cy={D.y} r="7" fill="#fb923c" />
            <text x={D.x + 10} y={D.y - 10} className="geom-label">D</text>
          </>
        )}
      </svg>
    </div>
  );
}

/* ---------- tiny atom ---------- */
function Handle({ P, label, color }) {
  return (
    <>
      <circle cx={P.x} cy={P.y} r={7} fill={color} />
      <text x={P.x + 10} y={P.y - 10} className="geom-label">{label}</text>
    </>
  );
}
