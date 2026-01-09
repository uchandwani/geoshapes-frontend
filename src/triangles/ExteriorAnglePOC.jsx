import React, { useMemo, useRef, useState, useCallback } from "react";

/** Exterior angle at A equals ∠B + ∠C. */
export default function ExteriorAnglePOC({ width = 800, height = 500, showExtensionEnd = false }) {
  const W = width,
    H = height;

  const svgRef = useRef(null);

  const getLocalPoint = useCallback((clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const inv = svg.getScreenCTM()?.inverse();
    if (!inv) return { x: 0, y: 0 };
    const loc = pt.matrixTransform(inv);
    return { x: loc.x, y: loc.y };
  }, []);

  const [A, setA] = useState({ x: W * 0.3, y: H * 0.3 });
  const [B, setB] = useState({ x: W * 0.75, y: H * 0.65 });
  const [C, setC] = useState({ x: W * 0.2, y: H * 0.7 });

  const clamp = useCallback(
    (p) => ({
      x: Math.max(10, Math.min(W - 10, p.x)),
      y: Math.max(10, Math.min(H - 10, p.y)),
    }),
    [W, H]
  );

  const v = (P, Q) => ({ x: Q.x - P.x, y: Q.y - P.y });
  const dot = (u, w) => u.x * w.x + u.y * w.y;
  const norm = (u) => Math.hypot(u.x, u.y) || 1;

  const angleAt = (V, P, N) => {
    const u = v(V, P),
      w = v(V, N);
    const cos = dot(u, w) / (norm(u) * norm(w));
    const clamped = Math.max(-1, Math.min(1, cos));
    return (Math.acos(clamped) * 180) / Math.PI;
  };

  const theta = (P, Q) => Math.atan2(Q.y - P.y, Q.x - P.x);

  const angB = useMemo(() => angleAt(B, C, A), [A, B, C]);
  const angC = useMemo(() => angleAt(C, A, B), [A, B, C]);

  /* =========================
     ✅ LIMITED EXTENSION: define a finite endpoint D on BA produced beyond A
     - We compute direction away from B
     - Then intersect that ray with the SVG bounds (minus padding)
     ========================= */
  const dirBA = useMemo(() => {
    const d = v(A, B);
    const n = norm(d);
    // direction from A going away from B (extension)
    return n === 0 ? { x: -1, y: 0 } : { x: -d.x / n, y: -d.y / n };
  }, [A, B]);

  const D = useMemo(() => {
    const pad = 14; // keep D slightly inside the border
    const minX = pad;
    const maxX = W - pad;
    const minY = pad;
    const maxY = H - pad;

    const ux = dirBA.x;
    const uy = dirBA.y;

    // Find the smallest positive t where A + t*u hits the box boundary
    const candidates = [];

    if (Math.abs(ux) > 1e-9) {
      const tx1 = (minX - A.x) / ux;
      const tx2 = (maxX - A.x) / ux;
      if (tx1 > 0) candidates.push(tx1);
      if (tx2 > 0) candidates.push(tx2);
    }
    if (Math.abs(uy) > 1e-9) {
      const ty1 = (minY - A.y) / uy;
      const ty2 = (maxY - A.y) / uy;
      if (ty1 > 0) candidates.push(ty1);
      if (ty2 > 0) candidates.push(ty2);
    }

    // fallback length if something weird happens
    const fallback = Math.min(W, H) * 0.7;

    const tHit = candidates.length ? Math.min(...candidates) : fallback;

    // pull back slightly so it stays inside
    const t = Math.max(20, tHit * 0.98);

    return { x: A.x + ux * t, y: A.y + uy * t };
  }, [A, dirBA.x, dirBA.y, W, H]);

  const aExt = useMemo(() => theta(A, D), [A, D]);
  const aAC = useMemo(() => theta(A, C), [A, C]);

  const extDeg = useMemo(() => {
    let d = Math.abs(aExt - aAC);
    if (d > Math.PI) d = 2 * Math.PI - d;
    return (d * 180) / Math.PI;
  }, [aExt, aAC]);

  const wedge = (V, r, a1, a2, color) => {
    let d = a2 - a1;
    while (d <= -Math.PI) d += 2 * Math.PI;
    while (d > Math.PI) d -= 2 * Math.PI;

    const sweep = d >= 0 ? 1 : 0;

    const s = { x: V.x + r * Math.cos(a1), y: V.y + r * Math.sin(a1) };
    const e = { x: V.x + r * Math.cos(a2), y: V.y + r * Math.sin(a2) };

    return (
      <path
        d={`M ${V.x} ${V.y} L ${s.x} ${s.y} A ${r} ${r} 0 0 ${sweep} ${e.x} ${e.y} Z`}
        fill={color}
        opacity="0.14"
      />
    );
  };

  const dragRef = useRef({ which: null, pointerId: null });

  const onDown = (e, which) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { which, pointerId: e.pointerId };
  };

  const onMove = (e) => {
    const dr = dragRef.current;
    if (!dr?.which || dr.pointerId !== e.pointerId) return;
    const p = clamp(getLocalPoint(e.clientX, e.clientY));
    ({ A: setA, B: setB, C: setC }[dr.which] || (() => {}))(p);
  };

  const onUp = (e) => {
    const dr = dragRef.current;
    if (dr?.pointerId === e.pointerId) dragRef.current = { which: null, pointerId: null };
  };

  const r = 11,
    hitR = 26;

  return (
    <svg
      ref={svgRef}
      className="geom-stage"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: "100%", height: "100%" }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      role="img"
      aria-label="Exterior angle theorem"
    >
      <defs>
        <pattern id="ext-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#ext-grid)" />

      {/* triangle */}
      <polygon
        points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
        fill="rgba(59,130,246,0.08)"
        stroke="#0ea5e9"
        strokeWidth="2.5"
      />

      {/* ✅ LIMITED extension of BA beyond A: segment AD (not infinite) */}
      <line x1={A.x} y1={A.y} x2={D.x} y2={D.y} stroke="#ef4444" strokeWidth="2.5" />
      <text x={A.x + 10} y={A.y - 8} className="geom-label" fill="#ef4444">
        extension
      </text>
      {showExtensionEnd ? <circle cx={D.x} cy={D.y} r={4} fill="#ef4444" /> : null}

      {/* wedges: exterior at A and interiors at B & C */}
      {wedge(A, 34, aExt, aAC, "#ef4444")}
      {wedge(B, 30, theta(B, C), theta(B, A), "#10b981")}
      {wedge(C, 30, theta(C, A), theta(C, B), "#10b981")}

      <text x={A.x + 12} y={A.y - 28} className="geom-label">
        Exterior ∠ ≈ {extDeg.toFixed(1)}°
      </text>

      <text x={W / 2} y={28} textAnchor="middle" className="geom-label">
        Exterior ∠ at A ≈ ∠B + ∠C ({(angB + angC).toFixed(1)}°)
      </text>

      {/* draggable vertices */}
      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
          {/* hit target */}
          <circle
            cx={P.x}
            cy={P.y}
            r={hitR}
            fill="transparent"
            style={{ cursor: "grab" }}
            onPointerDown={(e) => onDown(e, id)}
          />
          {/* visible handle */}
          <circle
            cx={P.x}
            cy={P.y}
            r={r}
            className="geom-handle"
            fill="#2563EB"
            stroke="#0F172A"
            strokeWidth="1.8"
            style={{ cursor: "grab" }}
            onPointerDown={(e) => onDown(e, id)}
          />
          <text x={P.x + 12} y={P.y + 18} className="geom-label">
            {id}
          </text>
        </g>
      ))}
    </svg>
  );
}
