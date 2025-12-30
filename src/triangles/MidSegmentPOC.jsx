// src/triangles/MidSegmentPOC.jsx
import React, { useMemo, useState } from "react";
import useSvgDrag from "../utils/useSvgDrag";
import { useI18n } from "../i18n/I18nProvider";

/** Mid-segment DE between midpoints of AB and AC:
 *  DE ∥ BC  and  |DE| = ½|BC|
 *  Drag A,B,C. D,E are auto midpoints.
 *
 * Props: { width = 800, height = 500, svgRef } // svgRef is the OUTER <svg> ref
 */
export default function MidSegmentPOC({ width = 800, height = 500, svgRef }) {
  const { t } = useI18n();
  const W = width, H = height;

  // Draggable triangle vertices
  const [A, setA] = useState({ x: W * 0.30, y: H * 0.28 });
  const [B, setB] = useState({ x: W * 0.75, y: H * 0.70 });
  const [C, setC] = useState({ x: W * 0.18, y: H * 0.70 });

  const clamp = (p) => ({
    x: Math.max(10, Math.min(W - 10, p.x)),
    y: Math.max(10, Math.min(H - 10, p.y)),
  });

  const mid = (P, Q) => ({ x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 });
  const len = (P, Q) => Math.hypot(P.x - Q.x, P.y - Q.y);

  const D = useMemo(() => mid(A, B), [A, B]);
  const E = useMemo(() => mid(A, C), [A, C]);
  const BC = useMemo(() => len(B, C), [B, C]);
  const DE = useMemo(() => len(D, E), [D, E]);

  // Robust drag binding (mouse/touch/pen with pointer-capture + document listeners)
  const { bindHandle } = useSvgDrag({
    svgRef,
    onDrag: ({ x, y, handle }) => {
      const p = clamp({ x, y });
      if (handle === "A") setA(p);
      if (handle === "B") setB(p);
      if (handle === "C") setC(p);
    },
  });

  const r = 11;      // visible point radius
  const hitR = 26;   // large invisible hit halo for finger-friendly drags

  return (
    <g style={{ touchAction: "none" }} aria-label={t("triangles.a11y.mid", "Mid-segment theorem")}>
      <defs>
        <pattern id="mid-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#mid-grid)" />

      {/* triangle */}
      <polygon
        points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
        fill="rgba(59,130,246,0.08)"
        stroke="#0ea5e9"
        strokeWidth="2.5"
      />

      {/* midpoints + segment */}
      <line x1={D.x} y1={D.y} x2={E.x} y2={E.y} stroke="#ef4444" strokeWidth="2.5" />
      <text
        x={(D.x + E.x) / 2 + 10}
        y={(D.y + E.y) / 2 - 10}
        className="geom-label"
        fill="#ef4444"
      >
        DE ≈ {DE.toFixed(1)}  (½·BC ≈ {(BC / 2).toFixed(1)})
      </text>

      {/* headline (localized) */}
      <text x={W / 2} y={28} textAnchor="middle" className="geom-label">
        {t("triangles.labels.midSummary", "DE ∥ BC  and  DE ≈ ½·BC")}
      </text>

      {/* draggable triangle vertices (bind to the big invisible halo) */}
      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
          {/* Hit halo receives the drag handlers */}
          <circle cx={P.x} cy={P.y} r={hitR} fill="transparent" {...bindHandle(id)} />
          {/* Visible handle */}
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

      {/* midpoint dots */}
      {[{ P: D, id: "D" }, { P: E, id: "E" }].map(({ P, id }) => (
        <g key={id}>
          <circle cx={P.x} cy={P.y} r={6} fill="#10b981" />
          <text x={P.x + 8} y={P.y - 8} className="geom-label">{id}</text>
        </g>
      ))}
    </g>
  );
}
