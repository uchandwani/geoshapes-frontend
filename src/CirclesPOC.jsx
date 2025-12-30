// src/CirclesPOC.jsx
import React, { useMemo, useRef, useState, useCallback, useEffect } from "react";
import "./styles/geometry.css";
import CyclicQuadrilateralPOC from "./CyclicQuadrilateralPOC.jsx";
import ExteriorAngleAnimator from "./ExteriorAngleAnimator.jsx";
import CyclicProof from "./CyclicProof";
import QuestionStepper from "./components/QuestionStepper.jsx";

/* -------------------- tiny UI -------------------- */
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
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((o) => !o); }
      }}
      title={text}
      style={{
        marginLeft: 6, fontSize: 12, lineHeight: 1, cursor: "pointer",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        width: 18, height: 18, borderRadius: 999, border: "1px solid #bfdbfe", color: "#2563eb", fontWeight: 700
      }}
    >i</span>
  );
}

// Place A,B,C from Q1 givens and put D on the "other arc ABC".
function buildQ1Diagram({
  aDeg = 120,        // you can pick any start; 120° gives a nice picture
  dOffset = 240,     // place D well inside the complementary arc (not in A→B→C)
  lockABC = true,    // lock the givens by default
} = {}) {
  const A = { deg: aDeg };                  // A
  const B = { deg: aDeg + 60 };             // ∠AOB = 60°
  const C = { deg: aDeg + 60 + 30 };        // ∠BOC = 30°  ⇒ C = A + 90°
  const D = { deg: aDeg + dOffset };        // any angle NOT in (A ... C via B)

  return {
    mode: "subtended",
    points: { A, B, C, D },
    locks: lockABC ? ["A", "B", "C"] : [],
    show: {
      grid: true,
      centralArc: true,     // your canvas shows ∠AOB; we’ll explain ∠BOC in the hint
      chordAB: false,       // we’re solving ∠ADC; chord AC is the one that matters
      raysFromC: false,
      inscribedAtC: false,
      raysFromD: true,      // show angle at D
      inscribedAtD: true,
    },
  };
}


