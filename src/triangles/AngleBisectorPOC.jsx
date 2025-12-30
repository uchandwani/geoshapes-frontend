// src/triangles/AngleBisectorPOC.jsx
import React, { useMemo, useState, useEffect } from "react";
import useSvgDrag from "../utils/useSvgDrag";
import { useI18n } from "../i18n/I18nProvider";

/** Internal angle bisector from A meets BC at D.
 *  Then BD/DC = AB/AC.
 *
 * Props: { width = 800, height = 500, svgRef } // svgRef is the OUTER <svg> ref
 */
export default function AngleBisectorPOC({ width = 800, height = 500, svgRef }) {
  const { t } = useI18n();
  const W = width,
    H = height;

  // Drag UI footprint
  const r = 11; // visible handle radius
  const hitR = 26; // big invisible halo for finger-friendly drags

  // Labels footprint (your current offsets)
  const labelDx = 12;
  const labelDy = 18;

  // ✅ Safe padding so handles + labels never clip
  // Tune these if you want more breathing room.
  const PAD = useMemo(() => {
    const base = hitR + 6; // must at least cover hit halo + a little
    return {
      left: base + labelDx,     // label goes to the right
      right: base + 6,
      top: base + 24,           // keep away from top ratio text
      bottom: base + labelDy + 8, // label goes downward
    };
  }, [hitR, labelDx, labelDy]);

  const clamp = (p) => ({
    x: Math.max(PAD.left, Math.min(W - PAD.right, p.x)),
    y: Math.max(PAD.top, Math.min(H - PAD.bottom, p.y)),
  });

  // Draggable vertices (start them already inside the safe box)
  const [A, setA] = useState(() => clamp({ x: W * 0.28, y: H * 0.30 }));
  const [B, setB] = useState(() => clamp({ x: W * 0.78, y: H * 0.70 }));
  const [C, setC] = useState(() => clamp({ x: W * 0.18, y: H * 0.72 }));

  // Re-clamp if width/height changes (or PAD changes)
  useEffect(() => {
    setA((p) => clamp(p));
    setB((p) => clamp(p));
    setC((p) => clamp(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, PAD.left, PAD.right, PAD.top, PAD.bottom]);

  const len = (P, Q) => Math.hypot(P.x - Q.x, P.y - Q.y);

  // D divides BC in ratio AB:AC (Angle Bisector Theorem)
  const D = useMemo(() => {
    const AB = len(A, B) || 1;
    const AC = len(A, C) || 1;
    const s = AB / (AB + AC); // interpolation weight from B -> C
    return { x: B.x + s * (C.x - B.x), y: B.y + s * (C.y - B.y) };
  }, [A, B, C]);

  const BD = useMemo(() => len(B, D), [B, D]);
  const DC = useMemo(() => len(D, C), [D, C]);
  const AB = useMemo(() => len(A, B), [A, B]);
  const AC = useMemo(() => len(A, C), [A, C]);

  const ratioLeft = useMemo(() => (DC ? BD / DC : 0), [BD, DC]); // BD/DC
  const ratioRight = useMemo(() => (AC ? AB / AC : 0), [AB, AC]); // AB/AC

  // Robust drag via hook
  const { bindHandle } = useSvgDrag({
    svgRef,
    onDrag: ({ x, y, handle }) => {
      const p = clamp({ x, y });
      if (handle === "A") setA(p);
      if (handle === "B") setB(p);
      if (handle === "C") setC(p);
    },
  });

  return (
    <g style={{ touchAction: "none" }} aria-label={t("triangles.a11y.bisector", "Angle bisector theorem")}>
      <defs>
        <pattern id="bis-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
        </pattern>
      </defs>

      <rect x="0" y="0" width={W} height={H} fill="url(#bis-grid)" />

      {/* ratios */}
      <text x={W / 2} y={28} textAnchor="middle" className="geom-label">
        {t("triangles.labels.ratioBDDC", "BD/DC")} ≈ {ratioLeft.toFixed(3)}
        {"   •   "}
        {t("triangles.labels.ratioABAC", "AB/AC")} ≈ {ratioRight.toFixed(3)}
      </text>

      {/* triangle */}
      <polygon
        points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
        fill="rgba(59,130,246,0.08)"
        stroke="#0ea5e9"
        strokeWidth="2.5"
      />

      {/* angle bisector AD */}
      <line x1={A.x} y1={A.y} x2={D.x} y2={D.y} stroke="#ef4444" strokeWidth="2.5" />
      <text
        x={(A.x + D.x) / 2 + 10}
        y={(A.y + D.y) / 2 - 10}
        className="geom-label"
        fill="#ef4444"
      >
        {t("triangles.labels.bisector", "bisector")}
      </text>

      {/* draggable vertices */}
      {[{ P: A, id: "A" }, { P: B, id: "B" }, { P: C, id: "C" }].map(({ P, id }) => (
        <g key={id}>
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
          <text x={P.x + labelDx} y={P.y + labelDy} className="geom-label">
            {id}
          </text>
        </g>
      ))}

      {/* point D marker */}
      <circle cx={D.x} cy={D.y} r={6} fill="#10b981" />
      <text x={D.x + 8} y={D.y - 8} className="geom-label">
        D
      </text>
    </g>
  );
}
