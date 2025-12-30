import { useCallback, useRef } from "react";

/**
 * usePointerDrag: unified mouse/touch pointer dragging with capture.
 * - Calls onDrag({x, y}) in SVG coords you pass in.
 * - You provide: getLocalPoint(clientX, clientY) => {x,y} (e.g. from SVG)
 */
export default function usePointerDrag({ onDrag, onDragStart, onDragEnd, getLocalPoint }) {
  const draggingRef = useRef(false);
  const pointerIdRef = useRef(null);

  const handlePointerDown = useCallback((e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointerIdRef.current = e.pointerId;
    draggingRef.current = true;

    const pt = getLocalPoint(e.clientX, e.clientY);
    onDragStart?.(pt);
  }, [onDragStart, getLocalPoint]);

  const handlePointerMove = useCallback((e) => {
    if (!draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const pt = getLocalPoint(e.clientX, e.clientY);
    onDrag?.(pt);
  }, [onDrag, getLocalPoint]);

  const handlePointerUp = useCallback((e) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    draggingRef.current = false;
    pointerIdRef.current = null;
    onDragEnd?.();
  }, [onDragEnd]);

  return { handlePointerDown, handlePointerMove, handlePointerUp };
}
