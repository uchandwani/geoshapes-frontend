// Triangle — Interior Angle Sum (A + B + C = 180°). No exterior rays.
import { OverlayManager, makeProtractorOverlayFromClass } from "./overlays/OverlayManager";
import { Protractor } from "./shapes/Protractor";

export function triangleInteriorSumEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;
  const overlays = new OverlayManager();

  const state = { A: null, B: null, C: null };
  let dragging = null;

  // --- Quick triangle presets support (CSS-pixel coordinates) ---
let pendingTriangleType = null; // in case called before init()

// Normalized presets [0..1] → scaled to canvas size
const TRI_PRESETS = {
  // A (top-ish), B (bottom-left), C (bottom-right)
  acute:  [[0.36, 0.20], [0.20, 0.86], [0.84, 0.80]],
  // right angle at B
  right:  [[0.26, 0.24], [0.22, 0.86], [0.84, 0.86]],
  // obtuse at A/B region
  obtuse: [[0.18, 0.22], [0.30, 0.86], [0.86, 0.72]],
};

// Optional helper if you want external control by pixels
function setVertices(px) {
  if (px?.A) state.A = { x: px.A[0], y: px.A[1] };
  if (px?.B) state.B = { x: px.B[0], y: px.B[1] };
  if (px?.C) state.C = { x: px.C[0], y: px.C[1] };
  render?.();
}

function _applyTrianglePreset(type) {
  const preset = TRI_PRESETS[type] || TRI_PRESETS.acute;
  // GeoCanvasHost uses ctx.setTransform(dpr,...), so we work in CSS pixels:
  const w = canvasEl?.clientWidth || canvasEl?.width || 800;
  const h = canvasEl?.clientHeight || canvasEl?.height || 500;
  const [A, B, C] = preset.map(([nx, ny]) => [nx * w, ny * h]);
  setVertices({ A, B, C });
}

function setTriangleType(type) {
  if (!canvasEl) { pendingTriangleType = type; return; } // before init()
  _applyTrianglePreset(type);
}

