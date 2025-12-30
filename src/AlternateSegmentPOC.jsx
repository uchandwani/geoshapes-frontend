// src/AlternateSegmentPOC.jsx
import React, { useMemo, useState, useCallback, useEffect } from "react";
import useSvgDrag from "./utils/useSvgDrag";

/**
 * Alternate Segment Theorem POC
 * - Draggable A, B, C on the circle
 * - Draggable D constrained on the tangent at A
 * - Shows equality: external ∠DAC (tangent vs AC) == internal ∠ABC
 * - Emits telemetry:
 *   { A,B,C,D, centerDegAB, exteriorDAC, angleABC,  // new
 *     tangentAB, inscribedACB }                     // legacy pair (kept for back-compat)
 */
export default function AlternateSegmentPOC({
  width = 800,
  height = 600,
  svgRef,
  centerX,
  centerY,
  radius,
  tangentHalfLen = 200, // 200px each side of A
  onTelemetry,
}) {
  const cx = centerX ?? width * 0.5;
  const cy = centerY ?? height * 0.52;
  const R  = radius ?? Math.min(width, height) * 0.38;

  const toRad = (deg) => (deg * Math.PI) / 180;

  /* ---------- constrain to circle ---------- */
  const clampToCircle = useCallback(
    (p) => {
      const a = Math.atan2(p.y - cy, p.x - cx);
      return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
    },
    [cx, cy, R]
  );

  /* ---------- initial points ---------- */
  const [A, setA] = useState({ x: cx + R * Math.cos(toRad(-25)),  y: cy + R * Math.sin(toRad(-25))  });
  const [B, setB] = useState({ x: cx + R * Math.cos(toRad(155)),  y: cy + R * Math.sin(toRad(155))  });
  const [C, setC] = useState({ x: cx + R * Math.cos(toRad(60)),   y: cy + R * Math.sin(toRad(60))   });

  /* ---------- angle helpers ---------- */
  const angFrom = (P, Q) => Math.atan2(P.y - Q.y, P.x - Q.x); // angle of Q->P
  const normAng = (a) => {
    while (a <= -Math.PI) a += 2 * Math.PI;
    while (a >  Math.PI)  a -= 2 * Math.PI;
    return a;
  };
  const diffAbs = (a, b) => Math.abs(normAng(a - b));
  const toDeg   = (rad) => (rad * 180) / Math.PI;
  const interiorDeg = (prev, V, next) => toDeg(diffAbs(angFrom(prev, V), angFrom(next, V)));

  /* ---------- central angle AOB (for a diameter task) ---------- */
  const centerDegAB = useMemo(() => {
    const aA = angFrom(A, { x: cx, y: cy });
    const aB = angFrom(B, { x: cx, y: cy });
    let d = diffAbs(aA, aB);
    if (d > Math.PI) d = 2 * Math.PI - d; // smaller central angle
    return toDeg(d);
  }, [A, B, cx, cy]);

  /* ---------- tangent geometry at A ---------- */
  const angleOA = useMemo(() => Math.atan2(A.y - cy, A.x - cx), [A, cx, cy]);
  const tanDirA = useMemo(() => angleOA + Math.PI / 2, [angleOA]); // one of the two tangent directions

  // Finite tangent endpoints (for the dashed guide)
  const tanA1 = useMemo(
    () => ({ x: A.x + tangentHalfLen * Math.cos(tanDirA), y: A.y + tangentHalfLen * Math.sin(tanDirA) }),
    [A, tanDirA, tangentHalfLen]
  );
  const tanA2 = useMemo(
    () => ({ x: A.x - tangentHalfLen * Math.cos(tanDirA), y: A.y - tangentHalfLen * Math.sin(tanDirA) }),
    [A, tanDirA, tangentHalfLen]
  );

  /* ---------- point D constrained along the tangent ---------- */
  const [dParam, setDParam] = useState(tangentHalfLen * 0.7); // signed distance from A along +tanDirA
  const uTan = useMemo(() => ({ x: Math.cos(tanDirA), y: Math.sin(tanDirA) }), [tanDirA]);
  const D = useMemo(
    () => ({ x: A.x + dParam * uTan.x, y: A.y + dParam * uTan.y }),
    [A, dParam, uTan]
  );

  /* ---------- angles for the new comparison ---------- */
  // exterior angle at A between DA and AC (acute)
  const exteriorDAC = useMemo(() => {
    let d = diffAbs(angFrom(D, A), angFrom(C, A)); // between AD and AC
    if (d > Math.PI / 2) d = Math.PI - d;          // show the acute version
    return toDeg(d);
  }, [A, C, D]);

  // internal angle at B between BA and BC
  const angleABC = useMemo(() => interiorDeg(A, B, C), [A, B, C]);

  /* ---------- legacy pair retained (tangent vs AB, inscribed at C) ---------- */
  const chordDirAB_fromA = useMemo(() => Math.atan2(B.y - A.y, B.x - A.x), [A, B]);
  const tangentAB = useMemo(() => {
    let d = diffAbs(tanDirA, chordDirAB_fromA);
    if (d > Math.PI / 2) d = Math.PI - d;
    return toDeg(d);
  }, [tanDirA, chordDirAB_fromA]);
  const inscribedACB = useMemo(() => interiorDeg(A, C, B), [A, B, C]);

  /* ---------- drag ---------- */
  const { bindHandle } = useSvgDrag({
    svgRef,
    onDrag: ({ x, y, handle }) => {
      if (handle === "A" || handle === "B" || handle === "C") {
        const p = clampToCircle({ x, y });
        if (handle === "A") setA(p);
        if (handle === "B") setB(p);
        if (handle === "C") setC(p);
        return;
      }
      if (handle === "D") {
        // project (x,y) onto the tangent through A and clamp to segment [-tangentHalfLen, +tangentHalfLen]
        const vx = x - A.x, vy = y - A.y;
        const s = vx * uTan.x + vy * uTan.y; // signed distance along uTan
        const clamped = Math.max(-tangentHalfLen, Math.min(tangentHalfLen, s));
        setDParam(clamped);
      }
    },
  });

  const r = 9, hitR = 26;

  /* ---------- telemetry ---------- */
  useEffect(() => {
    onTelemetry?.({
      A, B, C, D,
      centerDegAB,
      exteriorDAC, angleABC,     // NEW pair (tangent vs AC) ≈ (∠ABC)
      tangentAB, inscribedACB,   // legacy pair (tangent vs AB) ≈ (∠ACB)
    });
  }, [A, B, C, D, centerDegAB, exteriorDAC, angleABC, tangentAB, inscribedACB, onTelemetry]);

  /* ---------- visual wedges ---------- */
  const wedge = (O, a1, a2, rW, color, opacity = 0.22) => {
    let d = a2 - a1;
    while (d <= -Math.PI) d += 2 * Math.PI;
    while (d >  Math.PI)  d -= 2 * Math.PI;
    const la = Math.abs(d) > Math.PI ? 1 : 0;
    const sw = d >= 0 ? 1 : 0;
    const s = { x: O.x + rW * Math.cos(a1), y: O.y + rW * Math.sin(a1) };
    const e = { x: O.x + rW * Math.cos(a2), y: O.y + rW * Math.sin(a2) };
    return <path d={`M ${O.x} ${O.y} L ${s.x} ${s.y} A ${rW} ${rW} 0 ${la} ${sw} ${e.x} ${e.y} Z`} fill={color} opacity={opacity} />;
  };

  // wedge at A between AD and AC (acute)
  const aAD = useMemo(() => angFrom(D, A), [A, D]);
  const aAC = useMemo(() => angFrom(C, A), [A, C]);
  const aA_start = useMemo(() => {
    // choose direction that draws the acute wedge
    const dSigned = normAng(aAC - aAD);
    return dSigned > 0 ? aAD : aAC;
  }, [aAD, aAC]);
  const aA_end = useMemo(() => (aA_start === aAD ? aAC : aAD), [aA_start, aAD, aAC]);

  return (
    <g style={{ touchAction: "none" }}>
      {/* Circle */}
      <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#334155" strokeWidth="1.8" />

      {/* Triangle ABC */}
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#0ea5e9" strokeWidth="2.5" />
      <line x1={A.x} y1={A.y} x2={C.x} y2={C.y} stroke="#0ea5e9" strokeWidth="2.5" />
      <line x1={B.x} y1={B.y} x2={C.x} y2={C.y} stroke="#0ea5e9" strokeWidth="2.5" />

      {/* Tangent at A (finite guide) */}
      <line x1={tanA1.x} y1={tanA1.y} x2={tanA2.x} y2={tanA2.y}
            stroke="#ef4444" strokeWidth="2.2" strokeDasharray="6 6" />
      <text x={A.x + 12} y={A.y + 18} className="geom-label" fill="#ef4444">tangent @A</text>

      {/* Segment AD (bold) */}
      <line x1={A.x} y1={A.y} x2={D.x} y2={D.y} stroke="#ef4444" strokeWidth="3" />

      {/* Equal-angle wedges (same color) — ext ∠DAC and int ∠ABC */}
      {wedge(A, aA_start, aA_end, 48, "#f59e0b")}
      {wedge(B, angFrom(A, B), angFrom(C, B), 36, "#f59e0b")}

      {/* Headline summary */}
      <text x={cx} y={cy - (R + 18)} textAnchor="middle" className="geom-label" fill="#0f172a">
        ext ∠DAC ≈ {exteriorDAC.toFixed(1)}°,   ∠ABC ≈ {angleABC.toFixed(1)}°
      </text>

      {/* labels */}
      <text x={A.x + 12} y={A.y - 12} className="geom-label">A</text>
      <text x={B.x + 12} y={B.y - 12} className="geom-label">B</text>
      <text x={C.x + 12} y={C.y - 12} className="geom-label">C</text>
      <text x={D.x + 10} y={D.y - 10} className="geom-label">D</text>
      <text x={cx} y={cy + R + 34} textAnchor="middle" className="geom-label">
        central ∠AOB ≈ {centerDegAB.toFixed(1)}°
      </text>

      {/* draggable points */}
      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
          <circle cx={P.x} cy={P.y} r={hitR} fill="transparent" {...bindHandle(id)} />
          <circle cx={P.x} cy={P.y} r={r} className="geom-handle" fill="#2563EB" stroke="#0F172A" strokeWidth="1.6" />
        </g>
      ))}

      {/* D: constrained handle on the tangent */}
      <g>
        <circle cx={D.x} cy={D.y} r={hitR} fill="transparent" {...bindHandle("D")} />
        <circle cx={D.x} cy={D.y} r={r} className="geom-handle" fill="#111827" stroke="#0F172A" strokeWidth="1.6" />
      </g>
    </g>
  );
}
