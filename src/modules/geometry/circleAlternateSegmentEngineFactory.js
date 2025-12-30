// apps/frontend/src/modules/geometry/circleAlternateSegmentEngineFactory.js


// ⬆️ Update the import path below to wherever YOUR Protractor.js lives:
import { Protractor } from "./shapes/Protractor"; // <-- adjust path


/* ------------------------------------------------------------------ */
/* Minimal overlay plumbing so tools like Protractor can be plugged in */
/* ------------------------------------------------------------------ */
function OverlayManager() {
  this.items = [];
}
OverlayManager.prototype.register = function (key, overlay) {
  const entry = { key, ...overlay };
  this.items.push(entry);
  // Return the public API object (overlay.api) to the caller
  return overlay.api || overlay;
};
OverlayManager.prototype.pointerDown = function (pt, evt) {
  for (const it of this.items) {
    if (it.visibleFn?.() && it.onDown?.(pt, evt)) return true;
  }
  return false;
};
OverlayManager.prototype.pointerMove = function (pt, evt) {
  for (const it of this.items) {
    if (it.visibleFn?.() && it.onMove?.(pt, evt)) return true;
  }
  return false;
};
OverlayManager.prototype.pointerUp = function (pt, evt) {
  let handled = false;
  for (const it of this.items) {
    if (it.visibleFn?.() && it.onUp?.(pt, evt)) handled = true;
  }
  return handled;
};
OverlayManager.prototype.draw = function (ctx) {
  for (const it of this.items) {
    if (it.visibleFn?.()) it.render?.(ctx);
  }
};
OverlayManager.prototype.destroy = function () {
  for (const it of this.items) it.destroy?.();
  this.items = [];
};

// Wrap your Protractor class so the engine can treat it as an overlay.
// Note: the Protractor handles its *own* DOM events via attach(); the
// overlay’s pointer* handlers are no-ops (we just need draw + visibility).
function makeProtractorOverlayFromClass({ canvasEl, ProtractorClass, requestRender }) {
  const inst = new ProtractorClass();
  inst.attach({ canvas: canvasEl, requestRender });

  const api = {
    set visible(v) { inst.setVisible(v); },
    get visible()  { return inst.isVisible(); },

    // ⬇️ suppress internal requestRender during initial placement
    setPosition(x, y, r) {
      const prev = inst.requestRender;
      inst.requestRender = null;        // disable nested renders
      inst.setCenter(x, y);
      if (r != null) inst.setRadius(r);
      inst.requestRender = prev;        // restore
      prev?.();                         // single repaint after placement
    },

    rotateBy: (deg) => inst.rotateBy(deg),
    detach: () => inst.detach(),
  };

  return {
    api,
    visibleFn: () => inst.isVisible(),
    onDown: () => false,
    onMove: () => false,
    onUp:   () => false,
    render: (ctx) => inst.render(ctx),
    destroy: () => inst.detach(),
  };
}


