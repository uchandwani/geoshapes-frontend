// src/SubtendedAnglesPOC.jsx
import React, { useMemo, useState, useCallback, useEffect } from "react";
import useSvgDrag from "./utils/useSvgDrag";

export default function SubtendedAnglesPOC({
  width,
  height,
  svgRef,

  // Driven by parent so targets match the visible circle
  centerX,
  centerY,
  radius,

  showTargets = false,
  targets: targetsProp = [],

  // optional arc constraint for C (point on minor arc AB)
  restrictCToMinorArc = true,

  centerGoal, // not used for snapping; kept for highlighting
  centerTol,
  highlightCenterGoal = false,

  onTelemetry,
}) {
  const w = width ?? 0;
  const h = height ?? 0;

  const cx = centerX ?? w * 0.45;
  const cy = centerY ?? h * 0.50;
  const R = radius ?? Math.min(w, h) * 0.35;

  // ---- helpers to place points on the circle (screen coords)
  const ptCW = useCallback(
    (deg) => {
      const rad = (Math.PI / 180) * (deg - 90); // screen degrees -> radians
      return { x: cx + R * Math.cos(rad), y: cy + R * Math.sin(rad) };
    },
    [cx, cy, R]
  );

  // ---- initial positions
  const [A, setA] = useState(() => ptCW(240)); // bottom-left
  const [B, setB] = useState(() => ptCW(100)); // right side
  const [C, setC] = useState(() => ptCW(330)); // upper-left-ish (moveable)

  // Local fallback targets (only used if parent doesn't pass targets)
  const localTargets = useMemo(() => {
    return [
      { ...ptCW(300), label: "X" },
      { ...ptCW(60), label: "Y" },
    ];
  }, [ptCW]);

  const targets = useMemo(() => {
    return targetsProp?.length ? targetsProp : localTargets;
  }, [targetsProp, localTargets]);

  const O = useMemo(() => ({ x: cx, y: cy }), [cx, cy]);

  // ---- math helpers
  const ang = (P, Q) => Math.atan2(P.y - Q.y, P.x - Q.x); // screen coords
  const normDeg = (rad) => (rad * 180) / Math.PI;
  const toRad = (deg) => (deg * Math.PI) / 180;

  const TAU = Math.PI * 2;
  const norm2pi = (a) => {
    a %= TAU;
    return a < 0 ? a + TAU : a;
  };

  // distance going in +angle direction
  const posDist = (a, b) => norm2pi(b - a);

  const smallDiff = (a, b) => {
    let d = Math.abs(a - b);
    if (d > Math.PI) d = TAU - d;
    return d;
  };

  // ---- angles (measured)
  const centerDeg = useMemo(() => {
    const a = ang(A, O);
    const b = ang(B, O);
    return normDeg(smallDiff(a, b));
  }, [A, B, O]);

  const inscribedC = useMemo(() => {
    const a = ang(A, C);
    const b = ang(B, C);
    return normDeg(smallDiff(a, b));
  }, [A, B, C]);

  // ---- arc AB (draw MINOR arc path)
  const arcPath = useMemo(() => {
    const aA = norm2pi(ang(A, O));
    const aB = norm2pi(ang(B, O));
    const dPos = posDist(aA, aB);
    const dNeg = TAU - dPos;
    const sweep = dPos <= dNeg ? 1 : 0; // choose shorter direction
    const largeArc = 0; // always minor arc
    return `M ${A.x} ${A.y} A ${R} ${R} 0 ${largeArc} ${sweep} ${B.x} ${B.y}`;
  }, [A, B, O, R]);

  // ---- snapping logic for A/B to make ∠AOB ≈ 60° or 180°
  const SNAP_TOL = toRad(2);
  const GOALS = [toRad(60), toRad(180)];

  const wrapPI = (a) => {
    while (a <= -Math.PI) a += TAU;
    while (a > Math.PI) a -= TAU;
    return a;
  };

  const snapAngleIfClose = (rawTheta, otherTheta) => {
    const cands = [];
    for (const g of GOALS) {
      cands.push(wrapPI(otherTheta + g));
      cands.push(wrapPI(otherTheta - g));
    }
    let best = rawTheta;
    let bestDist = SNAP_TOL + 1;
    for (const c of cands) {
      const d = smallDiff(rawTheta, c);
      if (d < bestDist) {
        best = c;
        bestDist = d;
      }
    }
    return bestDist <= SNAP_TOL ? best : rawTheta;
  };

  // Constrain arbitrary point to this circle (no snapping)
  const clampToCircle = useCallback((p) => {
    const a = Math.atan2(p.y - cy, p.x - cx);
    return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
  }, [cx, cy, R]);

  // ---- constrain C to MINOR arc AB (optional)
  const clampCToMinorArc = useCallback((pOnCircle) => {
    const aA = norm2pi(ang(A, O));
    const aB = norm2pi(ang(B, O));
    const aP = norm2pi(ang(pOnCircle, O));

    const dAB = posDist(aA, aB);
    const dBA = posDist(aB, aA);

    // minor arc is along +direction from start -> end
    const start = dAB <= dBA ? aA : aB;
    const end   = dAB <= dBA ? aB : aA;
    const dSE = posDist(start, end);

    const dSP = posDist(start, aP);
    const eps = 1e-6;
    const onMinor = dSP <= dSE + eps;

    if (onMinor) return pOnCircle;

    // outside: snap to whichever endpoint (A or B) is angularly closer
    const distToA = smallDiff(aP, aA);
    const distToB = smallDiff(aP, aB);
    const target = distToA <= distToB ? aA : aB;

    return { x: cx + R * Math.cos(target), y: cy + R * Math.sin(target) };
  }, [A, B, cx, cy, R]);

  // ---- drag
  const { bindHandle } = useSvgDrag({
    svgRef,
    onDrag: ({ x, y, handle }) => {
      const rawTheta = Math.atan2(y - cy, x - cx);

      if (handle === "A" || handle === "B") {
        const otherTheta = handle === "A" ? ang(B, O) : ang(A, O);
        const theta = snapAngleIfClose(rawTheta, otherTheta);
        const p = { x: cx + R * Math.cos(theta), y: cy + R * Math.sin(theta) };
        handle === "A" ? setA(p) : setB(p);
        return;
      }

      if (handle === "C") {
        let p = clampToCircle({ x, y });
        if (restrictCToMinorArc) p = clampCToMinorArc(p);
        setC(p);
      }
    },
  });

  // ---- telemetry up
  useEffect(() => {
    onTelemetry?.({
      A, B, C,
      targets,
      centerDeg,
      inscribedC,
      restrictCToMinorArc,
    });
  }, [A, B, C, targets, centerDeg, inscribedC, restrictCToMinorArc, onTelemetry]);

  // ---- snap C to targets when dropped very close (optional)
  useEffect(() => {
    if (!showTargets || !targets?.length) return;
    const near = targets.find(t => Math.hypot(C.x - t.x, C.y - t.y) < 12);
    if (near) setC({ x: near.x, y: near.y });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [C.x, C.y, showTargets, targets]);

  // ---- drawing helpers (WEDGE that matches the measured smaller angle)
  const wedgeSmall = (V, r, a1, a2, color) => {
    const A1 = norm2pi(a1);
    const A2 = norm2pi(a2);

    const dPos = posDist(A1, A2);   // along + direction
    const dNeg = TAU - dPos;
    const usePos = dPos <= dNeg;    // choose smaller
    const sweep = usePos ? 1 : 0;
    const d = usePos ? dPos : dNeg;
    const largeArc = d > Math.PI ? 1 : 0;

    const sAng = A1;
    const eAng = A2;

    const s = { x: V.x + r * Math.cos(sAng), y: V.y + r * Math.sin(sAng) };
    const e = { x: V.x + r * Math.cos(eAng), y: V.y + r * Math.sin(eAng) };

    return (
      <path
        d={`M ${V.x} ${V.y} L ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} ${sweep} ${e.x} ${e.y} Z`}
        fill={color}
        opacity="0.14"
        stroke="none"
      />
    );
  };

  const aO = ang(A, O), bO = ang(B, O);
  const aC = ang(A, C), bC = ang(B, C);

  const rDot = 8, hitR = 26;

  return (
    <g style={{ touchAction: "none" }}>
      {/* circle */}
      <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#334155" strokeWidth="1.5" />

      {/* targets */}
      {showTargets && targets?.length > 0 && (
        <g opacity={0.95}>
          {targets.map((t, i) => (
            <g key={i}>
              <circle cx={t.x} cy={t.y} r={12} fill="none" stroke="#ef4444" strokeDasharray="4 4" />
              <circle cx={t.x} cy={t.y} r={3.5} fill="#ef4444" />
              {t.label && (
                <text x={t.x + 10} y={t.y - 10} fontSize="12" fill="#ef4444" fontWeight="600">
                  {t.label}
                </text>
              )}
            </g>
          ))}
        </g>
      )}

      {/* radii + chord + arc */}
      <line x1={cx} y1={cy} x2={A.x} y2={A.y} stroke="#94a3b8" strokeWidth="1.5" />
      <line x1={cx} y1={cy} x2={B.x} y2={B.y} stroke="#94a3b8" strokeWidth="1.5" />
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#0ea5e9" strokeWidth="2" />
      <path d={arcPath} fill="none" stroke="#22c55e" strokeWidth="2" />

      {/* chords from C (this is the subtended angle by chord AB at point C) */}
      <line x1={C.x} y1={C.y} x2={A.x} y2={A.y} stroke="#16a34a" strokeWidth="1.5" />
      <line x1={C.x} y1={C.y} x2={B.x} y2={B.y} stroke="#16a34a" strokeWidth="1.5" />

      {/* wedges (visual angle markers) */}
      {wedgeSmall(O, 42, aO, bO, "#0ea5e9")}
      {wedgeSmall(C, 26, aC, bC, "#22c55e")}

      {/* labels */}
      <circle cx={cx} cy={cy} r={3} fill="#334155" />
      <text x={cx} y={cy - 22} fontSize="12" textAnchor="middle" fill="#0f172a">
        ∠AOB ≈ {centerDeg.toFixed(1)}°   and   ∠ACB ≈ {inscribedC.toFixed(1)}°
      </text>
      <text x={cx} y={cy - 6} fontSize="12" textAnchor="middle" fill="#0f172a">
        (Center angle is 2× circumference angle on the same arc)
      </text>

      <text x={C.x + 10} y={C.y - 10} fontSize="12" fill="#0f172a">
        ∠ACB ≈ {inscribedC.toFixed(1)}°
      </text>

      {restrictCToMinorArc && (
        <text x={cx} y={cy + 18} fontSize="12" textAnchor="middle" fill="#0f172a">
          C constrained to MINOR arc AB (so ∠ACB can be obtuse)
        </text>
      )}

      {/* draggables */}
      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
          <circle cx={P.x} cy={P.y} r={hitR} fill="transparent" {...bindHandle(id)} />
          <circle cx={P.x} cy={P.y} r={rDot} fill="#2563EB" stroke="#0F172A" strokeWidth="1.5" />
          <text x={P.x + 10} y={P.y - 10} fontSize="12" fill="#334155">{id}</text>
        </g>
      ))}
    </g>
  );
}