/* ===================== helpers ===================== */
const parseAngle = (s) => {
  if (!s) return null;
  const m = String(s).trim().match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const nearNum = (a, b, tol = 1.2) =>
  typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= tol;

const normDeg = (d) => ((d % 360) + 360) % 360;

/* ---------- PROOF MODAL (subtended theorem) ---------- */
function ProofModal({ open, onClose, geo }) {
  if (!open) return null;
  const { viewW, viewH, cx, cy, R, A, B, C, centralDeg, inscC, angA, angB } = geo;

  const toRad = (d) => (d * Math.PI) / 180;
  const _normDeg = (d) => (d % 360 + 360) % 360;
  const makeMinorArc = (px, py, r, a1, a2) => {
    a1 = _normDeg(a1); a2 = _normDeg(a2);
    let diff = _normDeg(a2 - a1);
    if (diff > 180) { const t = a1; a1 = a2; a2 = t; diff = 360 - diff; }
    const sx = px + r * Math.cos(toRad(a1));
    const sy = py + r * Math.sin(toRad(a1));
    const ex = px + r * Math.cos(toRad(a2));
    const ey = py + r * Math.sin(toRad(a2));
    return `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;
  };

  const dABccw = _normDeg(angB - angA);
  const minorIsAtoB = dABccw <= 180;
  const angleFromCenter = (P) => _normDeg((Math.atan2(P.y - cy, P.x - cx) * 180) / Math.PI);
  const aA = _normDeg(angA), aB = _normDeg(angB), aC = angleFromCenter(C);
  const inMinorSweep = (() => {
    if (minorIsAtoB) {
      const dAC = _normDeg(aC - aA);
      return dAC > 1e-6 && dAC < dABccw - 1e-6;
    } else {
      const dBC = _normDeg(aC - aB);
      const dBA = _normDeg(aA - aB);
      return dBC > 1e-6 && dBC < dBA - 1e-6;
    }
  })();

  const centralToUse = inMinorSweep ? (360 - centralDeg) : centralDeg;
  const relationText = inMinorSweep ? `Reflex ∠AOB = 2 × ∠ACB` : `∠AOB = 2 × ∠ACB`;

  const [showIso, setShowIso] = useState(true);
  const [showExt, setShowExt] = useState(true);
  const [showFinal, setShowFinal] = useState(true);

  const centralArcPath = makeMinorArc(cx, cy, 34, angA, angB);
  const aToB = _normDeg((Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI);
  const aToC = _normDeg((Math.atan2(C.y - A.y, C.x - A.x) * 180) / Math.PI);
  const inscribedArcPath = makeMinorArc(A.x, A.y, 26, aToB, aToC);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="proof-modal"
      style={{
        position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)",
        display: "grid", placeItems: "center", zIndex: 1000
      }}
      onClick={onClose}
    >
      <div
        className="proof-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: Math.min(820, viewW - 32),
          background: "#fff", borderRadius: 12, boxShadow: "0 20px 40px rgba(2,8,23,0.3)",
          padding: 16, display: "grid", gap: 12
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Proof: Angle at Centre is Double the Angle at the Circumference</h3>
          <button type="button" className="pill-outline-mini" onClick={onClose}>Close</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 12 }}>
          <svg viewBox={`0 0 ${viewW} ${viewH}`} width="100%" height="360">
            <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />
            <path d={`M ${cx} ${cy} L ${A.x} ${A.y}`} stroke="#64748b" strokeWidth="2" />
            <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#64748b" strokeWidth="2" />
            <path d={`M ${cx} ${cy} L ${C.x} ${C.y}`} stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 4" />
            <path d={`M ${A.x} ${A.y} L ${B.x} ${B.y}`} stroke="#2563eb" strokeWidth="3" fill="none" />
            <path d={`M ${A.x} ${A.y} L ${C.x} ${C.y}`} stroke="#16a34a" strokeWidth="2" />
            <path d={`M ${B.x} ${B.y} L ${C.x} ${C.y}`} stroke="#16a34a" strokeWidth="2" />
            <path d={centralArcPath} stroke="#10b981" strokeWidth="3" fill="none" />
            <path d={inscribedArcPath} stroke="#f59e0b" strokeWidth="3" fill="none" />
            <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
            <text x={cx + 10} y={cy + 4} className="geom-label">O</text>
            <text x={A.x + 12} y={A.y - 12} className="geom-label">A</text>
            <text x={B.x + 12} y={B.y - 12} className="geom-label">B</text>
            <text x={C.x + 12} y={C.y - 12} className="geom-label">C</text>
            {showIso && (
              <>
                <circle cx={(cx + A.x)/2} cy={(cy + A.y)/2} r="3" fill="#64748b" />
                <circle cx={(cx + B.x)/2} cy={(cy + B.y)/2} r="3" fill="#64748b" />
                <circle cx={(cx + C.x)/2} cy={(cy + C.y)/2} r="3" fill="#cbd5e1" />
                <text x={cx - 46} y={cy - 10} fontSize="12" fill="#334155">OA=OB=OC</text>
              </>
            )}
            {showExt && (
              <>
                <line
                  x1={cx} y1={cy}
                  x2={A.x + (A.x - cx) * 0.25}
                  y2={A.y + (A.y - cy) * 0.25}
                  stroke="#f97316" strokeDasharray="5 6" strokeWidth="2"
                />
                <text x={A.x + 10} y={A.y + 18} fontSize="12" fill="#9a3412">
                  Exterior @O relates to opposite interior @A
                </text>
              </>
            )}
            <text x={cx} y={cy + R + 40} textAnchor="middle" className="geom-label headline">
              {relationText}: {Math.round(centralToUse)}° ≈ 2 × {Math.round(inscC)}°
            </text>
          </svg>

          <div style={{ alignSelf: "start", display: "grid", gap: 10 }}>
            <div className="ms-line" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={showIso} onChange={() => setShowIso(v => !v)} id="iso" />
              <label htmlFor="iso"><b>Equal radii</b> ⇒ OA = OB (and OC), giving isosceles relations.</label>
            </div>
            <div className="ms-line" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={showExt} onChange={() => setShowExt(v => !v)} id="ext" />
              <label htmlFor="ext"><b>Exterior-angle idea</b>: angle at the centre can be split as sum at A.</label>
            </div>
            <div className="ms-line" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={showFinal} onChange={() => setShowFinal(v => !v)} id="final" />
              <label htmlFor="final"><b>Conclusion</b>: remaining arc ⇒ minor central = 2×inscribed; minor arc ⇒ reflex central = 2×inscribed.</label>
            </div>
          </div>
        </div>

        <small style={{ color: "#475569" }}>
          Mirrors the textbook cases. Adjust points on the main stage; reopen to refresh.
        </small>
      </div>
    </div>
  );
}

/* ============================================================ */

export default function CirclesPOC() {
  // modes: "subtended" | "cyclic" | "cyclicProof" | "ext"
  const [mode, setMode] = useState("subtended");
  const [showProof, setShowProof] = useState(false);

  /* ---- stage sizing ---- */
  const viewW = 1000, viewH = 1200;

  const winW = typeof window !== "undefined" ? window.innerWidth : 1024;
  const PAD = winW <= 860
    ? { top: 60, right: 40, bottom: 140, left: 40 }
    : { top: 50, right: 40, bottom: 100, left: 40 };

  const usableW = viewW - PAD.left - PAD.right;
  const usableH = viewH - PAD.top - PAD.bottom;
  const R = Math.min(usableW, usableH) / 2.2;
  const cx = viewW / 2;
  const cy = PAD.top + R;

  const svgRef = useRef(null);

  /* ========= SUBTENDED: points on circle (angles in degrees) ========= */
  const [angA, setAngA] = useState(205);
  const [angB, setAngB] = useState(340);
  const [angC, setAngC] = useState(120);
  const [angD, setAngD] = useState(255);

  // Which chord does each inscribed angle subtend?
  // Defaults keep your existing behaviour (AB for both C and D).
  const insChordRef = useRef({
    C: ["A", "B"],
    D: ["A", "B"],
  });

  // show/hide layers & point locks
  const DEFAULT_LAYERS = {
    grid: true,
    centralArc: true,
    inscribedAtC: true,
    inscribedAtD: true,
    chordAB: true,
    raysFromC: true,
    raysFromD: true,
    targets: false,
  };

  const [showLayer, setShowLayer] = useState(DEFAULT_LAYERS);

  const locksRef = useRef({ A: false, B: false, C: false, D: false });
  const hiddenRef = useRef({ A: false, B: false, C: false, D: false });

  const [showTasks, setShowTasks] = useState(true);
  const [answers, setAnswers] = useState({});

  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;

  const angleBetween = useCallback(
    (P, X, Y) => {
      const v1x = X.x - P.x,
        v1y = X.y - P.y;
      const v2x = Y.x - P.x,
        v2y = Y.y - P.y;
      const dot = v1x * v2x + v1y * v2y;
      const n1 = Math.hypot(v1x, v1y),
        n2 = Math.hypot(v2x, v2y);
      if (!n1 || !n2) return 0;
      const cos = Math.min(1, Math.max(-1, dot / (n1 * n2)));
      return Math.abs(toDeg(Math.acos(cos)));
    },
    [toDeg]
  );

  const angleFromTo = useCallback(
    (P, Q) => normDeg(toDeg(Math.atan2(Q.y - P.y, Q.x - P.x))),
    [toDeg]
  );



  const makeMinorArc = useCallback(
  (px, py, r, a1, a2) => {
    a1 = normDeg(a1);
    a2 = normDeg(a2);

    let diff = normDeg(a2 - a1);
    if (diff > 180) {
      [a1, a2] = [a2, a1];
      diff = 360 - diff;
    }

    const sx = px + r * Math.cos(toRad(a1));
    const sy = py + r * Math.sin(toRad(a1));
    const ex = px + r * Math.cos(toRad(a2));
    const ey = py + r * Math.sin(toRad(a2));

    const d = `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;

    const mid = normDeg(a1 + diff / 2);
    const mx = px + (r + 12) * Math.cos(toRad(mid));
    const my = py + (r + 12) * Math.sin(toRad(mid));

    return { d, mx, my };
  },
  [toRad]
);


  const ptOnCircle = useCallback(
    (deg) => {
      const r = toRad(deg);
      return { x: cx + R * Math.cos(r), y: cy + R * Math.sin(r) };
    },
    [cx, cy, R]
  );

  const A = useMemo(() => ptOnCircle(angA), [angA, ptOnCircle]);
  const B = useMemo(() => ptOnCircle(angB), [angB, ptOnCircle]);
  const C = useMemo(() => ptOnCircle(angC), [angC, ptOnCircle]);
  const D = useMemo(() => ptOnCircle(angD), [angD, ptOnCircle]);

  /* ---- common helpers ---- */
  
  /* ---- SUBTENDED derived values (central + inscribed) ---- */
const centralDeg = useMemo(() => {
  let d = Math.abs(angA - angB) % 360;
  if (d > 180) d = 360 - d;
  return d;
}, [angA, angB]);

const byName = useCallback(
  (name) => {
    switch (name) {
      case "A": return A;
      case "B": return B;
      case "C": return C;
      case "D": return D;
      case "O": return { x: cx, y: cy };
      default:  return null;
    }
  },
  [A, B, C, D, cx, cy]
);

// chord mapping (inscribed at C/D can subtend different chords)
const chordPair = useCallback((vertex) => {
  return insChordRef.current?.[vertex] || ["A", "B"];
}, []);

const chordPts = useCallback(
  (pair) => {
    const P = byName(pair[0]);
    const Q = byName(pair[1]);
    return [P, Q];
  },
  [byName]
);

const inscribedAt = useCallback(
  (vertex) => {
    const V = byName(vertex);
    const [p1, p2] = chordPts(chordPair(vertex));
    if (!V || !p1 || !p2) return 0;
    return angleBetween(V, p1, p2);
  },
  [byName, chordPts, chordPair, angleBetween]
);

const inscC = useMemo(() => inscribedAt("C"), [inscribedAt]);
const inscD = useMemo(() => inscribedAt("D"), [inscribedAt]);

// chord to display when "chordAB" layer is ON
const chordForDisplay = useMemo(() => {
  if (showLayer.inscribedAtD) return chordPair("D");
  if (showLayer.inscribedAtC) return chordPair("C");
  return ["A", "B"];
}, [showLayer.inscribedAtC, showLayer.inscribedAtD, chordPair]);

const [cP, cQ] = chordPts(chordPair("C"));
const [dP, dQ] = chordPts(chordPair("D"));
const [chP, chQ] = chordPts(chordForDisplay);

  

  /* ====================== Generic Subtended Diagram Builder ======================
   Use this to configure *any* subtended-theorem question with a small JSON.
   It computes A,B,C,D placements, central constraints, “point on arc” placement,
   locks/hides, which chord each inscribed angle uses, and layer visibility.

   Angle system: 0°=right, 90°=bottom, 180°=left, 270°=top (your current canvas)
=============================================================================== */

const norm = (d) => ((d % 360) + 360) % 360;

/** Place a point on the minor/major arc from A->B at fraction t (0..1) measured CCW. */
function placeOnArcDeg(Adeg, Bdeg, which = "minor", t = 0.5) {
  // CCW difference A->B in [0,360)
  const ccw = norm(Bdeg - Adeg);
  // minor sweep in [0,180], major in (180,360)
  const sweep = (which === "minor" ? (ccw <= 180 ? ccw : 360 - ccw)
                                   : (ccw > 180 ? ccw : 360 - ccw));
  // direction: CCW if ccw <= 180 for minor, else CW; we’ll use sign
  const goCCW = (which === "minor" ? (ccw <= 180) : (ccw > 180));
  const signed = goCCW ? sweep : -sweep;
  return norm(Adeg + signed * t);
}

/**
 * buildSubtendedDiagram(options)
 * - mode: 'subtended' (default)
 * - base: { Adeg?, Bdeg? }  // supply one or both
 * - central: { setTo?, diameter? } // enforce ∠AOB (minor) or diameter
 * - offsets: [{ key:'C', from:'B', delta:30 }, ...] // relative placements
 * - onArc: [{ key:'C', ends:['A','B'], which:'minor'|'major', t:0.35 }, ...]
 * - locks: ['A','B',...]
 * - hide:  ['C', ...]
 * - chords: { inscribedC:['A','B'], inscribedD:['A','C'] } // which chord each inscribed uses
 * - show:   { centralArc:true, chordAB:true, inscribedAtD:true, raysFromD:true, ... }
 *
 * Returns: { mode, points:{A:{deg},...}, locks, show, chords }
 */
function buildSubtendedDiagram(opts) {
  const {
    mode = "subtended",
    base = {},
    central = {},
    offsets = [],
    onArc = [],
    locks = [],
    hide = [],
    chords = {},
    show = {},
  } = opts || {};

  const pts = { A: {}, B: {}, C: {}, D: {} };

  // 1) seed whatever degrees are given directly
  const d = {
    A: (typeof base.Adeg === "number" ? norm(base.Adeg) : null),
    B: (typeof base.Bdeg === "number" ? norm(base.Bdeg) : null),
    C: null,
    D: null,
  };

  // 2) enforce central angle or diameter (use whichever of A/B is provided)
  if (central?.diameter) {
    if (d.B != null) d.A = norm(d.B + 180);
    else if (d.A != null) d.B = norm(d.A + 180);
  } else if (typeof central?.setTo === "number") {
    if (d.B != null) d.A = norm(d.B + central.setTo);
    else if (d.A != null) d.B = norm(d.A - central.setTo);
  }

  // 3) relative offsets like “C from B by +30°”
  for (const r of offsets) {
    const { key, from, delta } = r || {};
    if (!key || !from || typeof delta !== "number") continue;
    if (d[from] == null) continue;
    d[key] = norm(d[from] + delta);
  }

  // 4) place points on arc AB (or any pair) at fraction t
  const degOf = (name) => d[name];
  for (const r of onArc) {
    const { key, ends, which = "minor", t = 0.5 } = r || {};
    if (!key || !Array.isArray(ends) || ends.length !== 2) continue;
    const [u, v] = ends;
    if (degOf(u) == null || degOf(v) == null) continue;
    d[key] = placeOnArcDeg(degOf(u), degOf(v), which, t);
  }

  // 5) attach to diagram “points” with deg/hidden flags
  ["A", "B", "C", "D"].forEach((k) => {
    if (d[k] != null) pts[k].deg = d[k];
    if (hide.includes(k)) pts[k].hidden = true;
  });

  // 6) build result
  return {
    mode,
    points: pts,
    locks,
    chords,
    show,
  };
}

  /* ===================== NCERT-STYLE PROBLEMS ===================== */

/** Q1 (Fig. 9.23)
 * Given: ∠BOC = 30°, ∠AOB = 60°. D is on the circle on the other arc ABC.
 * Find: ∠ADC.
 * Logic: arc AC (minor) = 60+30 = 90° ⇒ ∠ADC = ½·90° = 45°.
 * Canvas mapping: use chord AB to represent textbook chord AC, and measure inscribed @D.
 */
/* ===================== SUBTENDED: 5 QUESTIONS ONLY ===================== */

const q01_findADC = {
  id: "q01-adc",
  label: "Q1: ∠BOC = 30° and ∠AOB = 60°. D is on the other arc ABC. Find ∠ADC.",
  hint: "Arc AC (minor) = 60° + 30° = 90°. ∠ADC = ½ × 90° = 45°.",
  question: { type: "input", prompt: "∠ADC = ?" },
  check: (_t, ans) => nearNum(parseAngle(ans?.["q01-adc"]), 45),

  // Match NCERT look: B top, C upper-right, A upper-left, D bottom
  diagram: {
    mode: "subtended",
    points: {
      A: { deg: 210 }, // upper-left
      B: { deg: 270 }, // top
      C: { deg: 300 }, // upper-right (30° from B)
      D: { deg: 90  }, // bottom (other arc)
    },
    locks: ["A", "B", "C"],              // givens locked (toggle can override)
    chords: { inscribedD: ["A", "C"] },  // ∠ADC subtends chord AC
    show: {
      grid: true,
      centralArc: true,      // shows ∠AOB (we explain ∠BOC in text/hint)
      chordAB: true,         // will draw chord AC because inscribedD uses A,C
      inscribedAtD: true,
      raysFromD: true,
      inscribedAtC: false,
      raysFromC: false,
    },
  },
};

const q02_minorArc = {
  id: "q02-minor",
  label: "Q2: If AB equals the radius, find the angle subtended by AB at a point on the MINOR arc AB.",
  hint: "AB = radius ⇒ ΔOAB equilateral ⇒ ∠AOB = 60°. Minor-arc point sees MAJOR arc ⇒ angle = ½(360−60)=150°.",
  question: { type: "input", prompt: "Angle = ?" },
  check: (_t, ans) => nearNum(parseAngle(ans?.["q02-minor"]), 150),

  diagram: {
    mode: "subtended",
    points: {
      A: { deg: 210 },
      B: { deg: 270 }, // ∠AOB = 60°
      C: { deg: 240 }, // C on minor arc between A and B
      D: { hidden: true },
    },
    locks: ["A", "B"], // keep chord/radius fixed (toggle can override)
    chords: { inscribedC: ["A", "B"] },
    show: {
      grid: true,
      centralArc: true,
      chordAB: true,
      inscribedAtC: true,
      raysFromC: true,
      inscribedAtD: false,
      raysFromD: false,
    },
  },
};

const q03_findOPR = {
  id: "q03-opr",
  label: "Q3: ∠PQR = 100°. Find ∠OPR. (P,Q,R on a circle with centre O)",
  hint: "If ∠PQR = 100°, then minor ∠POR = 160°. In ΔOPR (radii), base angle = (180−160)/2 = 10°.",
  question: { type: "input", prompt: "∠OPR = ?" },
  check: (_t, ans) => nearNum(parseAngle(ans?.["q03-opr"]), 10),

  diagram: {
    mode: "subtended",
    // Map: P=A, R=B, Q=C visually.
    points: {
      A: { deg: 200 }, // P
      B: { deg: 40  }, // R  (difference 160°)
      C: { deg: 300 }, // Q on minor arc PR so inscribed ≈100°
      D: { hidden: true },
    },
    locks: ["A", "B"], // keep PR fixed (toggle can override)
    chords: { inscribedC: ["A", "B"] }, // show ∠PQR at Q
    show: {
      grid: true,
      centralArc: true,   // shows ∠AOB; conceptually ∠POR in hint
      chordAB: true,      // chord PR
      inscribedAtC: true, // shows ~100°
      raysFromC: true,
      inscribedAtD: false,
      raysFromD: false,
    },
  },
};

/* ---------- VARIATIONS (only of Q1/Q2/Q3) ---------- */

const q04_majorArc = {
  id: "q04-major",
  label: "Variation of Q2: If AB equals the radius, find the angle subtended by AB at a point on the MAJOR arc AB.",
  hint: "ΔOAB equilateral ⇒ ∠AOB = 60°. Major-arc point sees MINOR arc ⇒ angle = ½·60 = 30°.",
  question: { type: "input", prompt: "Angle = ?" },
  check: (_t, ans) => nearNum(parseAngle(ans?.["q04-major"]), 30),

  diagram: {
    mode: "subtended",
    points: {
      A: { deg: 210 },
      B: { deg: 270 }, // 60°
      D: { deg: 30  }, // point on major arc
      C: { hidden: true },
    },
    locks: ["A", "B"],
    chords: { inscribedD: ["A", "B"] },
    show: {
      grid: true,
      centralArc: true,
      chordAB: true,
      inscribedAtD: true,
      raysFromD: true,
      inscribedAtC: false,
      raysFromC: false,
    },
  },
};

const q05_findADC_variant = {
  id: "q05-adc-var",
  label: "Variation of Q1: ∠AOB = 70° and ∠BOC = 50°. D is on the other arc ABC. Find ∠ADC.",
  hint: "Arc AC (minor) = 70° + 50° = 120°. ∠ADC = ½ × 120° = 60°.",
  question: { type: "input", prompt: "∠ADC = ?" },
  check: (_t, ans) => nearNum(parseAngle(ans?.["q05-adc-var"]), 60),

  diagram: {
    mode: "subtended",
    points: {
      A: { deg: 200 }, // 70° from B
      B: { deg: 270 }, // top
      C: { deg: 320 }, // 50° from B (clockwise)
      D: { deg: 90  }, // bottom
    },
    locks: ["A", "B", "C"],
    chords: { inscribedD: ["A", "C"] },
    show: {
      grid: true,
      centralArc: true,
      chordAB: true,       // draws chord AC due to inscribedD mapping
      inscribedAtD: true,
      raysFromD: true,
      inscribedAtC: false,
      raysFromC: false,
    },
  },
};

const ncertSpecs = [
  q01_findADC,     // core
  q02_minorArc,    // core
  q03_findOPR,     // core
  q04_majorArc,    // variation of Q2
  q05_findADC_variant, // variation of Q1
];



  /* ---- choose active specs (NCERT ONLY) + telemetry ---- */
  const teleSub = {
    centerDeg: centralDeg,
    inscribedC: inscC,
    inscribedD: inscD,
    C, D,
  };
  const [teleCyc, setTeleCyc] = useState(null);

  // ⬇️ Use ONLY NCERT questions; keep tabs but filter by current tab
  const milestoneSpecs = useMemo(() => {
    return ncertSpecs.filter(q => !q.diagram?.mode || q.diagram.mode === mode);
  }, [mode]);

  const tele = mode === "cyclic" ? (teleCyc || {}) : teleSub;

  const [doneMap, setDoneMap] = useState({});
  const milestones = useMemo(() => {
    return milestoneSpecs.map((spec) => {
      const already = !!doneMap[spec.id];
      const nowOk = spec.check(tele, answers);
      return { ...spec, done: already || nowOk };
    });
  }, [milestoneSpecs, tele, answers, doneMap]);

  const progressPct = useMemo(() => {
    const total = milestones.length || 1;
    const done = milestones.filter(m => m.done).length;
    return (done / total) * 100;
  }, [milestones]);

  useEffect(() => {
  const newOnes = milestones
    .filter((m) => m.done && !doneMap[m.id])
    .map((m) => m.id);

  if (!newOnes.length) return;

  setDoneMap((prev) =>
    newOnes.reduce((acc, id) => ({ ...acc, [id]: true }), prev)
  );
}, [milestones, doneMap]);


  const resetAll = () => { setAnswers({}); setDoneMap({}); };

  /* ---------- make questions drive the diagram ---------- */
  // ---------- make questions drive the diagram ----------
// ---------- make questions drive the diagram ----------
const applyDiagram = useCallback((diagram) => {
  if (!diagram) return;
  // reset per-question transient refs so previous question doesn't leak state
hiddenRef.current = { A: false, B: false, C: false, D: false };
locksRef.current = { A: false, B: false, C: false, D: false };
insChordRef.current = { C: ["A", "B"], D: ["A", "B"] };

// reset layers to a known baseline, then apply question overrides
if (diagram.show) {
  setShowLayer({ ...DEFAULT_LAYERS, ...diagram.show });
} else {
  setShowLayer(DEFAULT_LAYERS);
}
 


  // 1) switch mode if needed
  if (diagram.mode && diagram.mode !== mode) setMode(diagram.mode);

  
  // 3) pre-compute target angles from the config (avoid using stale state values)
  const next = {
    A: typeof diagram.points?.A?.deg === "number" ? normDeg(diagram.points.A.deg) : null,
    B: typeof diagram.points?.B?.deg === "number" ? normDeg(diagram.points.B.deg) : null,
    C: typeof diagram.points?.C?.deg === "number" ? normDeg(diagram.points.C.deg) : null,
    D: typeof diagram.points?.D?.deg === "number" ? normDeg(diagram.points.D.deg) : null,
  };

  // 4) hidden flags (only touch those explicitly mentioned)
  ["A", "B", "C", "D"].forEach((k) => {
    const cfg = diagram.points?.[k];
    if (cfg && cfg.hidden != null) hiddenRef.current[k] = !!cfg.hidden;
  });

  // 5) central-angle constraints: compute A from the *target* B
  //    - makeDiameter: force A = B + 180
  //    - setCentralTo: force A = B + θ (minor ∠AOB = θ)
  if (diagram.makeDiameter) {
    const b = next.B ?? angB;      // prefer the "new" B if provided this call
    next.A = normDeg(b + 180);
  } else if (typeof diagram.setCentralTo === "number") {
    const b = next.B ?? angB;
    next.A = normDeg(b + diagram.setCentralTo);
  }

  // 6) commit angles that are specified (leave others unchanged)
  if (next.A != null) setAngA(next.A);
  if (next.B != null) setAngB(next.B);
  if (next.C != null) setAngC(next.C);
  if (next.D != null) setAngD(next.D);

  // 7) locks (exactly those provided)
  const newLocks = { A: false, B: false, C: false, D: false };
  (diagram.locks || []).forEach((k) => {
    if (newLocks[k] !== undefined) newLocks[k] = true;
  });
  locksRef.current = newLocks;

  // 8) OPTIONAL: which chord each inscribed angle should subtend
  //    - If provided, override only the specified ones and leave the others as-is.
  //    - Example: { chords: { inscribedD: ["A","C"] } }  -> ∠(at D) uses chord AC
  if (diagram.chords) {
    if (Array.isArray(diagram.chords.inscribedC) && diagram.chords.inscribedC.length === 2) {
      insChordRef.current.C = diagram.chords.inscribedC;
    }
    if (Array.isArray(diagram.chords.inscribedD) && diagram.chords.inscribedD.length === 2) {
      insChordRef.current.D = diagram.chords.inscribedD;
    }
    // You can also support a reset flag if you ever need it:
    // if (diagram.chords.reset === true) insChordRef.current = { C:["A","B"], D:["A","B"] };
  }
}, [angB, mode, setShowLayer]);




  const currentQ = useMemo(
    () => (milestones.find(m => !m.done) ?? milestones[0]),
    [milestones]
  );

  useEffect(() => {
    if (currentQ?.diagram) applyDiagram(currentQ.diagram);
  }, [currentQ?.id, applyDiagram]);

  /* ---- SUBTENDED drag behavior ---- */
  const dragRef = useRef(null);

  const clientToSvg = useCallback((evt) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }, []);

  const angleFromCenter = useCallback((p) => {
    let deg = toDeg(Math.atan2(p.y - cy, p.x - cx));
    if (deg < 0) deg += 360;
    return deg;
  }, [cx, cy]);

  const beginDrag = (which) => (evt) => {
    if (mode !== "subtended") return;
    if (locksRef.current[which]) return;
    evt.preventDefault(); evt.stopPropagation();
    dragRef.current = which;
    evt.currentTarget.setPointerCapture?.(evt.pointerId);
  };

  const onMove = useCallback((evt) => {
    if (mode !== "subtended" || !dragRef.current) return;
    const p = clientToSvg(evt);
    const ang = angleFromCenter(p);
    switch (dragRef.current) {
      case "A": if (!locksRef.current.A) setAngA(ang); break;
      case "B": if (!locksRef.current.B) setAngB(ang); break;
      case "C": if (!locksRef.current.C) setAngC(ang); break;
      case "D": if (!locksRef.current.D) setAngD(ang); break;
      default: break;
    }
  }, [clientToSvg, angleFromCenter, mode]);

  const endDrag = useCallback((evt) => {
    if (mode !== "subtended") return;
    if (dragRef.current) {
      try { evt.currentTarget.releasePointerCapture?.(evt.pointerId); } catch {}
      dragRef.current = null;
    }
  }, [mode]);

  /* ---- SUBTENDED paths & arcs ---- */
  const chordAB = `M ${A.x} ${A.y} L ${B.x} ${B.y}`;
  const toA = (P) => `M ${P.x} ${P.y} L ${A.x} ${A.y}`;
  const toB = (P) => `M ${P.x} ${P.y} L ${B.x} ${B.y}`;

  const centralArc = makeMinorArc(cx, cy, 66, angA, angB);
  const arcC = (cP && cQ)
  ? makeMinorArc(C.x, C.y, 46, angleFromTo(C, cP), angleFromTo(C, cQ))
  : makeMinorArc(C.x, C.y, 46, angleFromTo(C, A), angleFromTo(C, B));

  const arcD = (dP && dQ)
  ? makeMinorArc(D.x, D.y, 46, angleFromTo(D, dP), angleFromTo(D, dQ))
  : makeMinorArc(D.x, D.y, 46, angleFromTo(D, A), angleFromTo(D, B));


  // We’re using NCERT set only; no “hit targets” task → keep targets off.
  const showTargets = false;

  /* -------------------- UI -------------------- */
  const showTasksAndProgress = (mode === "subtended" || mode === "cyclic");

  return (
    <div className="geom-page">
      {/* ───────── Toolbar ───────── */}
      <div className="toolbar">
        <div className="tabs-mini">
          <button type="button" className={pillMini(mode === "subtended")} onClick={() => setMode("subtended")}>Subtended</button>
          <button type="button" className={pillMini(mode === "cyclic")} onClick={() => setMode("cyclic")}>Cyclic</button>
          <button type="button" className={pillMini(mode === "cyclicProof")} onClick={() => setMode("cyclicProof")}>Cyclic Proof</button>
          <button type="button" className={pillMini(mode === "ext")} onClick={() => setMode("ext")}>Ext angle</button>
        </div>

        {showTasksAndProgress && (
          <div className="ms-bar" style={{ width: 120 }}>
            <div className="ms-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>
        )}

        {showTasksAndProgress && (
          <button type="button" className="pill-outline-mini" onClick={() => setShowTasks(s => !s)}>
            {showTasks ? "Hide tasks" : "Show tasks"}
          </button>
        )}

        <button
          type="button"
          className={pillMini(false)}
          onClick={() => setShowProof(true)}
          disabled={mode !== "subtended"}
          title={mode !== "subtended" ? "Switch to Subtended to see the proof" : "Show proof"}
        >
          Proof
        </button>
      </div>

      {/* ───────── Single-question stepper ───────── */}
      {showTasksAndProgress && showTasks && (
        <QuestionStepper
          items={milestones}
          answers={answers}
          setAnswers={setAnswers}
          onReset={resetAll}
          onDone={() => console.log("All questions done!")}
        />
      )}

      {/* ───────── Stage ───────── */}
      <div className="stage-panel">
        <div className="stage-viewport">
          {mode === "subtended" ? (
            <svg
              ref={svgRef}
              className="geom-stage"
              viewBox={`0 0 ${viewW} ${viewH}`}
              preserveAspectRatio="xMidYMid meet"
              style={{ touchAction: "none" }}
              onPointerMove={onMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              role="img"
              aria-label="Circle with center angle AOB and inscribed angles at C and D"
            >
              {/* grid */}
              <defs>
                <pattern id="grid-minor" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
                </pattern>
                <pattern id="grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
                </pattern>
              </defs>
              {showLayer.grid && (
                <>
                  <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor)" />
                  <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major)" />
                </>
              )}

              {/* circle */}
              <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />

              {/* radii OA, OB */}
              <path d={`M ${cx} ${cy} L ${A.x} ${A.y}`} stroke="#64748b" strokeWidth="2" fill="none" />
              <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#64748b" strokeWidth="2" fill="none" />

              {/* central arc + label (with smart tag) */}
              {showLayer.centralArc && (
                <>
                  <path d={centralArc.d} stroke="#0ea5e9" strokeWidth="3" fill="none" />
                  <text x={centralArc.mx} y={centralArc.my} textAnchor="middle" className="geom-label headline">
                    {(() => {
                      const tag = nearNum(centralDeg, 180, 2)
                        ? " (diameter → 90°)"
                        : nearNum(centralDeg, 60, 2)
                        ? " (centre = 2×circumference)"
                        : "";
                      return `∠AOB ≈ ${Math.round(centralDeg)}°${tag}`;
                    })()}
                  </text>
                </>
              )}

              {/* chord AB + rays */}
              {showLayer.chordAB && chP && chQ && (
                <path
                  d={`M ${chP.x} ${chP.y} L ${chQ.x} ${chQ.y}`}
                  stroke="#2563eb"
                  strokeWidth="3"
                  fill="none"
                />
              )}

              {showLayer.raysFromC && cP && cQ && (
                <>
                  <path d={`M ${C.x} ${C.y} L ${cP.x} ${cP.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
                  <path d={`M ${C.x} ${C.y} L ${cQ.x} ${cQ.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
                </>
              )}

              {showLayer.raysFromD && dP && dQ && (
                <>
                  <path d={`M ${D.x} ${D.y} L ${dP.x} ${dP.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
                  <path d={`M ${D.x} ${D.y} L ${dQ.x} ${dQ.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
                </>
              )}


              {/* inscribed arcs + labels */}
              {showLayer.inscribedAtC && (
                <>
                  <path d={arcC.d} stroke="#16a34a" strokeWidth="3" fill="none" />
                  <text x={arcC.mx} y={arcC.my} textAnchor="middle" className="geom-label">
                    ∠(at C) ≈ {Math.round(inscC)}°
                  </text>
                </>
              )}
              {showLayer.inscribedAtD && (
                <>
                  <path d={arcD.d} stroke="#f59e0b" strokeWidth="3" fill="none" />
                  <text x={arcD.mx} y={arcD.my} textAnchor="middle" className="geom-label">
                    ∠(at D) ≈ {Math.round(inscD)}°
                  </text>
                </>
              )}

              {/* center */}
              <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
              <text x={cx + 10} y={cy + 4} className="geom-label">O</text>

              {/* (targets disabled for NCERT set) */}

              {/* draggable handles (respect hidden + locks) */}
              {!hiddenRef.current.A && (
                <>
                  <circle cx={A.x} cy={A.y} r={18} fill="#1d4ed8" opacity="0.15" onPointerDown={beginDrag("A")} />
                  <circle cx={A.x} cy={A.y} r={7} fill="#1d4ed8" onPointerDown={beginDrag("A")} />
                  <text x={A.x + 12} y={A.y - 12} className="geom-label">A</text>
                </>
              )}
              {!hiddenRef.current.B && (
                <>
                  <circle cx={B.x} cy={B.y} r={18} fill="#16a34a" opacity="0.15" onPointerDown={beginDrag("B")} />
                  <circle cx={B.x} cy={B.y} r={7} fill="#16a34a" onPointerDown={beginDrag("B")} />
                  <text x={B.x + 12} y={B.y - 12} className="geom-label">B</text>
                </>
              )}
              {!hiddenRef.current.C && (
                <>
                  <circle cx={C.x} cy={C.y} r={18} fill="#0ea5e9" opacity="0.15" onPointerDown={beginDrag("C")} />
                  <circle cx={C.x} cy={C.y} r={7} fill="#0ea5e9" onPointerDown={beginDrag("C")} />
                  <text x={C.x + 12} y={C.y - 12} className="geom-label">C</text>
                </>
              )}
              {!hiddenRef.current.D && (
                <>
                  <circle cx={D.x} cy={D.y} r={18} fill="#f59e0b" opacity="0.15" onPointerDown={beginDrag("D")} />
                  <circle cx={D.x} cy={D.y} r={7} fill="#f59e0b" onPointerDown={beginDrag("D")} />
                  <text x={D.x + 12} y={D.y - 12} className="geom-label">D</text>
                </>
              )}
            </svg>
          ) : mode === "cyclic" ? (
            <svg
              className="geom-stage"
              viewBox={`0 0 ${viewW} ${viewH}`}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Cyclic quadrilateral interactive stage"
              style={{ touchAction: "none" }}
            >
              <CyclicQuadrilateralPOC
                width={viewW}
                height={viewH}
                svgRef={svgRef}
                centerX={cx}
                centerY={cy}
                radius={R}
                onTelemetry={setTeleCyc}
              />
            </svg>
          ) : mode === "cyclicProof" ? (
            <CyclicProof width={viewW} height={viewH} centerX={cx} centerY={cy} radius={R} />
          ) : (
            <ExteriorAngleAnimator width={viewW} height={viewH} centerX={cx} centerY={cy} radius={R} />
          )}
        </div>
      </div>

      {/* ───────── Proof modal wired to current geometry ───────── */}
      <ProofModal
        open={showProof}
        onClose={() => setShowProof(false)}
        geo={{ viewW, viewH, cx, cy, R, A, B, C, centralDeg, inscC, angA, angB }}
      />
    </div>
  );
}
