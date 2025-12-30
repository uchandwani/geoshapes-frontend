// src/ExteriorAngleAnimator.jsx
import React, { useMemo, useRef, useState, useCallback, useEffect } from "react";

/**
 * Full-screen-ish proof animation for:
 * - Base: ∠BOC vs ∠BAC
 * - Step1: AD bisects both ∠BAC and ∠BOC
 * - Step2: Exterior ∠BOD = ∠BAO + ∠ABO
 * - Step3: OA = OB ⇒ ∠BAO = ∠ABO
 * - Step4: ∠BOD = 2·∠BAO = 2·∠ABO
 *
 * Notes:
 * - A & B draggable; C is locked 120° ahead of B (so ∠BOC ≈ 120°).
 * - Uses opacity / stroke-dasharray to "animate in" elements.
 */
export default function ExteriorAngleAnimator({
  width = 1000,
  height = 1200,
  centerX,
  centerY,
  radius,
}) {
  const viewW = width;
  const viewH = height;

  // Padding for full-screen canvas look
  const PAD =
    typeof window !== "undefined" && window.innerWidth <= 860
      ? { top: 40, right: 24, bottom: 110, left: 24 }
      : { top: 36, right: 36, bottom: 90, left: 36 };

  const usableW = viewW - PAD.left - PAD.right;
  const usableH = viewH - PAD.top - PAD.bottom;
  const R = radius ?? Math.min(usableW, usableH) / 2;
  const cx = centerX ?? viewW / 2;
  const cy = centerY ?? PAD.top + R;

  const svgRef = useRef(null);

  /* ---------- math helpers ---------- */
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const normDeg = (d) => (d % 360 + 360) % 360;

  const ptOnCircleDeg = useCallback(
    (deg) => {
      const r = toRad(deg);
      return { x: cx + R * Math.cos(r), y: cy + R * Math.sin(r) };
    },
    [cx, cy, R]
  );

  const angleAt = (P, X, Y) => {
    const v1x = X.x - P.x,
      v1y = X.y - P.y;
    const v2x = Y.x - P.x,
      v2y = Y.y - P.y;
    const dot = v1x * v2x + v1y * v2y;
    const n1 = Math.hypot(v1x, v1y),
      n2 = Math.hypot(v2x, v2y);
    if (!n1 || !n2) return 0;
    const c = Math.min(1, Math.max(-1, dot / (n1 * n2)));
    return Math.abs(toDeg(Math.acos(c)));
  };

  const angleDir = (P, Q) => Math.atan2(Q.y - P.y, Q.x - P.x); // radians

  const arcPath = (px, py, r, a1deg, a2deg) => {
    let a1 = normDeg(a1deg);
    let a2 = normDeg(a2deg);
    let diff = normDeg(a2 - a1);
    if (diff > 180) {
      const t = a1;
      a1 = a2;
      a2 = t;
      diff = 360 - diff;
    }
    const sx = px + r * Math.cos(toRad(a1));
    const sy = py + r * Math.sin(toRad(a1));
    const ex = px + r * Math.cos(toRad(a2));
    const ey = py + r * Math.sin(toRad(a2));
    return { d: `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`, mid: normDeg(a1 + diff / 2) };
  };

  const arcMidPoint = (px, py, r, midDeg, offset = 12) => {
    const rad = toRad(midDeg);
    return { x: px + (r + offset) * Math.cos(rad), y: py + (r + offset) * Math.sin(rad) };
  };

  const line = (P, Q) => `M ${P.x} ${P.y} L ${Q.x} ${Q.y}`;

  /* ---------- base geometry (A, B draggable; C = B+120°) ---------- */
  const [angA, setAngA] = useState(210);
  const [angB, setAngB] = useState(330);
  const angC = useMemo(() => normDeg(angB + 120), [angB]);

  const A = useMemo(() => ptOnCircleDeg(angA), [angA, ptOnCircleDeg]);
  const B = useMemo(() => ptOnCircleDeg(angB), [angB, ptOnCircleDeg]);
  const C = useMemo(() => ptOnCircleDeg(angC), [angC, ptOnCircleDeg]);

  const centralBOC = useMemo(() => {
    let d = Math.abs(angB - angC) % 360;
    if (d > 180) d = 360 - d;
    return d;
  }, [angB, angC]);

  const inscBAC = useMemo(() => angleAt(A, B, C), [A, B, C]);

  // wedges for base
  const arcBOC = useMemo(() => arcPath(cx, cy, 56, angB, angC), [cx, cy, angB, angC]);
  const arcBOCmid = useMemo(() => arcMidPoint(cx, cy, 56, arcBOC.mid, 12), [arcBOC, cx, cy]);

  const ABdir = useMemo(() => normDeg(toDeg(angleDir(A, B))), [A, B]);
  const ACdir = useMemo(() => normDeg(toDeg(angleDir(A, C))), [A, C]);

  const arcBAC = useMemo(() => arcPath(A.x, A.y, 42, ABdir, ACdir), [A, ABdir, ACdir]);
  const arcBACmid = useMemo(() => arcMidPoint(A.x, A.y, 42, arcBAC.mid, 10), [A, arcBAC]);

  // AO & extension to D
  const D = useMemo(() => {
    const vx = cx - A.x,
      vy = cy - A.y;
    const vlen = Math.hypot(vx, vy) || 1;
    const ux = vx / vlen,
      uy = vy / vlen;
    const ax = A.x - cx,
      ay = A.y - cy;
    const b = 2 * (ax * ux + ay * uy);
    const c = ax * ax + ay * ay - R * R;
    const disc = Math.max(0, b * b - 4 * c);
    const t1 = (-b + Math.sqrt(disc)) / 2;
    const t2 = (-b - Math.sqrt(disc)) / 2;
    const t = Math.abs(t1) > Math.abs(t2) ? t1 : t2;
    return { x: A.x + t * ux, y: A.y + t * uy };
  }, [A, cx, cy, R]);

  // halves at A and O (for Step1)
  const midAdeg = useMemo(() => normDeg((ABdir + ACdir) / 2), [ABdir, ACdir]);
  const midOdeg = useMemo(() => normDeg((angB + angC) / 2), [angB, angC]);

  // Step2: exterior angle & triangle
  const angleBAO = useMemo(() => angleAt(A, B, { x: cx, y: cy }), [A, B, cx, cy]);
  const angleABO = useMemo(() => angleAt(B, A, { x: cx, y: cy }), [A, B, cx, cy]);
  const angleBOD = useMemo(() => angleAt({ x: cx, y: cy }, B, D), [B, D, cx, cy]);

  /* ---------- dragging ---------- */
  const dragRef = useRef(null);

  const clientToSvg = useCallback((evt) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }, []);

  const angleFromCenter = useCallback(
    (p) => {
      let deg = toDeg(Math.atan2(p.y - cy, p.x - cx));
      if (deg < 0) deg += 360;
      return deg;
    },
    [cy, cx]
  );

  const beginDrag = (which) => (evt) => {
    evt.preventDefault();
    evt.stopPropagation();
    dragRef.current = which;
    evt.currentTarget.setPointerCapture?.(evt.pointerId);
  };

  const onMove = useCallback(
    (evt) => {
      if (!dragRef.current) return;
      const p = clientToSvg(evt);
      const ang = angleFromCenter(p);
      if (dragRef.current === "A") setAngA(ang);
      else if (dragRef.current === "B") setAngB(ang);
    },
    [clientToSvg, angleFromCenter]
  );

  const endDrag = useCallback((evt) => {
    if (dragRef.current) {
      try {
        evt.currentTarget.releasePointerCapture?.(evt.pointerId);
      } catch {}
      dragRef.current = null;
    }
  }, []);

  /* ---------- step machine ---------- */
  const [step, setStep] = useState(0); // 0..4
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      setStep((s) => (s < 4 ? s + 1 : 4));
      if (step >= 4) setPlaying(false);
    }, 1200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, step]);

  /* ---------- small atoms ---------- */
  const Handle = ({ P, color, onPointerDown }) => (
    <g>
      <circle cx={P.x} cy={P.y} r={18} fill={color} opacity="0.15" onPointerDown={onPointerDown} style={{ cursor: "grab" }} />
      <circle cx={P.x} cy={P.y} r={7} fill={color} onPointerDown={onPointerDown} style={{ cursor: "grab" }} />
    </g>
  );

  const Tick = ({ x, y }) => <circle cx={x} cy={y} r="3" fill="#64748b" />;

  /* ---------- drawing ---------- */
  return (
    <div className="stage-panel" style={{ borderRadius: 12, overflow: "hidden" }}>
      {/* Controls */}
      <div className="toolbar" style={{ justifyContent: "flex-start", gap: 8 }}>
        <button className="pill-outline-mini" onClick={() => setStep((s) => Math.max(0, s - 1))}>◀ Prev</button>
        <button className="pill-outline-mini" onClick={() => setStep((s) => Math.min(4, s + 1))}>Next ▶</button>
        <button className="pill-outline-mini" onClick={() => { setStep(0); setPlaying(false); }}>Reset</button>
        <button className="pill-outline-mini" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</button>
        <span className="geom-label" style={{ marginLeft: 8 }}>Step {step} / 4</span>
      </div>

      <div className="stage-viewport">
        <svg
          ref={svgRef}
          className="geom-stage"
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={onMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ touchAction: "none" }}
          role="img"
          aria-label="Exterior angle double-angle animation"
        >
          {/* subtle grid */}
          <defs>
            <pattern id="grid-minor-ea" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
            </pattern>
            <pattern id="grid-major-ea" width="100" height="100" patternUnits="userSpaceOnUse">
              <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor-ea)" />
          <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major-ea)" />

          {/* circle */}
          <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />

          {/* base chord & rays from A */}
          <path d={line(B, C)} stroke="#2563eb" strokeWidth="3" fill="none" />
          <path d={line(A, B)} stroke="#16a34a" strokeWidth="2" fill="none" />
          <path d={line(A, C)} stroke="#16a34a" strokeWidth="2" fill="none" />

          {/* AO + extension (from Step >=1) */}
          <path d={line(A, { x: cx, y: cy })} stroke="#f59e0b" strokeWidth="2.5" fill="none" opacity={step >= 1 ? 1 : 0} />
          <path d={line({ x: cx, y: cy }, D)} stroke="#f59e0b" strokeWidth="2.5" fill="none" strokeDasharray="6 6" opacity={step >= 1 ? 1 : 0} />

          {/* radii OB, OC (always visible) */}
          <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#64748b" strokeWidth="2.5" fill="none" />
          <path d={`M ${cx} ${cy} L ${C.x} ${C.y}`} stroke="#64748b" strokeWidth="2.5" fill="none" />

          {/* central wedge ∠BOC */}
          <path d={arcBOC.d} stroke="#0ea5e9" strokeWidth="3" fill="none" />
          <text x={arcBOCmid.x} y={arcBOCmid.y} textAnchor="middle" className="geom-label headline">
            ∠BOC ≈ {Math.round(centralBOC)}°
          </text>

          {/* inscribed wedge ∠BAC */}
          <path d={arcBAC.d} stroke="#10b981" strokeWidth="3" fill="none" />
          <text x={arcBACmid.x} y={arcBACmid.y} textAnchor="middle" className="geom-label">
            ∠BAC ≈ {Math.round(inscBAC)}°
          </text>

          {/* Step 1: show bisected wedges */}
          {step >= 1 && (
            <>
              {/* at A */}
              {(() => {
                const a1 = ABdir, a2 = midAdeg, a3 = ACdir;
                const left = arcPath(A.x, A.y, 34, a1, a2);
                const right = arcPath(A.x, A.y, 34, a2, a3);
                return (
                  <>
                    <path d={left.d} stroke="#f59e0b" strokeWidth="3" fill="none" />
                    <path d={right.d} stroke="#f59e0b" strokeWidth="3" fill="none" />
                  </>
                );
              })()}
              {/* at O */}
              {(() => {
                const left = arcPath(cx, cy, 46, angB, midOdeg);
                const right = arcPath(cx, cy, 46, midOdeg, angC);
                return (
                  <>
                    <path d={left.d} stroke="#0ea5e9" strokeWidth="3" fill="none" />
                    <path d={right.d} stroke="#0ea5e9" strokeWidth="3" fill="none" />
                  </>
                );
              })()}
            </>
          )}

          {/* Step 2: triangle AOB & exterior relation */}
          {step >= 2 && (
            <>
              <path d={line(A, B)} stroke="#334155" strokeWidth="2" opacity="0.35" />
              <path d={line({ x: cx, y: cy }, A)} stroke="#334155" strokeWidth="2" opacity="0.35" />
              <path d={line({ x: cx, y: cy }, B)} stroke="#334155" strokeWidth="2" opacity="0.35" />

              {/* wedges ∠BAO and ∠ABO */}
              {(() => {
                const aBA = normDeg(toDeg(angleDir(A, B)));
                const aAO = normDeg(toDeg(angleDir(A, { x: cx, y: cy })));
                const aAB = normDeg(toDeg(angleDir(B, A)));
                const aBO = normDeg(toDeg(angleDir(B, { x: cx, y: cy })));

                const wA = arcPath(A.x, A.y, 28, aBA, aAO);
                const wB = arcPath(B.x, B.y, 28, aAB, aBO);
                const mA = arcMidPoint(A.x, A.y, 28, wA.mid, 10);
                const mB = arcMidPoint(B.x, B.y, 28, wB.mid, 10);

                return (
                  <>
                    <path d={wA.d} stroke="#ef4444" strokeWidth="3" fill="none" />
                    <path d={wB.d} stroke="#ef4444" strokeWidth="3" fill="none" />
                    <text x={mA.x} y={mA.y} className="geom-label" textAnchor="middle">∠BAO</text>
                    <text x={mB.x} y={mB.y} className="geom-label" textAnchor="middle">∠ABO</text>
                  </>
                );
              })()}

              {/* exterior angle wedge at O between OB and OD */}
              {(() => {
                const aOB = normDeg(toDeg(angleDir({ x: cx, y: cy }, B)));
                const aOD = normDeg(toDeg(angleDir({ x: cx, y: cy }, D)));
                const wExt = arcPath(cx, cy, 62, aOB, aOD);
                const mExt = arcMidPoint(cx, cy, 62, wExt.mid, 12);
                return (
                  <>
                    <path d={wExt.d} stroke="#7c3aed" strokeWidth="3" fill="none" />
                    <text x={mExt.x} y={mExt.y} className="geom-label" textAnchor="middle">∠BOD</text>
                  </>
                );
              })()}

              <text x={cx} y={cy + R + 40} textAnchor="middle" className="geom-label">
                Exterior angle: ∠BOD = ∠BAO + ∠ABO
              </text>
            </>
          )}

          {/* Step 3: OA = OB (isosceles) ⇒ angles at A & B equal */}
          {step >= 3 && (
            <>
              <Tick x={(cx + A.x) / 2} y={(cy + A.y) / 2} />
              <Tick x={(cx + B.x) / 2} y={(cy + B.y) / 2} />
              <text x={cx - 46} y={cy - 10} fontSize="12" fill="#334155">OA = OB</text>
              <text x={cx} y={cy + R + 58} textAnchor="middle" className="geom-label">
                ⇒ ∠BAO = ∠ABO
              </text>
            </>
          )}

          {/* Step 4: Double-angle conclusion */}
          {step >= 4 && (
            <text x={cx} y={cy + R + 78} textAnchor="middle" className="geom-label headline">
              ∠BOD = 2·∠BAO = 2·∠ABO
            </text>
          )}

          {/* center + labels */}
          <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
          <text x={cx + 10} y={cy + 4} className="geom-label">O</text>
          <text x={A.x + 12} y={A.y - 12} className="geom-label">A</text>
          <text x={B.x + 12} y={B.y - 12} className="geom-label">B</text>
          <text x={C.x + 12} y={C.y - 12} className="geom-label">C</text>
          <text x={D.x + 12} y={D.y - 12} className="geom-label">D</text>

          {/* draggable handles for A,B */}
          <Handle P={A} color="#1d4ed8" onPointerDown={beginDrag("A")} />
          <Handle P={B} color="#16a34a" onPointerDown={beginDrag("B")} />

          {/* fixed dots C,D */}
          <circle cx={C.x} cy={C.y} r="5.5" fill="#2563eb" opacity="0.9" pointerEvents="none" />
          <circle cx={D.x} cy={D.y} r="5.5" fill="#f59e0b" opacity="0.9" pointerEvents="none" />
        </svg>
      </div>
    </div>
  );
}
