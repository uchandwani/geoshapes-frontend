import React, { useMemo, useRef, useState, useCallback } from "react";

/**
 * SubtendedAnglesVisualizer
 * - Draggable P, Q, A constrained to the circumference
 * - Shows ∠POQ (minor + reflex), ∠PAQ and the relationship live
 * - Switches the central arc visualization (minor vs reflex) depending on where A lies
 */
export default function SubtendedAnglesVisualizer() {
  /* ---------- geometry setup ---------- */
  const W = 520, H = 520;
  const cx = W / 2, cy = H / 2, R = 200;
  const svgRef = useRef(null);

  // store angles (radians) of P, Q, A on the circle
  const [pAng, setPAng] = useState(Math.PI * 0.15);
  const [qAng, setQAng] = useState(Math.PI * 1.3);
  const [aAng, setAAng] = useState(Math.PI * 0.75);
  const [dragPoint, setDragPoint] = useState(null); // 'P' | 'Q' | 'A' | null

  /* ---------- helpers ---------- */
  const TAU = Math.PI * 2;

  const norm = (ang) => ((ang % TAU) + TAU) % TAU;

  const toXY = (theta) => ({ x: cx + R * Math.cos(theta), y: cy + R * Math.sin(theta) });

  const atan2Angle = (x, y) => norm(Math.atan2(y - cy, x - cx));

  // smallest positive ccw distance a->b (0..2π)
  const ccwDist = (a, b) => norm(b - a);

  const minorCentralDeg = (a, b) => {
    const d = ccwDist(a, b);
    const minor = Math.min(d, TAU - d);
    return (minor * 180) / Math.PI;
  };

  const reflexCentralDeg = (a, b) => 360 - minorCentralDeg(a, b);

  // angle at vertex V between rays V->X and V->Y, interior in [0, 180]
  const angleAt = (V, X, Y) => {
    const v1 = { x: X.x - V.x, y: X.y - V.y };
    const v2 = { x: Y.x - V.x, y: Y.y - V.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const m1 = Math.hypot(v1.x, v1.y), m2 = Math.hypot(v2.x, v2.y);
    const c = Math.min(1, Math.max(-1, dot / (m1 * m2)));
    const rad = Math.acos(c);
    return (rad * 180) / Math.PI;
  };

  // True if t lies strictly on the minor arc between a and b (excluding endpoints)
  const isOnMinorArc = (a, b, t) => {
    a = norm(a); b = norm(b); t = norm(t);

    const dAB = ccwDist(a, b);
    const dBA = ccwDist(b, a);

    // choose direction for the minor arc
    const start = dAB <= dBA ? a : b;
    const end   = dAB <= dBA ? b : a;
    const span  = ccwDist(start, end);

    const dt = ccwDist(start, t);

    const eps = 1e-6;
    return dt > eps && dt < span - eps;
  };

  /* ---------- derived points & angles ---------- */
  const P = toXY(pAng);
  const Q = toXY(qAng);
  const A = toXY(aAng);
  const O = { x: cx, y: cy };

  const anglePOQ_minor = useMemo(() => minorCentralDeg(pAng, qAng), [pAng, qAng]);
  const anglePOQ_reflex = useMemo(() => reflexCentralDeg(pAng, qAng), [pAng, qAng]);
  const anglePAQ = useMemo(() => angleAt(A, P, Q), [A, P, Q]);

  const aOnMinor = isOnMinorArc(pAng, qAng, aAng);

  const statement =
    aOnMinor
      ? `Reflex ∠POQ = ${anglePOQ_reflex.toFixed(1)}°  ≈  2 × ∠PAQ = ${(2 * anglePAQ).toFixed(1)}°`
      : `∠POQ (minor) = ${anglePOQ_minor.toFixed(1)}°  ≈  2 × ∠PAQ = ${(2 * anglePAQ).toFixed(1)}°`;

  /* ---------- dragging ---------- */
  const onPointerDown = (name) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragPoint(name);
  };

  const onPointerMove = useCallback((e) => {
    if (!dragPoint) return;
    const svg = svgRef.current;
    if (!svg) return;

    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;

    const { x, y } = pt.matrixTransform(svg.getScreenCTM().inverse());
    const ang = atan2Angle(x, y);

    if (dragPoint === "P") setPAng(ang);
    if (dragPoint === "Q") setQAng(ang);
    if (dragPoint === "A") setAAng(ang);
  }, [dragPoint]);

  const onPointerUp = (e) => {
    try { e?.currentTarget?.releasePointerCapture?.(e.pointerId); } catch {}
    setDragPoint(null);
  };

  /* ---------- little angle arc paths ---------- */
  const arcPath = (center, fromVec, toVec, r = 26, largeArcFlag = 0, sweepFlag = 1) => {
    const s = {
      x: center.x + r * Math.cos(fromVec),
      y: center.y + r * Math.sin(fromVec),
    };
    const e = {
      x: center.x + r * Math.cos(toVec),
      y: center.y + r * Math.sin(toVec),
    };
    const laf = largeArcFlag ? 1 : 0;
    const swf = sweepFlag ? 1 : 0;
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${laf} ${swf} ${e.x} ${e.y}`;
  };

  /* ---------- central arc (minor + reflex) ---------- */
  const dPQ = ccwDist(pAng, qAng);
  const minorIsPtoQ = dPQ <= Math.PI;

  const fromO = minorIsPtoQ ? pAng : qAng;
  const toO   = minorIsPtoQ ? qAng : pAng;

  // Minor arc at O
  const centralArcMinor = arcPath(O, fromO, toO, 34, 0, 1);

  // Reflex arc at O: take the opposite sweep and set large-arc flag
  const centralArcReflex = arcPath(O, toO, fromO, 34, 1, 1);

  /* ---------- inscribed arc at A (always interior) ---------- */
  const aToP = norm(Math.atan2(P.y - A.y, P.x - A.x));
  const aToQ = norm(Math.atan2(Q.y - A.y, Q.x - A.x));

  const dPQ_A = ccwDist(aToP, aToQ);
  const dQP_A = ccwDist(aToQ, aToP);

  // choose smaller sweep corresponding to interior angle
  const fromA = dPQ_A <= dQP_A ? aToP : aToQ;
  const toA   = dPQ_A <= dQP_A ? aToQ : aToP;

  const inscribedArc = arcPath(A, fromA, toA, 26, 0, 1);

  /* ---------- UI ---------- */
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        style={{ touchAction: "none", userSelect: "none", background: "#fff" }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {/* Circle */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#1f2937" strokeWidth="2" />

        {/* Radii */}
        <line x1={cx} y1={cy} x2={P.x} y2={P.y} stroke="#94a3b8" strokeDasharray="4 4" />
        <line x1={cx} y1={cy} x2={Q.x} y2={Q.y} stroke="#94a3b8" strokeDasharray="4 4" />
        <line x1={cx} y1={cy} x2={A.x} y2={A.y} stroke="#e2e8f0" strokeDasharray="3 6" />

        {/* Chords */}
        <line x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke="#0ea5e9" strokeWidth="3" />
        <line x1={A.x} y1={A.y} x2={P.x} y2={P.y} stroke="#2563eb" strokeWidth="2.5" />
        <line x1={A.x} y1={A.y} x2={Q.x} y2={Q.y} stroke="#2563eb" strokeWidth="2.5" />

        {/* Angle arcs */}
        <path
          d={aOnMinor ? centralArcReflex : centralArcMinor}
          stroke="#10b981"
          strokeWidth="3"
          fill="none"
        />
        <path d={inscribedArc} stroke="#f59e0b" strokeWidth="3" fill="none" />

        {/* Points */}
        {[["P", P], ["Q", Q], ["A", A]].map(([label, pt]) => (
          <g key={label}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={8}
              fill={label === "A" ? "#f59e0b" : "#2563eb"}
              stroke="#111827"
              onPointerDown={onPointerDown(label)}
              style={{ cursor: "grab" }}
            />
            <text x={pt.x + 10} y={pt.y - 10} fontSize="14" fill="#111827">{label}</text>
          </g>
        ))}

        {/* Center O */}
        <circle cx={cx} cy={cy} r={5} fill="#10b981" />
        <text x={cx + 10} y={cy - 10} fontSize="14" fill="#111827">O</text>

        {/* Readouts */}
        <g transform={`translate(${16},${24})`}>
          <text fontSize="14" fill="#111827">
            ∠PAQ = {anglePAQ.toFixed(1)}°
          </text>
          <text y={20} fontSize="14" fill="#111827">
            ∠POQ (minor) = {anglePOQ_minor.toFixed(1)}°  |  reflex = {anglePOQ_reflex.toFixed(1)}°
          </text>
          <text y={44} fontSize="14" fill={aOnMinor ? "#b91c1c" : "#065f46"}>
            {aOnMinor
              ? "A lies on the minor arc PQ → use REFLEX central angle"
              : "A lies on the remaining arc → use MINOR central angle"}
          </text>
          <text y={70} fontSize="16" fontWeight="600" fill="#111827">
            {statement}
          </text>
        </g>
      </svg>

      <small style={{ color: "#374151" }}>
        Tip: drag P, Q, and A along the circle. Watch how the identity switches when A crosses the minor arc PQ.
      </small>
    </div>
  );
}
