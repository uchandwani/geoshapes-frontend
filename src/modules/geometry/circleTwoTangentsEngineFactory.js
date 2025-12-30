// apps/frontend/src/modules/geometry/circleTwoTangentsEngineFactory.js
// Two Tangents Theorem:
// From a common external point N, the tangent segments NE and NF to a circle are equal in length.

import { Protractor } from "./shapes/Protractor";
import { createProtractorSupport } from "./overlays/protractorSupport";

export function circleTwoTangentsEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;

  // shared protractor controller
  let protractorCtl = null;

  // E & F are points of tangency on the circle (draggable).
  const state = {
    Edeg: cfg?.initialState?.Edeg ?? -20,
    Fdeg: cfg?.initialState?.Fdeg ?? 230,
    showProtractor: false,
  };

  // ---------- public API ----------
  function init({ canvasEl: c, onChange }) {
    canvasEl = c;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    // protractor (class-based)
    protractorCtl = createProtractorSupport({
      canvasEl,
      requestRender: render,
      implementation: "class",
      ProtractorClass: Protractor,
    });

    // events
    canvasEl.addEventListener("mousedown", onPointerDown);
    canvasEl.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);

    canvasEl.addEventListener("touchstart", onPointerDown, { passive: false });
    canvasEl.addEventListener("touchmove", onPointerMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);

    // reflect persisted visibility once (not in render)
    if (state.showProtractor) protractorCtl.setVisible(true);

    render();
  }

  function destroy() {
    canvasEl?.removeEventListener("mousedown", onPointerDown);
    canvasEl?.removeEventListener("mousemove", onPointerMove);
    window.removeEventListener("mouseup", onPointerUp);

    canvasEl?.removeEventListener("touchstart", onPointerDown);
    canvasEl?.removeEventListener("touchmove", onPointerMove);
    window.removeEventListener("touchend", onPointerUp);

    protractorCtl?.destroy?.();
  }

  function setState(next) { Object.assign(state, next || {}); render(); }
  function updateFromInputs(next) { Object.assign(state, next || {}); render(); }
  function setFigure() {} // no-op (kept for API parity)
  function getMeasured() { return lastMeasured; }

  function toggleProtractor() {
    state.showProtractor = !state.showProtractor;
    protractorCtl?.setVisible(state.showProtractor);
  }
  function setProtractorVisible(on) {
    state.showProtractor = !!on;
    protractorCtl?.setVisible(state.showProtractor);
  }

  // ---------- math helpers ----------
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const normDeg = (d) => ((d % 360) + 360) % 360;

  const polar = (cx, cy, r, deg) => {
    const t = toRad(deg);
    return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
  };
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const scale = (a, s) => ({ x: a.x * s, y: a.y * s });
  const length = (v) => Math.hypot(v.x, v.y);
  const normalize = (v) => {
    const L = length(v) || 1;
    return { x: v.x / L, y: v.y / L };
  };
  const cross = (a, b) => a.x * b.y - a.y * b.x;

  function rightMarker(P, u, v, size = 14, color = "#444") {
    // small square marking a right angle between u and v at P
    ctx.save();
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(P.x, P.y);
    ctx.lineTo(P.x + u.x * size, P.y + u.y * size);
    ctx.lineTo(P.x + (u.x + v.x) * size, P.y + (u.y + v.y) * size);
    ctx.lineTo(P.x + v.x * size, P.y + v.y * size);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- pointer helpers ----------
  const getDPR = () => {
    const cssW = canvasEl.clientWidth || canvasEl.width;
    return cssW ? canvasEl.width / cssW : 1;
  };
  function getPointerPos(evt) {
    const rect = canvasEl.getBoundingClientRect();
    const dpr = getDPR();
    const isTouch = evt.touches && evt.touches.length > 0;
    const x = (isTouch ? evt.touches[0].clientX : evt.clientX) - rect.left;
    const y = (isTouch ? evt.touches[0].clientY : evt.clientY) - rect.top;
    return { x: x * dpr, y: y * dpr };
  }

  let dragging = null; // "E" | "F" | null
  let lastGeom = null;
  let lastMeasured = { lenNE: null, lenNF: null };

  const hitR = 12;
  const hit = (pt, P) => Math.hypot(pt.x - P.x, pt.y - P.y) <= hitR;

  function onPointerDown(evt) {
    const pt = getPointerPos(evt);
    if (protractorCtl?.onPointerDown(pt, evt)) { evt.preventDefault(); return; }
    if (!lastGeom) return;
    const { E, F } = lastGeom;
    if (hit(pt, E)) { dragging = "E"; evt.preventDefault(); return; }
    if (hit(pt, F)) { dragging = "F"; evt.preventDefault(); return; }
  }

  function onPointerMove(evt) {
    const pt = getPointerPos(evt);
    if (protractorCtl?.onPointerMove(pt, evt)) { evt.preventDefault(); return; }

    if (!dragging || !lastGeom) return;

    const { cx, cy } = lastGeom;
    const v = { x: pt.x - cx, y: pt.y - cy };
    const u = normalize(v);
    const deg = normDeg(toDeg(Math.atan2(u.y, u.x)));

    if (dragging === "E") state.Edeg = deg;
    else if (dragging === "F") state.Fdeg = deg;

    render();
    evt.preventDefault();
  }

  function onPointerUp(evt) {
    protractorCtl?.onPointerUp(getPointerPos(evt), evt);
    dragging = null;
  }

  // ---------- main render ----------
  function render() {
    if (!ctx || !canvasEl) return;
    const w = canvasEl.width, h = canvasEl.height;

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap  = "round";

    const cx = w / 2, cy = h / 2;
    const r  = Math.min(w, h) * 0.15;

    // circle
    ctx.beginPath();
    ctx.strokeStyle = "#222";
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const O = { x: cx, y: cy };
    const E = polar(cx, cy, r, state.Edeg);
    const F = polar(cx, cy, r, state.Fdeg);

    // tangent unit directions at E and F (perpendicular to OE, OF)
    const uE = normalize(sub(E, O));        // along OE
    const uF = normalize(sub(F, O));        // along OF
    const tE = { x: -uE.y, y: uE.x };       // tangent at E
    const tF = { x: -uF.y, y: uF.x };       // tangent at F

    // intersection N of the two tangents:  E + s*tE  =  F + t*tF
    let N;
    const denom = cross(tE, tF);
    if (Math.abs(denom) < 1e-6) {
      // nearly parallel: put N a bit away on tE from E (degenerate case)
      N = add(E, scale(tE, r * 2));
    } else {
      const s = cross(sub(F, E), tF) / denom;
      N = add(E, scale(tE, s));
    }

    // red tangent segments EN and FN (finite; no infinite helper lines)
    ctx.strokeStyle = "#d32f2f";
    ctx.beginPath(); ctx.moveTo(E.x, E.y); ctx.lineTo(N.x, N.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(F.x, F.y); ctx.lineTo(N.x, N.y); ctx.stroke();

    // small right-angle markers at E and F
    rightMarker(E, uE, tE, 12, "#444");
    rightMarker(F, uF, tF, 12, "#444");

    // draw points
    drawPoint(O, "O", "#C62828");
    drawPoint(E, "E");
    drawPoint(F, "F");
    drawPoint(N, "N", "#2E7D32");

    // protractor: place once and draw (never toggle visibility here)
    protractorCtl?.placeOnce(cx + r * 1.35, cy, r * 0.42);
    protractorCtl?.draw(ctx);

    // measures
    const lenNE = length(sub(N, E));
    const lenNF = length(sub(N, F));

    // HUD
    ctx.fillStyle = "#000";
    ctx.font = "14px sans-serif";
    ctx.fillText(`NE=${lenNE.toFixed(1)}  NF=${lenNF.toFixed(1)}`, 12, 22);

    lastMeasured = { lenNE, lenNF };
    lastGeom = { cx, cy, r, O, E, F, N };

    onChangeCb?.({
      figure: "two-tangents",
      lengths: lastMeasured,
      Edeg: state.Edeg, Fdeg: state.Fdeg,
    });
  }

  function drawPoint(p, label, color = "#333") {
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (label) {
      ctx.fillStyle = "#111";
      ctx.font = "12px sans-serif";
      ctx.fillText(label, p.x + 6, p.y - 6);
    }
  }

  // ---------- API ----------
  return {
    init,
    destroy,
    render,
    setState,
    updateFromInputs,
    setFigure,
    getMeasured,
    toggleProtractor,
    setProtractorVisible,
  };
}
