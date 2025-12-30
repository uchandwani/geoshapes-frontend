// apps/frontend/src/modules/geometry/circleTangentRadiusEngineFactory.js
// Tangent ⟂ Radius: at any point of contact P on the circle, the tangent at P is perpendicular to OP.

import { Protractor } from "./shapes/Protractor";
import { createProtractorSupport } from "./overlays/protractorSupport";

export function circleTangentRadiusEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;

  // shared protractor controller (helper wraps your class)
  let protractorCtl = null;

  // points on circle (A,B,C) + signed distances of tangent handles (L,M,N) from those points
  const state = {
    Adeg: -90,
    Bdeg: 230,
    Cdeg: 330,
    dL: 140,
    dM: 130,
    dN: 130,
    showProtractor: false,
  };

  // --- public API ---
  function init({ canvasEl: c, onChange }) {
    canvasEl = c;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    if (cfg?.initialAngles) Object.assign(state, cfg.initialAngles);

    // protractor (class-based implementation, requestRender piped in)
    protractorCtl = createProtractorSupport({
      canvasEl,
      requestRender: render,
      implementation: "class",
      ProtractorClass: Protractor,
    });

    // listeners
    canvasEl.addEventListener("mousedown", onPointerDown);
    canvasEl.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);

    canvasEl.addEventListener("touchstart", onPointerDown, { passive: false });
    canvasEl.addEventListener("touchmove", onPointerMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);

    // if persisted, sync visibility ONCE (never inside render)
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
  function setFigure() { /* no-op; API symmetry */ }
  function getMeasured() { return lastMeasured; }

  // protractor controls (triggered by the toolbar button in UI)
  function toggleProtractor() {
    state.showProtractor = !state.showProtractor;
    protractorCtl?.setVisible(state.showProtractor);
  }
  function setProtractorVisible(on) {
    state.showProtractor = !!on;
    protractorCtl?.setVisible(state.showProtractor);
  }

  // --- helpers ---
  const toRad = d => (d * Math.PI) / 180;
  const toDeg = r => (r * 180) / Math.PI;
  const normDeg = d => ((d % 360) + 360) % 360;

  const polar = (cx, cy, r, deg) => {
    const t = toRad(deg);
    return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
  };
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const length = v => Math.hypot(v.x, v.y);
  const normalize = v => {
    const L = length(v) || 1;
    return { x: v.x / L, y: v.y / L };
  };
  const dot = (a, b) => a.x * b.x + a.y * b.y;

  function angleAt(vertex, p1, p2) {
    const v1 = normalize(sub(p1, vertex));
    const v2 = normalize(sub(p2, vertex));
    const d = Math.min(1, Math.max(-1, dot(v1, v2)));
    return Math.abs(toDeg(Math.acos(d)));
  }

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

  // small 90° marker at P formed by unit vectors u (radius) and v (tangent)
  function drawCornerSquare(P, u, v, size = 12, color = "#444") {
    ctx.save();
    ctx.fillStyle = color;
    const a = { x: P.x + size * u.x, y: P.y + size * u.y };
    const b = { x: a.x + size * v.x, y: a.y + size * v.y };
    const c = { x: P.x + size * v.x, y: P.y + size * v.y };
    ctx.beginPath();
    ctx.moveTo(P.x, P.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // --- geometry cache & drag handling ---
  let lastGeom = null;
  let lastMeasured = { lao: null, mbo: null, nco: null };
  const hitR = 12;
  const hit = (pt, P) => Math.hypot(pt.x - P.x, pt.y - P.y) <= hitR;
  let dragging = null; // "A"|"B"|"C"|"L"|"M"|"N"|null

  function onPointerDown(evt) {
    const pt = getPointerPos(evt);
    if (protractorCtl?.onPointerDown(pt, evt)) { evt.preventDefault(); return; }
    if (!lastGeom) return;

    const { A, B, C, L, M, N } = lastGeom;
    if (hit(pt, A)) { dragging = "A"; evt.preventDefault(); return; }
    if (hit(pt, B)) { dragging = "B"; evt.preventDefault(); return; }
    if (hit(pt, C)) { dragging = "C"; evt.preventDefault(); return; }
    if (hit(pt, L)) { dragging = "L"; evt.preventDefault(); return; }
    if (hit(pt, M)) { dragging = "M"; evt.preventDefault(); return; }
    if (hit(pt, N)) { dragging = "N"; evt.preventDefault(); return; }
  }

  function projectToCircle(cx, cy, r, pt) {
    const v = { x: pt.x - cx, y: pt.y - cy };
    const u = normalize(v);
    return { P: { x: cx + r * u.x, y: cy + r * u.y }, deg: normDeg(toDeg(Math.atan2(u.y, u.x))) };
  }

  function onPointerMove(evt) {
    const pt = getPointerPos(evt);
    if (protractorCtl?.onPointerMove(pt, evt)) { evt.preventDefault(); return; }

    if (!dragging || !lastGeom) return;

    const { cx, cy, r, A, B, C, tHatA, tHatB, tHatC } = lastGeom;

    if (dragging === "A" || dragging === "B" || dragging === "C") {
      const { deg } = projectToCircle(cx, cy, r, pt);
      if (dragging === "A") state.Adeg = deg;
      else if (dragging === "B") state.Bdeg = deg;
      else state.Cdeg = deg;
    } else if (dragging === "L" || dragging === "M" || dragging === "N") {
      // move handle along tangent using signed scalar projection
      const P = dragging === "L" ? A : dragging === "M" ? B : C;
      const tHat = dragging === "L" ? tHatA : dragging === "M" ? tHatB : tHatC;
      const w = sub(pt, P);
      const d = dot(w, tHat);
      if (dragging === "L") state.dL = d;
      else if (dragging === "M") state.dM = d;
      else state.dN = d;
    }

    render();
    evt.preventDefault();
  }

  function onPointerUp(evt) {
    protractorCtl?.onPointerUp(getPointerPos(evt), evt);
    dragging = null;
  }

  // --- render ---
  function render() {
    if (!ctx || !canvasEl) return;
    const w = canvasEl.width, h = canvasEl.height;

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const cx = w / 2, cy = h / 2;
    const r = Math.min(w, h) * 0.38;

    // circle
    ctx.beginPath();
    ctx.strokeStyle = "#222";
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const O = { x: cx, y: cy };
    const A = polar(cx, cy, r, state.Adeg);
    const B = polar(cx, cy, r, state.Bdeg);
    const C = polar(cx, cy, r, state.Cdeg);

    // unit radius + tangent directions
    const OA = normalize(sub(A, O));
    const OB = normalize(sub(B, O));
    const OC = normalize(sub(C, O));
    const tHatA = { x: -OA.y, y:  OA.x };
    const tHatB = { x: -OB.y, y:  OB.x };
    const tHatC = { x: -OC.y, y:  OC.x };

    // handle points on tangents
    const L = { x: A.x + tHatA.x * state.dL, y: A.y + tHatA.y * state.dL };
    const M = { x: B.x + tHatB.x * state.dM, y: B.y + tHatB.y * state.dM };
    const N = { x: C.x + tHatC.x * state.dN, y: C.y + tHatC.y * state.dN };

    // --- draw ONLY the finite red tangent segments (no helper lines) ---
    function drawTangentSegment(P, handle) {
      ctx.save();
      ctx.strokeStyle = "#e53935";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(P.x, P.y);
      ctx.lineTo(handle.x, handle.y);
      ctx.stroke();
      ctx.restore();
    }
    drawTangentSegment(A, L);
    drawTangentSegment(B, M);
    drawTangentSegment(C, N);

    // radii
    ctx.strokeStyle = "#6D4C41";
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(A.x, A.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(C.x, C.y); ctx.stroke();

    // right-angle markers
    drawCornerSquare(A, OA, tHatA, 12, "#444");
    drawCornerSquare(B, OB, tHatB, 12, "#444");
    drawCornerSquare(C, OC, tHatC, 12, "#444");

    // measure
    const lao = angleAt(A, L, O);
    const mbo = angleAt(B, M, O);
    const nco = angleAt(C, N, O);

    // points
    drawPoint(O, "O", "#C62828");
    drawPoint(A, "A");
    drawPoint(B, "B");
    drawPoint(C, "C");
    drawPoint(L, "L", "#2E7D32");
    drawPoint(M, "M", "#2E7D32");
    drawPoint(N, "N", "#2E7D32");

    // protractor: place once and draw (do NOT toggle here)
    protractorCtl?.placeOnce(cx + r * 1.35, cy, r * 0.42);
    protractorCtl?.draw(ctx);

    // HUD
    ctx.fillStyle = "#000";
    ctx.font = "14px sans-serif";
    ctx.fillText(`∠LAO=${lao.toFixed(1)}  ∠MBO=${mbo.toFixed(1)}  ∠NCO=${nco.toFixed(1)}`, 12, 22);

    lastMeasured = { lao, mbo, nco };
    lastGeom = { cx, cy, r, O, A, B, C, L, M, N, tHatA, tHatB, tHatC };

    onChangeCb?.({ angles: lastMeasured, ...state });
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
