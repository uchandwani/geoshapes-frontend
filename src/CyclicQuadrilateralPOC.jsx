import React, { useMemo, useRef, useState, useCallback, useEffect } from "react";

/**
 * Props:
 * - width, height (svg viewbox size)
 * - svgRef (optional) -> ref to the parent <svg>
 * - centerX, centerY, radius
 * - onTelemetry(t) -> { angleA,B,C,D, exteriorA, A,B,C,D }
 */
export default function CyclicQuadrilateralPOC({
  width = 1000,
  height = 1200,
  svgRef: extSvgRef,
  centerX,
  centerY,
  radius,
  onTelemetry,
}) {
  const viewW = width;
  const viewH = height;

  const cx = centerX ?? viewW / 2;
  const cy = centerY ?? viewH / 2;
  const R = radius ?? Math.min(viewW, viewH) * 0.4;

  // ✅ always create internal ref (no conditional hooks)
  const internalSvgRef = useRef(null);
  const svgRef = extSvgRef ?? internalSvgRef;

  // angles on the circle
  const [angA, setAngA] = useState(200);
  const [angB, setAngB] = useState(340);
  const [angC, setAngC] = useState(120);
  const [angD, setAngD] = useState(260);

  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;

  const ptOnCircle = useCallback(
    (deg) => ({
      x: cx + R * Math.cos(toRad(deg)),
      y: cy + R * Math.sin(toRad(deg)),
    }),
    [cx, cy, R]
  );

  const A = useMemo(() => ptOnCircle(angA), [angA, ptOnCircle]);
  const B = useMemo(() => ptOnCircle(angB), [angB, ptOnCircle]);
  const C = useMemo(() => ptOnCircle(angC), [angC, ptOnCircle]);
  const D = useMemo(() => ptOnCircle(angD), [angD, ptOnCircle]);

  const angleBetween = (X, A_, B_) => {
    const v1x = A_.x - X.x,
      v1y = A_.y - X.y;
    const v2x = B_.x - X.x,
      v2y = B_.y - X.y;
    const d = v1x * v2x + v1y * v2y;
    const n1 = Math.hypot(v1x, v1y),
      n2 = Math.hypot(v2x, v2y);
    if (!n1 || !n2) return 0;
    const c = Math.min(1, Math.max(-1, d / (n1 * n2)));
    return Math.abs(toDeg(Math.acos(c)));
  };

  const angleA = useMemo(() => angleBetween(A, D, B), [A, B, D]);
  const angleB = useMemo(() => angleBetween(B, A, C), [A, B, C]);
  const angleC = useMemo(() => angleBetween(C, B, D), [B, C, D]);
  const angleD = useMemo(() => angleBetween(D, C, A), [C, D, A]);

  // exterior at A (extension of AB at A vs AC)
  const angleDir = (P, Q) => Math.atan2(Q.y - P.y, Q.x - P.x);
  const exteriorA = useMemo(() => {
    const theta1 = angleDir(A, B) + Math.PI;
    const theta2 = angleDir(A, C);
    let diff = Math.abs(toDeg(theta2 - theta1));
    diff = (diff + 360) % 360;
    if (diff > 180) diff = 360 - diff;
    return diff;
  }, [A, B, C]);

  useEffect(() => {
    onTelemetry?.({ angleA, angleB, angleC, angleD, exteriorA, A, B, C, D });
  }, [angleA, angleB, angleC, angleD, exteriorA, A, B, C, D, onTelemetry]);

  // ------------ dragging (pointer capture; no window listeners) ------------
  const dragRef = useRef({
    active: false,
    which: null, // "A" | "B" | "C" | "D"
    pointerId: null,
    svgEl: null,
  });

  const clientToSvg = useCallback(
    (evt) => {
      const svg =
        dragRef.current.svgEl ||
        svgRef.current ||
        evt.currentTarget?.ownerSVGElement ||
        null;

      if (!svg) return null;

      const ctm = svg.getScreenCTM?.();
      if (!ctm) return null;

      // Prefer DOMPoint (modern)
      if (typeof DOMPoint !== "undefined") {
        const p = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(ctm.inverse());
        return { x: p.x, y: p.y };
      }

      // Fallback
      if (!svg.createSVGPoint) return null;
      const pt = svg.createSVGPoint();
      pt.x = evt.clientX;
      pt.y = evt.clientY;
      const out = pt.matrixTransform(ctm.inverse());
      return { x: out.x, y: out.y };
    },
    [svgRef]
  );

  const angleFromCenter = useCallback(
    (p) => {
      let deg = toDeg(Math.atan2(p.y - cy, p.x - cx));
      if (deg < 0) deg += 360;
      return deg;
    },
    [cx, cy]
  );

  const beginDrag = useCallback(
    (which) => (evt) => {
      evt.preventDefault();
      evt.stopPropagation();

      const svgEl = svgRef.current || evt.currentTarget.ownerSVGElement || null;

      dragRef.current.active = true;
      dragRef.current.which = which;
      dragRef.current.pointerId = evt.pointerId;
      dragRef.current.svgEl = svgEl;

      evt.currentTarget.setPointerCapture?.(evt.pointerId);
    },
    [svgRef]
  );

  const onPointerMove = useCallback(
    (evt) => {
      const st = dragRef.current;
      if (!st.active) return;
      if (st.pointerId != null && evt.pointerId !== st.pointerId) return;

      const p = clientToSvg(evt);
      if (!p) return;

      const ang = angleFromCenter(p);

      switch (st.which) {
        case "A":
          setAngA(ang);
          break;
        case "B":
          setAngB(ang);
          break;
        case "C":
          setAngC(ang);
          break;
        case "D":
          setAngD(ang);
          break;
        default:
          break;
      }
    },
    [clientToSvg, angleFromCenter]
  );

  const endDrag = useCallback((evt) => {
    const st = dragRef.current;
    if (!st.active) return;
    if (st.pointerId != null && evt.pointerId !== st.pointerId) return;

    st.active = false;
    st.which = null;
    st.pointerId = null;
    st.svgEl = null;
  }, []);

  const seg = (P, Q) => `M ${P.x} ${P.y} L ${Q.x} ${Q.y}`;

  return (
    <g
      style={{ touchAction: "none" }}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />

      <path d={seg(A, B)} stroke="#2563eb" strokeWidth="3" fill="none" pointerEvents="none" />
      <path d={seg(B, C)} stroke="#2563eb" strokeWidth="3" fill="none" pointerEvents="none" />
      <path d={seg(C, D)} stroke="#2563eb" strokeWidth="3" fill="none" pointerEvents="none" />
      <path d={seg(D, A)} stroke="#2563eb" strokeWidth="3" fill="none" pointerEvents="none" />

      <path d={seg(A, C)} stroke="#16a34a" strokeWidth="3" fill="none" pointerEvents="none" />

      <GeomLabel P={A} dx={12} dy={-12} text={`∠A ${Math.round(angleA)}°`} />
      <GeomLabel P={B} dx={12} dy={-12} text={`∠B ${Math.round(angleB)}°`} />
      <GeomLabel P={C} dx={12} dy={-12} text={`∠C ${Math.round(angleC)}°`} />
      <GeomLabel P={D} dx={12} dy={-12} text={`∠D ${Math.round(angleD)}°`} />
      <GeomLabel P={{ x: A.x - 34, y: A.y - 4 }} text={`ext@A ≈ ${Math.round(exteriorA)}°`} />

      <Handle P={A} color="#1d4ed8" onPointerDown={beginDrag("A")} />
      <Handle P={B} color="#16a34a" onPointerDown={beginDrag("B")} />
      <Handle P={C} color="#0ea5e9" onPointerDown={beginDrag("C")} />
      <Handle P={D} color="#f59e0b" onPointerDown={beginDrag("D")} />

      <circle cx={cx} cy={cy} r="3.5" fill="#0f172a" pointerEvents="none" />
    </g>
  );
}

function Handle({ P, color, onPointerDown }) {
  return (
    <g>
      <circle
        cx={P.x}
        cy={P.y}
        r={18}
        fill={color}
        opacity="0.15"
        onPointerDown={onPointerDown}
        pointerEvents="all"
        style={{ cursor: "grab" }}
      />
      <circle
        cx={P.x}
        cy={P.y}
        r={7}
        fill={color}
        onPointerDown={onPointerDown}
        pointerEvents="all"
        style={{ cursor: "grab" }}
      />
    </g>
  );
}

function GeomLabel({ P, dx = 10, dy = -10, text }) {
  return (
    <text x={P.x + dx} y={P.y + dy} className="geom-label" pointerEvents="none">
      {text}
    </text>
  );
}
