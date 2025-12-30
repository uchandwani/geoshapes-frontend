// src/triangles/ProportionalityPOC.jsx
import React, { useMemo, useState } from "react";
import useSvgDrag from "../utils/useSvgDrag";
import { useI18n } from "../i18n/I18nProvider";

/** Line DE ∥ BC intersects AB at D and AC at E.
 *  D = A + t(B-A),  E = A + t(C-A). Drag A,B,C; drag the slider handle on AB to change t.
 *  Shows AD/DB and AE/EC; they remain equal.
 *
 * Props: { width = 800, height = 500, svgRef } // svgRef is the OUTER <svg> ref
 */
export default function ProportionalityPOC({ width = 800, height = 500, svgRef }) {
  const { t } = useI18n();
  const W = width, H = height;

  const [A, setA] = useState({ x: W * 0.25, y: H * 0.25 });
  const [B, setB] = useState({ x: W * 0.80, y: H * 0.70 });
  const [C, setC] = useState({ x: W * 0.18, y: H * 0.72 });
  const [tparam, setT] = useState(0.45); // 0..1 along AB/AC

  const clamp = (p) => ({
    x: Math.max(10, Math.min(W - 10, p.x)),
    y: Math.max(10, Math.min(H - 10, p.y)),
  });

  const lerp = (P, Q, s) => ({ x: P.x + s * (Q.x - P.x), y: P.y + s * (Q.y - P.y) });
  const len  = (P, Q) => Math.hypot(P.x - Q.x, P.y - Q.y);

  const D = useMemo(() => lerp(A, B, tparam), [A, B, tparam]);
  const E = useMemo(() => lerp(A, C, tparam), [A, C, tparam]);

  // ratios
  const AD = useMemo(() => len(A, D), [A, D]);
  const DB = useMemo(() => len(D, B), [D, B]);
  const AE = useMemo(() => len(A, E), [A, E]);
  const EC = useMemo(() => len(E, C), [E, C]);
  const ratio1 = useMemo(() => (DB ? AD / DB : 0), [AD, DB]);
  const ratio2 = useMemo(() => (EC ? AE / EC : 0), [AE, EC]);

  // Project a point onto segment AB to get t in [0,1]
  const projectToAB = (p) => {
    const ax = A.x, ay = A.y, bx = B.x, by = B.y;
    const abx = bx - ax, aby = by - ay;
    const apx = p.x - ax, apy = p.y - ay;
    const ab2 = abx * abx + aby * aby || 1;
    let s = (apx * abx + apy * aby) / ab2;
    return Math.max(0, Math.min(1, s));
  };

  // Robust drag: pointer capture + document listeners
  const { bindHandle } = useSvgDrag({
    svgRef,
    onDrag: ({ x, y, handle }) => {
      const p = clamp({ x, y });
      if (handle === "A") setA(p);
      if (handle === "B") setB(p);
      if (handle === "C") setC(p);
      if (handle === "T") setT(projectToAB(p)); // slider along AB
    },
  });

  const r = 11;      // visible radius
  const hitR = 26;   // big invisible hit halo

  return (
    <g style={{ touchAction: "none" }} aria-label={t("triangles.a11y.proportionality", "Triangle proportionality (Thales)")}>
      <defs>
        <pattern id="prop-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#prop-grid)" />

      {/* triangle */}
      <polygon
        points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
        fill="rgba(59,130,246,0.08)"
        stroke="#0ea5e9"
        strokeWidth="2.5"
      />

      {/* DE parallel to BC (because t equal along AB and AC) */}
      <line x1={D.x} y1={D.y} x2={E.x} y2={E.y} stroke="#ef4444" strokeWidth="2.5" />
      <text x={(D.x + E.x) / 2 + 10} y={(D.y + E.y) / 2 - 10} className="geom-label" fill="#ef4444">
        {t("triangles.labels.parallel", "DE ∥ BC")}
      </text>

      {/* ratios (localized title optional) */}
      <text x={W / 2} y={28} textAnchor="middle" className="geom-label">
        {t("triangles.labels.ratios", "AD/DB")} ≈ {ratio1.toFixed(3)}  •  {t("triangles.labels.ratios2", "AE/EC")} ≈ {ratio2.toFixed(3)}
      </text>

      {/* draggable triangle vertices */}
      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
          {/* drag handlers bound to invisible halo for finger-friendly targeting */}
          <circle cx={P.x} cy={P.y} r={hitR} fill="transparent" {...bindHandle(id)} />
          <circle
            cx={P.x}
            cy={P.y}
            r={r}
            className="geom-handle"
            fill="#2563EB"
            stroke="#0F172A"
            strokeWidth="1.8"
          />
          <text x={P.x + 12} y={P.y + 18} className="geom-label">{id}</text>
        </g>
      ))}

      {/* slider handle on AB to control t (handle id "T") */}
      <g>
        <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#94a3b8" strokeDasharray="6 6" />
        <circle cx={D.x} cy={D.y} r={hitR} fill="transparent" {...bindHandle("T")} />
        <circle cx={D.x} cy={D.y} r={9} fill="#f59e0b" stroke="#0F172A" strokeWidth="1.5" />
        <text x={D.x + 10} y={D.y - 10} className="geom-label">
          {t("triangles.labels.tParam", "t")} = {tparam.toFixed(2)}
        </text>
      </g>
    </g>
  );
}
