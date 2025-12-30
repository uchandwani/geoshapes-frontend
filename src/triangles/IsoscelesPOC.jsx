import React, { useMemo, useRef, useState, useCallback, useEffect } from "react";

/** Keeps AB = AC by constraining A to the perpendicular bisector of BC. */
export default function IsoscelesPOC({ width = 800, height = 500 }) {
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

  const [B, setB] = useState({ x: W * 0.25, y: H * 0.70 });
  const [C, setC] = useState({ x: W * 0.75, y: H * 0.70 });
  const [A, setA] = useState({ x: W * 0.50, y: H * 0.30 }); // will be projected to perp-bisector automatically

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

  // Perpendicular bisector of BC, project A to it
  const projectA = useCallback((A0, Bp = B, Cp = C) => {
    const M = { x: (Bp.x + Cp.x) / 2, y: (Bp.y + Cp.y) / 2 };
    const d = v(Bp, Cp);
    // direction of perp bisector
    let dir = { x: -d.y, y: d.x };
    const len = norm(dir);
    if (len === 0) dir = { x: 1, y: 0 }; else { dir = { x: dir.x / len, y: dir.y / len }; }
    // line: M + t*dir; project A0 onto this line
    const MA = v(M, A0);
    const t = dot(MA, dir); // since dir is unit
    const P = { x: M.x + t * dir.x, y: M.y + t * dir.y };
    return clamp(P);
  }, [B, C]);

  // keep A on the perp-bisector whenever B or C moves
  useEffect(() => { setA((a) => projectA(a, B, C)); }, [B, C, projectA]);

  const angB = useMemo(() => angleAt(B, A, C), [A, B, C]);
  const angC = useMemo(() => angleAt(C, B, A), [A, B, C]);

  const theta = (P, Q) => Math.atan2(Q.y - P.y, Q.x - P.x);
  const wedge = (V, r, P, N, color) => {
    const a1 = theta(V, P), a2 = theta(V, N);
    let d = a2 - a1; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI;
    const largeArc = Math.abs(d) > Math.PI ? 1 : 0; const sweep = d >= 0 ? 1 : 0;
    const s = { x: V.x + r * Math.cos(a1), y: V.y + r * Math.sin(a1) };
    const e = { x: V.x + r * Math.cos(a2), y: V.y + r * Math.sin(a2) };
    return <path d={`M ${V.x} ${V.y} L ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} ${sweep} ${e.x} ${e.y} Z`} fill={color} opacity="0.14" />;
  };

  const dragRef = useRef(null);
  const onDown = (e, which) => { e.currentTarget.setPointerCapture?.(e.pointerId); dragRef.current = which; };
  const onMove = (e) => {
    if (!dragRef.current) return;
    const p = clamp(getLocalPoint(e.clientX, e.clientY));
    if (dragRef.current === "A") setA(projectA(p));           // keep on perp-bisector
    if (dragRef.current === "B") setB(p);
    if (dragRef.current === "C") setC(p);
  };
  const onUp = (e) => { e.currentTarget.releasePointerCapture?.(e.pointerId); dragRef.current = null; };

  const r = 11, hitR = 26;

  return (
    <svg ref={svgRef} className="geom-stage" viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} onPointerMove={onMove} onPointerUp={onUp} role="img" aria-label="Isosceles triangle">
      <defs><pattern id="iso-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" /></pattern></defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#iso-grid)" />

      {/* triangle */}
      <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`} fill="rgba(59,130,246,0.08)" stroke="#0ea5e9" strokeWidth="2.5" />

      {/* wedges at base angles */}
      {wedge(B, 34, A, C, "#10b981")}
      {wedge(C, 34, B, A, "#10b981")}

      <text x={B.x + 12} y={B.y - 10} className="geom-label">∠B ≈ {angB.toFixed(1)}°</text>
      <text x={C.x + 12} y={C.y - 10} className="geom-label">∠C ≈ {angC.toFixed(1)}°</text>
      <text x={W / 2} y={28} textAnchor="middle" className="geom-label">AB = AC ⇒ ∠B ≈ ∠C</text>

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
