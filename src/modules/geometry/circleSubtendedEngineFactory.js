// Subtended Theorem:  ∠BOC = 2·∠BAC   and   ∠BAC = ∠BDC  (same arc)
// Special (tan): chord is a diameter → any angle on the circumference is 90°.

import { Protractor } from "./shapes/Protractor";
import { createProtractorSupport } from "./overlays/protractorSupport";

export function circleSubtendedEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;

  // shared protractor controller
  let protractorCtl = null;

  // engine state — NOTE: B & C are polar angles (draggable)
  const state = {
    figure: cfg.defaultButtonType || "sin", // "sin" | "cos" | "tan"
    Adeg: -90,
    Ddeg: -30,
    Edeg: -140,     // only used in "tan"
    Bdeg: 210,      // chord endpoints on the circle
    Cdeg: 330,
    showProtractor: false,
  };

  /* ---------------- lifecycle ---------------- */
  function init({ canvasEl: c, onChange }) {
    canvasEl = c;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    // Use your Protractor class via the reusable support helper
    protractorCtl = createProtractorSupport({
      canvasEl,
      requestRender: render,
      implementation: "class",
      ProtractorClass: Protractor,
    });

    setFigure(state.figure);

    // events
    canvasEl.addEventListener("mousedown", onPointerDown);
    canvasEl.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);

    canvasEl.addEventListener("touchstart", onPointerDown, { passive: false });
    canvasEl.addEventListener("touchmove", onPointerMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);

    // If you persist visibility across sessions, you can sync it ONCE here.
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

    protractorCtl?.destroy();
  }

  function setState(next) { Object.assign(state, next || {}); render(); }
  function updateFromInputs(next) { Object.assign(state, next || {}); render(); }

  function setFigure(fig) {
    state.figure = fig;

    // seed angles so each figure "looks" like the examples
    if (fig === "sin") {
      state.Bdeg = 210; state.Cdeg = 330; // center angle ~120°
      state.Adeg = -90; state.Ddeg = -30; state.Edeg = -140;
    } else if (fig === "cos") {
      state.Bdeg = 240; state.Cdeg = 40;  // wrap-around; minor center angle ~160°
      state.Adeg = -90; state.Ddeg = 160; state.Edeg = -140;
    } else { // "tan": make BC a diameter
      state.Bdeg = 180; state.Cdeg = 0;
      state.Adeg = -90; state.Ddeg = -30; state.Edeg = -140;
    }
    render();
  }

  function getMeasured() { return lastMeasured; }

  // --- Protractor controls (called from UI) ---
  function toggleProtractor() {
    state.showProtractor = !state.showProtractor;
    protractorCtl?.setVisible(state.showProtractor);
  }
  function setProtractorVisible(on) {
    state.showProtractor = !!on;
    protractorCtl?.setVisible(state.showProtractor);
  }

  /* ---------------- math helpers ---------------- */
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const normDeg = (d) => ((d % 360) + 360) % 360;

  const polar = (cx, cy, r, deg) => {
    const t = toRad(deg);
    return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
  };
  const length = (v) => Math.hypot(v.x, v.y);
  const normalize = (v) => {
    const L = length(v) || 1;
    return { x: v.x / L, y: v.y / L };
  };
  function angleAt(vertex, p1, p2) {
    const v1 = { x: p1.x - vertex.x, y: p1.y - vertex.y };
    const v2 = { x: p2.x - vertex.x, y: p2.y - vertex.y };
    const n1 = normalize(v1);
    const n2 = normalize(v2);
    const dot = Math.min(1, Math.max(-1, n1.x * n2.x + n1.y * n2.y));
    return Math.abs(toDeg(Math.acos(dot)));
  }
  // signed side of point P w.r.t. line BC (for “same arc” constraint)
  const sideOf = (B, C, P) => (C.x - B.x) * (P.y - B.y) - (C.y - B.y) * (P.x - B.x);

  function drawAngleArc(vertex, pStart, pEnd, { radius = 34, color = "#000", lineWidth = 2 } = {}) {
    const a1 = Math.atan2(pStart.y - vertex.y, pStart.x - vertex.x);
    const a2 = Math.atan2(pEnd.y   - vertex.y, pEnd.x   - vertex.x);
    let diff = ((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    ctx.beginPath();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.arc(vertex.x, vertex.y, radius, a1, a1 + diff, diff < 0);
    ctx.stroke();
  }

  /* ---------------- pointer helpers ---------------- */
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

  /* ---------------- geometry cache & dragging ---------------- */
  let lastGeom = null;
  let lastMeasured = { angleBOC: null, angleBAC: null, angleBDC: null, angleBEC: null };

  const hitRadius = 12;
  const hit = (pt, P) => Math.hypot(pt.x - P.x, pt.y - P.y) <= hitRadius;

  let dragging = null; // "A" | "D" | "E" | "B" | "C" | null

  function onPointerDown(evt) {
    const pt = getPointerPos(evt);
    if (protractorCtl?.onPointerDown(pt, evt)) { evt.preventDefault(); return; }
    if (!lastGeom) return;
    const { A, D, E, B, C } = lastGeom;
    if (hit(pt, A)) { dragging = "A"; evt.preventDefault(); return; }
    if (hit(pt, D)) { dragging = "D"; evt.preventDefault(); return; }
    if (E && hit(pt, E)) { dragging = "E"; evt.preventDefault(); return; }
    if (hit(pt, B)) { dragging = "B"; evt.preventDefault(); return; }
    if (hit(pt, C)) { dragging = "C"; evt.preventDefault(); return; }
  }

  function onPointerMove(evt) {
    const pt = getPointerPos(evt);
    if (protractorCtl?.onPointerMove(pt, evt)) { evt.preventDefault(); return; }

    if (!dragging || !lastGeom) return;

    const { cx, cy, r, B, C, A, D } = lastGeom;
    const v = { x: pt.x - cx, y: pt.y - cy };
    const dir = normalize(v);
    const P = { x: cx + r * dir.x, y: cy + r * dir.y };
    const deg = normDeg(toDeg(Math.atan2(P.y - cy, P.x - cx)));

    // keep A/D on the same side of BC (same arc) as before
    const baselineSideA = sideOf(B, C, A);
    const baselineSideD = sideOf(B, C, D);

    if (dragging === "A") {
      if (Math.sign(sideOf(B, C, P)) === Math.sign(baselineSideA)) state.Adeg = deg;
    } else if (dragging === "D") {
      if (Math.sign(sideOf(B, C, P)) === Math.sign(baselineSideD)) state.Ddeg = deg;
    } else if (dragging === "E") {
      state.Edeg = deg; // allow anywhere (used only in tan)
    } else if (dragging === "B") {
      state.Bdeg = deg;
      if (state.figure === "tan") state.Cdeg = normDeg(deg + 180);
    } else if (dragging === "C") {
      state.Cdeg = deg;
      if (state.figure === "tan") state.Bdeg = normDeg(deg - 180);
    }

    render();
    evt.preventDefault();
  }

  function onPointerUp(evt) {
    protractorCtl?.onPointerUp(getPointerPos(evt), evt);
    dragging = null;
  }

  /* ---------------- main render ---------------- */
  function render() {
    if (!ctx || !canvasEl) return;
    const w = canvasEl.width, h = canvasEl.height;

    // clear
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap  = "round";

    // circle
    const cx = w / 2, cy = h / 2;
    const r  = Math.min(w, h) * 0.25;

    ctx.beginPath();
    ctx.strokeStyle = "#222";
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // points on circle (polar)
    const B = polar(cx, cy, r, state.Bdeg);
    const C = polar(cx, cy, r, state.Cdeg);
    const A = polar(cx, cy, r, state.Adeg);
    const D = polar(cx, cy, r, state.Ddeg);
    const E = state.figure === "tan" ? polar(cx, cy, r, state.Edeg) : null;

    // draw chord BC
    ctx.strokeStyle = "#1565C0";
    ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.stroke();

    // triangles at circumference (green)
    ctx.strokeStyle = "#2E7D32";
    ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(D.x, D.y); ctx.lineTo(C.x, C.y); ctx.stroke();
    if (E) { ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(E.x, E.y); ctx.lineTo(C.x, C.y); ctx.stroke(); }

    // radii for centre angle
    const O = { x: cx, y: cy };
    ctx.strokeStyle = "#6D4C41";
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(C.x, C.y); ctx.stroke();

    // measures
    const angleBOC = angleAt(O, B, C);
    const angleBAC = angleAt(A, B, C);
    const angleBDC = angleAt(D, B, C);
    const angleBEC = E ? angleAt(E, B, C) : null;

    // arcs
    const rC = Math.min(52, r * 0.25);
    const rF = Math.min(44, r * 0.22);
    drawAngleArc(O, B, C, { radius: rC, color: "#EF6C00", lineWidth: 2 });
    drawAngleArc(A, B, C, { radius: rF, color: "#2E7D32", lineWidth: 2 });
    drawAngleArc(D, B, C, { radius: rF, color: "#2E7D32", lineWidth: 2 });
    if (E) drawAngleArc(E, B, C, { radius: rF, color: "#2E7D32", lineWidth: 2 });

    // labels
    drawPoint(O, "O", "#C62828");
    drawPoint(A, "A");
    drawPoint(B, "B");
    drawPoint(C, "C");
    drawPoint(D, "D");
    if (E) drawPoint(E, "E");

    // protractor: place once and draw (NO setVisible here)
    protractorCtl?.placeOnce(cx + r * 1.35, cy, r * 0.42);
    protractorCtl?.draw(ctx);

    // HUD
    ctx.fillStyle = "#000";
    ctx.font = "14px sans-serif";
    ctx.fillText(`Render @ ${new Date().toLocaleTimeString()}`, 12, 20);
    const txt =
      `∠BOC=${angleBOC.toFixed(1)}  ∠BAC=${angleBAC.toFixed(1)}  ∠BDC=${angleBDC.toFixed(1)}`
      + (angleBEC != null ? `  ∠BEC=${angleBEC.toFixed(1)}` : "");
    ctx.fillText(txt, 12, 38);

    // cache & notify
    lastMeasured = { angleBOC, angleBAC, angleBDC, angleBEC };
    lastGeom = { cx, cy, r, A, B, C, D, E };

    onChangeCb?.({
      figure: state.figure,
      angles: lastMeasured,
      Adeg: state.Adeg, Bdeg: state.Bdeg, Cdeg: state.Cdeg, Ddeg: state.Ddeg, Edeg: state.Edeg,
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

  // ---------- return API ----------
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
