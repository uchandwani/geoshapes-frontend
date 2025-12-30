import React, { useMemo, useRef, useState, useCallback } from "react";

/** Exterior angle at A equals ∠B + ∠C. */
export default function ExteriorAnglePOC({ width = 800, height = 500 }) {
  const W = width, H = height;

  const svgRef = useRef(null);
  const getLocalPoint = useCallback((clientX, clientY) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = clientY;
    const inv = svg.getScreenCTM()?.inverse();
    if (!inv) return { x: 0, y: 0 };
    const loc = pt.matrixTransform(inv);
    return { x: loc.x, y: loc.y };
  }, []);

  const [A, setA] = useState({ x: W * 0.30, y: H * 0.30 });
  const [B, setB] = useState({ x: W * 0.75, y: H * 0.65 });
  const [C, setC] = useState({ x: W * 0.20, y: H * 0.70 });

  const clamp = (p) => ({ x: Math.max(10, Math.min(W - 10, p.x)), y: Math.max(10, Math.min(H - 10, p.y)) });

  const v = (P, Q) => ({ x: Q.x - P.x, y: Q.y - P.y });
  const dot = (u, w) => u.x * w.x + u.y * w.y;
  const norm = (u) => Math.hypot(u.x, u.y) || 1;

  const angleAt = (V, P, N) => {
    const u = v(V, P), w = v(V, N);
    const cos = dot(u, w) / (norm(u) * norm(w));
    const clamped = Math.max(-1, Math.min(1, cos));
    return (Math.acos(clamped) * 180) / Math.PI;
  };

  const angB = useMemo(() => angleAt(B, C, A), [A, B, C]);
  const angC = useMemo(() => angleAt(C, A, B), [A, B, C]);

  // exterior at A: along BA extended beyond A vs AC
  const dirBA = useMemo(() => {
    const d = v(A, B); const n = norm(d);
    return n === 0 ? { x: -1, y: 0 } : { x: -d.x / n, y: -d.y / n }; // from A going away from B (extension)
  }, [A, B]);
  const E1 = { x: A.x + dirBA.x * 2000, y: A.y + dirBA.y * 2000 }; // far point to draw the line

  const theta = (P, Q) => Math.atan2(Q.y - P.y, Q.x - P.x);
  const aExt = theta(A, E1);
  const aAC  = theta(A, C);
  const extDeg = useMemo(() => {
    let d = Math.abs(aExt - aAC); if (d > Math.PI) d = 2 * Math.PI - d;
    return (d * 180) / Math.PI;
  }, [aExt, aAC]);

  const wedge = (V, r, a1, a2, color) => {
    let d = a2 - a1; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI;
    const largeArc = Math.abs(d) > Math.PI ? 1 : 0; const sweep = d >= 0 ? 1 : 0;
    const s = { x: V.x + r * Math.cos(a1), y: V.y + r * Math.sin(a1) };
    const e = { x: V.x + r * Math.cos(a2), y: V.y + r * Math.sin(a2) };
    return <path d={`M ${V.x} ${V.y} L ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} ${sweep} ${e.x} ${e.y} Z`} fill={color} opacity="0.14" />;
  };

  const dragRef = useRef(null);
  const onDown = (e, which) => { e.currentTarget.setPointerCapture?.(e.pointerId); dragRef.current = which; };
  const onMove = (e) => { if (!dragRef.current) return;
    const p = clamp(getLocalPoint(e.clientX, e.clientY));
    ({ A: setA, B: setB, C: setC }[dragRef.current])(p);
  };
  const onUp = (e) => { e.currentTarget.releasePointerCapture?.(e.pointerId); dragRef.current = null; };

  const r = 11, hitR = 26;

  return (
    <svg ref={svgRef} className="geom-stage" viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} onPointerMove={onMove} onPointerUp={onUp} role="img" aria-label="Exterior angle theorem">
      <defs><pattern id="ext-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" /></pattern></defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#ext-grid)" />

      {/* triangle */}
      <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`} fill="rgba(59,130,246,0.08)" stroke="#0ea5e9" strokeWidth="2.5" />

      {/* extension of BA beyond A */}
      <line x1={A.x} y1={A.y} x2={E1.x} y2={E1.y} stroke="#ef4444" strokeWidth="2.5" />
      <text x={A.x + 10} y={A.y - 8} className="geom-label" fill="#ef4444">extension</text>

      {/* wedges: exterior at A and interiors at B & C */}
      {wedge(A, 34, aExt, aAC, "#ef4444")}
      {wedge(B, 30, theta(B, C), theta(B, A), "#10b981")}
      {wedge(C, 30, theta(C, A), theta(C, B), "#10b981")}

      <text x={A.x + 12} y={A.y - 28} className="geom-label">Exterior ∠ ≈ {extDeg.toFixed(1)}°</text>
      <text x={W / 2} y={28} textAnchor="middle" className="geom-label">Exterior ∠ at A  ≈  ∠B + ∠C</text>

      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
          <circle cx={P.x} cy={P.y} r={hitR} fill="transparent" />
          <circle cx={P.x} cy={P.y} r={r} className="geom-handle" fill="#2563EB" stroke="#0F172A" strokeWidth="1.8" onPointerDown={(e) => onDown(e, id)} />
          <text x={P.x + 12} y={P.y + 18} className="geom-label">{id}</text>
        </g>
      ))}
    </svg>
  );
}
