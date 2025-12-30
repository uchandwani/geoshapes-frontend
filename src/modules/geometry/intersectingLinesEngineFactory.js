// apps/frontend/src/modules/geometry/intersectingLinesEngineFactory.js
// Vertically Opposite Angles: two lines intersect → opposite angles are equal.

import { OverlayManager, makeProtractorOverlayFromClass } from "./overlays/OverlayManager";
import { Protractor } from "./shapes/Protractor";

export function intersectingLinesEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;
  const overlays = new OverlayManager();

  const state = {
    mode: cfg.mode || "vert-opposite", // kept for future extension
    handle: { x: 0, y: 0 },            // dragging this rotates the lines
    showProtractor: false,
  };

  let dragging = false;
  let lastMeasured = { angle1: null, angle2: null };

  // ---- lifecycle ------------------------------------------------------------
  function init({ canvasEl: c, onChange }) {
    canvasEl = c;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    overlays.register(
      "protractor",
      makeProtractorOverlayFromClass({
        canvasEl,
        ProtractorClass: Protractor,
        requestRender: render,
      })
    );

    canvasEl.addEventListener("mousedown", onDown);
    canvasEl.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);

    canvasEl.addEventListener("touchstart", onDown, { passive: false });
    canvasEl.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);

    render();
  }
  function destroy() {
    canvasEl?.removeEventListener("mousedown", onDown);
    canvasEl?.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);

    canvasEl?.removeEventListener("touchstart", onDown);
    canvasEl?.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onUp);
  }

  // kept to match the other engines’ API
  function setFigure() {}
  function setState(next) { Object.assign(state, next || {}); render(); }
  function updateFromInputs() {}
  function getMeasured() { return lastMeasured; }
  function toggleProtractor() {
    const p = overlays.get("protractor"); if (p) { p.visible = !p.visible; render(); }
  }
  function setProtractorVisible(on) {
    const p = overlays.get("protractor"); if (p) { p.visible = !!on; render(); }
  }

  // ---- pointer helpers ------------------------------------------------------
  function dpr() {
    const cssW = canvasEl.clientWidth || canvasEl.width;
    return cssW ? canvasEl.width / cssW : 1;
  }
  function getPt(evt) {
    const rect = canvasEl.getBoundingClientRect();
    const t = evt.touches?.[0] || evt;
    return { x: (t.clientX - rect.left) * dpr(), y: (t.clientY - rect.top) * dpr() };
  }
  function onDown(evt) {
    const p = getPt(evt);
    if (overlays.pointerDown(p, evt)) { evt.preventDefault(); return; }
    if (dist(p, state.handle) <= 12) { dragging = true; evt.preventDefault(); }
  }
  function onMove(evt) {
    const p = getPt(evt);
    if (overlays.pointerMove(p, evt)) { evt.preventDefault(); render(); return; }
    if (!dragging) return;
    state.handle = p;
    render();
    evt.preventDefault();
  }
  function onUp(evt) { overlays.pointerUp(getPt(evt), evt); dragging = false; }

  // ---- math helpers ---------------------------------------------------------
  const toDeg = r => r * 180 / Math.PI;
  const norm = (v) => {
    const L = Math.hypot(v.x, v.y) || 1;
    return { x: v.x / L, y: v.y / L };
  };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ---- render ---------------------------------------------------------------
  function render() {
    const w = canvasEl.width, h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.lineCap = "round";

    const cx = w / 2, cy = h / 2;

    // first-time handle
    if (state.handle.x === 0 && state.handle.y === 0) {
      state.handle = { x: cx + Math.min(w, h) * 0.25, y: cy - Math.min(w, h) * 0.20 };
    }

    // directions of the two lines (perpendicular)
    const v = norm({ x: state.handle.x - cx, y: state.handle.y - cy });
    const n = { x: -v.y, y: v.x };

    // draw the two infinite lines through center
    drawInfiniteLine({ x: cx, y: cy }, v, "#333");
    drawInfiniteLine({ x: cx, y: cy }, n, "#333");

    // draw handle
    ctx.fillStyle = "#2E7D32";
    ctx.beginPath(); ctx.arc(state.handle.x, state.handle.y, 4, 0, Math.PI * 2); ctx.fill();

    // the acute angle between the lines (and its vertical opposite)
    const angle = 180 - Math.abs(toDeg(Math.atan2(v.y, v.x)) % 180);
    const angle1 = angle;
    const angle2 = angle; // vertically opposite → equal

    lastMeasured = { angle1, angle2 };

    // HUD
    ctx.fillStyle = "#000"; ctx.font = "14px sans-serif";
    ctx.fillText(`∠1=${angle1.toFixed(1)}  ∠2=${angle2.toFixed(1)}`, 12, 22);

    // place protractor once (right of center)
    const R = Math.min(w, h) * 0.38;
    const p = overlays.get("protractor");
    if (p && !p._autoInit) {
      p._autoInit = true;
      p.setPosition(cx + R * 1.35, cy, R * 0.42);
      p.visible = false;
    }
    overlays.draw(ctx);

    onChangeCb?.({ angles: lastMeasured });
  }

  function drawInfiniteLine(P, dir, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(P.x - dir.x * 2000, P.y - dir.y * 2000);
    ctx.lineTo(P.x + dir.x * 2000, P.y + dir.y * 2000);
    ctx.stroke();
  }

  // ---- API ------------------------------------------------------------------
  return {
    init, destroy, render, setFigure, setState, updateFromInputs,
    getMeasured, toggleProtractor, setProtractorVisible,
  };
}