// Keep parity with other engines: allow setFigure("acute") or "triangle:obtuse"
function setFigure(fig) {
  const t = String(fig || "").replace(/^triangle[:/-]/i, "").toLowerCase();
  if (t === "acute" || t === "right" || t === "obtuse") setTriangleType(t);
}


  /* ---------------- lifecycle ---------------- */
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

    addEvents();
    render();
  }
  function destroy() { removeEvents(); }
  function setFigure() { /* no-op */ }
  function setState(next) { Object.assign(state, next || {}); render(); }
  function updateFromInputs() {}

  /* ---------------- events ------------------- */
  const hitR = 10;
  function pt(evt) {
    const r = canvasEl.getBoundingClientRect();
    const t = evt.touches?.[0] || evt;
    const dpr = canvasEl.width / (canvasEl.clientWidth || canvasEl.width);
    return { x: (t.clientX - r.left) * dpr, y: (t.clientY - r.top) * dpr };
  }
  function addEvents() {
    canvasEl.addEventListener("mousedown", onDown);
    canvasEl.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    canvasEl.addEventListener("touchstart", onDown, { passive: false });
    canvasEl.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
  }
  function removeEvents() {
    canvasEl.removeEventListener("mousedown", onDown);
    canvasEl.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    canvasEl.removeEventListener("touchstart", onDown);
    canvasEl.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onUp);
  }
  function onDown(evt) {
    const p = pt(evt);
    if (overlays.pointerDown(p, evt)) { evt.preventDefault(); return; }
    if (!state.A) return;
    for (const key of ["A", "B", "C"]) {
      const v = state[key];
      if (Math.hypot(p.x - v.x, p.y - v.y) <= hitR) { dragging = key; evt.preventDefault(); return; }
    }
  }
  function onMove(evt) {
    const p = pt(evt);
    if (overlays.pointerMove(p, evt)) { evt.preventDefault(); render(); return; }
    if (!dragging) return;
    // keep base BC horizontal
    if (dragging === "A") state.A = p;
    if (dragging === "B") state.B = { x: p.x, y: state.B.y };
    if (dragging === "C") state.C = { x: p.x, y: state.C.y };
    render(); evt.preventDefault();
  }
  function onUp(evt) { overlays.pointerUp(pt(evt), evt); dragging = null; }

  /* ---------------- helpers ------------------ */
  function angleAt(V, P, Q) {
    const a = Math.atan2(P.y - V.y, P.x - V.x);
    const b = Math.atan2(Q.y - V.y, Q.x - V.x);
    let d = Math.abs(((b - a + Math.PI * 3) % (2 * Math.PI)) - Math.PI);
    return (d * 180) / Math.PI;
  }
  function drawArc(V, P, Q, radius, color) {
    const a1 = Math.atan2(P.y - V.y, P.x - V.x);
    const a2 = Math.atan2(Q.y - V.y, Q.x - V.x);
    let d = ((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(V.x, V.y, radius, a1, a1 + d, d < 0);
    ctx.stroke();
  }
  function drawPoint(p, label) {
    ctx.fillStyle = "#333";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.font = "12px sans-serif";
    ctx.fillText(label, p.x + 6, p.y - 6);
  }

  /* ---------------- render ------------------- */
  function render() {
    const w = canvasEl.width, h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.lineCap = "round";

    // default placement
    const cx = w / 2, cy = h / 2, span = Math.min(w, h) * 0.35;
    if (!state.A) {
      state.A = { x: cx, y: cy - span * 0.6 };
      state.B = { x: cx - span, y: cy + span * 0.4 };
      state.C = { x: cx + span * 0.5, y: cy + span * 0.4 };
    }

    // triangle
    ctx.strokeStyle = "#1565C0";
    ctx.beginPath();
    ctx.moveTo(state.A.x, state.A.y);
    ctx.lineTo(state.B.x, state.B.y);
    ctx.lineTo(state.C.x, state.C.y);
    ctx.closePath();
    ctx.stroke();

    // interior angles
    const Aint = angleAt(state.A, state.C, state.B); // ∠BAC
    const Bint = angleAt(state.B, state.A, state.C); // ∠ABC
    const Cint = angleAt(state.C, state.B, state.A); // ∠ACB
    const sum = Aint + Bint + Cint;

    // arcs
    drawArc(state.A, state.C, state.B, 30, "#2E7D32");
    drawArc(state.B, state.A, state.C, 30, "#2E7D32");
    drawArc(state.C, state.B, state.A, 30, "#2E7D32");

    // points
    drawPoint(state.A, "A"); drawPoint(state.B, "B"); drawPoint(state.C, "C");

    // HUD
    ctx.fillStyle = "#000";
    ctx.font = "14px sans-serif";
    ctx.fillText(
      `∠A=${Aint.toFixed(1)}  ∠B=${Bint.toFixed(1)}  ∠C=${Cint.toFixed(1)}  Σ=${sum.toFixed(1)}`,
      12, 22
    );

    // protractor
    const r = Math.min(w, h) * 0.38;
    const p = overlays.get("protractor");
    if (p && !p._autoInit) { p._autoInit = true; p.setPosition(cx + r * 1.35, cy, r * 0.42); p.visible = false; }
    overlays.draw(ctx);

    onChangeCb?.({
      measured: {
        named: {
          // for TriSumTable fillFromDiagram
          trisum_bac: Aint, // ∠BAC
          trisum_abc: Bint, // ∠ABC
          trisum_acb: Cint, // ∠ACB
        },
      },
    });
  }

  return {
    init, destroy, render, setFigure, setState, updateFromInputs,
    toggleProtractor() { const p = overlays.get("protractor"); if (p) { p.visible = !p.visible; render(); } },
    setProtractorVisible(on) { const p = overlays.get("protractor"); if (p) { p.visible = !!on; render(); } },
  };
}
