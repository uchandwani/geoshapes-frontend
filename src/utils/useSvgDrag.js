import { useCallback, useEffect, useRef } from "react";

/** Convert client coordinates to local SVG coordinates */
export function clientToSvg(svgEl, clientX, clientY) {
  if (!svgEl) return { x: 0, y: 0 };
  const pt = svgEl.createSVGPoint();
  pt.x = clientX; pt.y = clientY;
  const m = svgEl.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const inv = m.inverse();
  const { x, y } = pt.matrixTransform(inv);
  return { x, y };
}

/**
 * useSvgDrag
 * Robust drag handler for SVG handles.
 *
 * Usage:
 * const { bindHandle } = useSvgDrag({
 *   svgRef,                         // ref to <svg>
 *   onDragStart: (p, e) => {},
 *   onDrag: (p, e) => {},
 *   onDragEnd: (p, e) => {},
 * });
 * <circle {...bindHandle("A")} ... />
 */
export default function useSvgDrag({ svgRef, onDragStart, onDrag, onDragEnd }) {
  const activeIdRef = useRef(null);      // current pointerId
  const handleKeyRef = useRef(null);     // which handle (e.g., "A")
  const rafRef = useRef(null);           // rAF id
  const lastEventRef = useRef(null);     // last native event for batching

  const endDrag = useCallback((evt) => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    const svg = svgRef?.current;
    if (svg && activeIdRef.current != null) {
      try { svg.releasePointerCapture?.(activeIdRef.current); } catch {}
    }
    // Final callback
    if (onDragEnd && lastEventRef.current && handleKeyRef.current) {
      const p = clientToSvg(svg, lastEventRef.current.clientX, lastEventRef.current.clientY);
      onDragEnd({ ...p, handle: handleKeyRef.current }, lastEventRef.current);
    }
    // Clean up
    activeIdRef.current = null;
    handleKeyRef.current = null;
    lastEventRef.current = null;
    // Remove document listeners
    document.removeEventListener("pointermove", onDocMove, { passive: false });
    document.removeEventListener("pointerup", onDocUp, { passive: false });
    document.removeEventListener("pointercancel", onDocCancel, { passive: false });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDragEnd]);

  // Document-level handlers (declared outside to keep stable identity)
  const onDocMove = useCallback((evt) => {
    if (activeIdRef.current == null || evt.pointerId !== activeIdRef.current) return;
    lastEventRef.current = evt;
    evt.preventDefault();
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const svg = svgRef?.current;
        const p = clientToSvg(svg, lastEventRef.current.clientX, lastEventRef.current.clientY);
        onDrag && onDrag({ ...p, handle: handleKeyRef.current }, lastEventRef.current);
      });
    }
  }, [onDrag, svgRef]);

  const onDocUp = useCallback((evt) => {
    if (evt.pointerId !== activeIdRef.current) return;
    evt.preventDefault();
    endDrag(evt);
  }, [endDrag]);

  const onDocCancel = useCallback((evt) => {
    if (evt.pointerId !== activeIdRef.current) return;
    endDrag(evt);
  }, [endDrag]);

  // Bindings for each handle. Pass a stable key (e.g., "A","B"...)
  const bindHandle = useCallback((handleKey) => ({
    onPointerDown: (evt) => {
      const svg = svgRef?.current;
      if (!svg) return;
      // Prevent page scroll/zoom & text selection
      evt.preventDefault();
      evt.stopPropagation();
      // Remember which pointer & handle
      activeIdRef.current = evt.pointerId;
      handleKeyRef.current = handleKey;
      // Pointer capture
      try { evt.currentTarget.setPointerCapture?.(evt.pointerId); } catch {}
      // Initial callbacks
      const p = clientToSvg(svg, evt.clientX, evt.clientY);
      onDragStart && onDragStart({ ...p, handle: handleKey }, evt);
      onDrag && onDrag({ ...p, handle: handleKey }, evt);
      // Add robust document listeners in case capture is lost
      document.addEventListener("pointermove", onDocMove, { passive: false });
      document.addEventListener("pointerup", onDocUp, { passive: false });
      document.addEventListener("pointercancel", onDocCancel, { passive: false });
    },
    onPointerUp: onDocUp,
    onPointerMove: onDocMove,
    onPointerCancel: onDocCancel,
    // Increase reliability on iOS Safari
    onTouchStart: (e) => e.preventDefault(),
    onTouchMove:  (e) => e.preventDefault(),
  }), [onDocMove, onDocUp, onDocCancel, onDragStart, onDrag, svgRef]);

  // Cleanup on unmount
  useEffect(() => () => endDrag(), [endDrag]);

  return { bindHandle };
}