/* ------------------------------------------------------------------ */
/*                        Alternate Segment Engine                     */
/* ------------------------------------------------------------------ */
export function circleAlternateSegmentEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;
  let draggingA = false;

  // overlays
  const overlays = new OverlayManager();
  let protractor = null;

  // state
  const state = {
    figure: cfg.defaultButtonType || "sin", // "sin" | "cos" | "tan"
    Adeg: -90,
    angle1: "",
    angle2: "",
    showProtractor: false,
  };

  // ---------- public API ----------
  function init({ canvasEl: c, onChange }) {
    canvasEl = c;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    // register your Protractor instance
    protractor = overlays.register(
      "protractor",
      makeProtractorOverlayFromClass({
        canvasEl,
        ProtractorClass: Protractor,
        requestRender: render,
      })
    );

    setFigure(state.figure);

    // events
    canvasEl.addEventListener("mousedown", onPointerDown);
    canvasEl.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);

    canvasEl.addEventListener("touchstart", onPointerDown, { passive: false });
    canvasEl.addEventListener("touchmove", onPointerMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);

    render();
  }

  function destroy() {
    canvasEl?.removeEventListener("mousedown", onPointerDown);
    canvasEl?.removeEventListener("mousemove", onPointerMove);
    window.removeEventListener("mouseup", onPointerUp);

    canvasEl?.removeEventListener("touchstart", onPointerDown);
    canvasEl?.removeEventListener("touchmove", onPointerMove);
    window.removeEventListener("touchend", onPointerUp);

    overlays.destroy();
  }

  function setState(next) { Object.assign(state, next || {}); render(); }
  function updateFromInputs(next) { Object.assign(state, next || {}); render(); }

  function setFigure(fig) {
    state.figure = fig;
    if (fig === "sin") state.Adeg = -90;
    else if (fig === "cos") state.Adeg = 0;
    else state.Adeg = 140;
    render();
  }

  function getMeasured() { return lastMeasured; }

  // expose protractor controls to React
  function toggleProtractor() {
    setProtractorVisible(!state.showProtractor);
  }
  function setProtractorVisible(on) {
    state.showProtractor = !!on;
    if (protractor) protractor.visible = state.showProtractor;
    render();
  }

  // ---------- math helpers ----------
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  function polar(cx, cy, r, deg) {
    const t = toRad(deg);
    return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
  }
  function length(v) { return Math.hypot(v.x, v.y); }
  function normalize(v) { const L = length(v) || 1; return { x: v.x / L, y: v.y / L }; }

  function angleAt(vertex, p1, p2) {
    const v1 = { x: p1.x - vertex.x, y: p1.y - vertex.y };
    const v2 = { x: p2.x - vertex.x, y: p2.y - vertex.y };
    const n1 = normalize(v1), n2 = normalize(v2);
    const dot = Math.min(1, Math.max(-1, n1.x * n2.x + n1.y * n2.y));
    return Math.abs((Math.acos(dot) * 180) / Math.PI);
  }

  // angle arc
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

  // ---------- pointer helpers ----------
  function getDPR() {
    const cssW = canvasEl.clientWidth || canvasEl.width;
    return cssW ? canvasEl.width / cssW : 1;
  }
  function getPointerPos(evt) {
    const rect = canvasEl.getBoundingClientRect();
    const dpr = getDPR();
    const isTouch = evt.touches && evt.touches.length > 0;
    const x = (isTouch ? evt.touches[0].clientX : evt.clientX) - rect.left;
    const y = (isTouch ? evt.touches[0].clientY : evt.clientY) - rect.top;
    return { x: x * dpr, y: y * dpr };
  }

  // ---------- geometry cache ----------
  let lastGeom = null;
  let lastMeasured = { angleCAD: null, angleABC: null };

  function hitA(pt) {
    if (!lastGeom) return false;
    const { A } = lastGeom;
    return Math.hypot(pt.x - A.x, pt.y - A.y) <= 14;
  }

  function onPointerDown(evt) {
    const pt = getPointerPos(evt);
    // overlays first (no-op for Protractor because it self-handles DOM events)
    if (overlays.pointerDown(pt, evt)) { evt.preventDefault(); return; }
    if (hitA(pt)) { draggingA = true; evt.preventDefault(); }
  }

  function onPointerMove(evt) {
    const pt = getPointerPos(evt);
    if (overlays.pointerMove(pt, evt)) { evt.preventDefault(); render(); return; }
    if (!draggingA || !lastGeom) return;

    const { cx, cy, r } = lastGeom;
    const v = { x: pt.x - cx, y: pt.y - cy };
    const n = normalize(v);
    const Anew = { x: cx + r * n.x, y: cy + r * n.y };

    state.Adeg = toDeg(Math.atan2(Anew.y - cy, Anew.x - cx));
    render();
    evt.preventDefault();
  }

  function onPointerUp(evt) {
    overlays.pointerUp(getPointerPos(evt), evt);
    draggingA = false;
  }

  // ---------- main render ----------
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
    const r  = Math.min(w, h) * 0.38;

    ctx.beginPath(); ctx.strokeStyle = "#222";
    ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    // chord (horizontal)
    let yChord = cy + r * 0.55;
    if (state.figure === "tan") yChord = cy + r * 0.62;

    const dy = yChord - cy;
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy));
    const C = { x: cx - dx, y: yChord };
    const B = { x: cx + dx, y: yChord };

    // A from polar
    const A = polar(cx, cy, r, state.Adeg);

    // tangent
    const tanDeg = state.Adeg + 90;
    const tRad = toRad(tanDeg);
    const tDir = { x: Math.cos(tRad), y: Math.sin(tRad) };
    const tLen = r * 1.4;
    const T1 = { x: A.x - (tDir.x * tLen) / 2, y: A.y - (tDir.y * tLen) / 2 };
    const T2 = { x: A.x + (tDir.x * tLen) / 2, y: A.y + (tDir.y * tLen) / 2 };

    // choose D side that visually matches the theorem
    const angleABC = angleAt(B, A, C);
    const k = 28;
    const D1 = { x: A.x + tDir.x * k, y: A.y + tDir.y * k };
    const D2 = { x: A.x - tDir.x * k, y: A.y - tDir.y * k };
    const aCAD1 = angleAt(A, C, D1);
    const aCAD2 = angleAt(A, C, D2);
    const useD1 = Math.abs(aCAD1 - angleABC) <= Math.abs(aCAD2 - angleABC);
    const D = useD1 ? D1 : D2;
    const angleCAD = useD1 ? aCAD1 : aCAD2;

    // draw segments
    ctx.strokeStyle = "#1565C0";
    ctx.beginPath(); ctx.moveTo(C.x, C.y); ctx.lineTo(B.x, B.y); ctx.stroke();

    ctx.strokeStyle = "#C62828";
    ctx.beginPath(); ctx.moveTo(C.x, C.y); ctx.lineTo(A.x, A.y); ctx.stroke();

    ctx.strokeStyle = "#1565C0";
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();

    ctx.strokeStyle = "#C62828";
    ctx.beginPath(); ctx.moveTo(T1.x, T1.y); ctx.lineTo(T2.x, T2.y); ctx.stroke();

    // angle arcs
    const arcR = Math.min(46, r * 0.22);
    drawAngleArc(A, C, D, { radius: arcR, color: "#C62828", lineWidth: 2 });
    drawAngleArc(B, A, C, { radius: arcR, color: "#1565C0", lineWidth: 2 });

    // labels
    drawPoint({ x: cx, y: cy }, "O", "#C62828");
    drawPoint(A, "A"); drawPoint(B, "B"); drawPoint(C, "C"); drawPoint(D, "D");

    // inside render(), where you place the protractor
    if (protractor && !protractor._autoInit) {
      protractor._autoInit = true; // set first to break recursion
      protractor.setPosition(cx + r * 1.35, cy, r * 0.42);
      protractor.visible = !!state.showProtractor;
    }


    // draw overlays (protractor)
    overlays.draw(ctx);

    // HUD + measured
    ctx.fillStyle = "#000"; ctx.font = "14px sans-serif";
    ctx.fillText(`Render @ ${new Date().toLocaleTimeString()}`, 12, 20);

    lastMeasured = { angleCAD, angleABC };
    ctx.fillText(`∠1=${angleCAD.toFixed(1)}  ∠2=${angleABC.toFixed(1)}`, 12, 38);

    // cache geom
    lastGeom = { cx, cy, r, A, B, C, D };

    // notify host
    onChangeCb?.({ angles: lastMeasured, figure: state.figure, Adeg: state.Adeg });
  }

  function drawPoint(p, label, color = "#C62828") {
    ctx.beginPath(); ctx.fillStyle = color;
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    if (label) { ctx.fillStyle = "#111"; ctx.font = "12px sans-serif"; ctx.fillText(label, p.x + 6, p.y - 6); }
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
    // protractor control
    toggleProtractor,
    setProtractorVisible,
  };
}
