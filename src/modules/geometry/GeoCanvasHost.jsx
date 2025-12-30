// apps/frontend/src/modules/geometry/GeoCanvasHost.jsx
import { useEffect, useRef } from "react";

/**
 * Props:
 * - engineFactory: () => engine
 * - initialState: object
 * - onChange: fn
 * - onEngineReady: fn(engine)
 * - cssWidth, cssHeight: canvas size in CSS pixels (default 800x800)
 */
export default function GeoCanvasHost({
  engineFactory,
  initialState = {},
  onChange,
  onEngineReady,
  cssWidth = 800,
  cssHeight = 800,
}) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);

  // mount + init
  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl || !engineFactory) return;

    const engine = engineFactory();
    engineRef.current = engine;

    // size the canvas (HiDPI-safe)
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvasEl.style.width = `${cssWidth}px`;
    canvasEl.style.height = `${cssHeight}px`;
    canvasEl.width = Math.floor(cssWidth * dpr);
    canvasEl.height = Math.floor(cssHeight * dpr);

    // draw in CSS pixel coords
    const ctx = canvasEl.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    engine.init({ canvasEl, onChange });
    engine.setState?.(initialState);
    onEngineReady?.(engine);

    return () => engine.destroy?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineFactory]);

  // update size if props change (re-render engine after)
  useEffect(() => {
    const canvasEl = canvasRef.current;
    const engine = engineRef.current;
    if (!canvasEl || !engine) return;

    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvasEl.style.width = `${cssWidth}px`;
    canvasEl.style.height = `${cssHeight}px`;
    canvasEl.width = Math.floor(cssWidth * dpr);
    canvasEl.height = Math.floor(cssHeight * dpr);

    const ctx = canvasEl.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    engine.render?.();
  }, [cssWidth, cssHeight]);

  // reflect initialState changes (e.g., figure switch)
  useEffect(() => {
    const engine = engineRef.current;
    engine?.setState?.(initialState);
  }, [initialState]);

  return (
    <canvas
      ref={canvasRef}
      // width/height are controlled in effects; keep attrs as fallbacks
      width={800}
      height={800}
      style={{ display: "block", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}
    />
  );
}
