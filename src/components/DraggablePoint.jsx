import React, { useMemo } from "react";
import usePointerDrag from "../hooks/usePointerDrag.js";

/**
 * DraggablePoint
 * Props:
 * - cx, cy
 * - onChange({x,y})
 * - getLocalPoint(clientX, clientY)
 * - r (default 8), fill, stroke
 * - id/name (for console logs)
 */
export default function DraggablePoint({
  cx, cy, onChange,
  getLocalPoint,
  r = 8,
  fill = "#2563EB",
  stroke = "#0F172A",
  id = "P"
}) {
  const drag = usePointerDrag({
    getLocalPoint,
    onDragStart: (p) => console.log(`[DragStart ${id}]`, p),
    onDrag: (p) => onChange?.(p),
    onDragEnd: () => console.log(`[DragEnd ${id}]`)
  });

  // Accessibility: bigger invisible hit-area
  const hitR = useMemo(() => Math.max(r + 10, 18), [r]);

  return (
    <g className="draggable-point" style={{ touchAction: "none" }}>
      <circle cx={cx} cy={cy} r={hitR} fill="transparent" />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        onPointerDown={drag.handlePointerDown}
        onPointerMove={drag.handlePointerMove}
        onPointerUp={drag.handlePointerUp}
      />
    </g>
  );
}
