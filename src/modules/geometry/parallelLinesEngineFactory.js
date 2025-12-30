// apps/frontend/src/modules/geometry/parallelLinesEngineFactory.js
import { Protractor } from "./shapes/Protractor";
import { createProtractorSupport } from "./overlays/protractorSupport";

export function parallelLinesEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;

  // shared protractor controller
  let protractorCtl = null;

  // --- small slider anchored to the handle (stays inside canvas) ---
  let sliderEl = null;

  // ---------- Tunables ----------
  const COLORS = {
    parallel: "#1b5e20",
    trans: "#111",
    vertical: "#555",
    arc: "#d32f2f",
    label: "#1b5e20",
    hud: "#000",
  };
  const STROKES = { trans: 2, vertical: 1.5, parallel: 2 };

  const SLANT_MIN = 22, SLANT_MAX = 68;

  const state = {
    mode: cfg.mode || "corresponding",
    slantDeg: 38,
    showProtractor: false,
    showHandle: !!cfg.showHandle,
  };

  let G = null;
  let measured = { a1: null, a2: null, sum: null, named: {} };

  // ---------- API ----------
  function init({ canvasEl: c, onChange }) {
    canvasEl = c;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    // Protractor (class-based)
    protractorCtl = createProtractorSupport({
      canvasEl,
      requestRender: render,
      implementation: "class",
      ProtractorClass: Protractor,
    });
    if (state.showProtractor) protractorCtl.setVisible(true);

    createHandleSlider();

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

    if (sliderEl) {
      sliderEl.removeEventListener("input", onSliderInput);
      sliderEl.remove();
      sliderEl = null;
    }
    protractorCtl?.destroy?.();
  }
  function setState(next) { Object.assign(state, next || {}); render(); }
  function updateFromInputs(next) { Object.assign(state, next || {}); render(); }
  function setFigure() {}
  function toggleProtractor() {
    state.showProtractor = !state.showProtractor;
    protractorCtl?.setVisible(state.showProtractor);
  }
  function setProtractorVisible(on) {
    state.showProtractor = !!on;
    protractorCtl?.setVisible(state.showProtractor);
  }
  function getMeasured() { return measured; }

  // ---------- Math helpers ----------
  const toRad = d => (d * Math.PI) / 180;
  const toDeg = r => (r * 180) / Math.PI;
  const dot = (a,b)=> a.x*b.x + a.y*b.y;
  const sub = (a,b)=> ({ x:a.x-b.x, y:a.y-b.y });
  const len = v => Math.hypot(v.x, v.y);
  const nrm = v => { const L = len(v)||1; return { x:v.x/L, y:v.y/L }; };
  const east = { x:1, y:0 }, west = { x:-1, y:0 };

  function angleBetween(u, v) {
    const a = nrm(u), b = nrm(v);
    const d = Math.min(1, Math.max(-1, dot(a,b)));
    return Math.abs(toDeg(Math.acos(d)));
  }
  const acuteToHoriz = (dir, useEast=true) => {
    const a = angleBetween(dir, useEast ? east : west);
    return a > 90 ? 180 - a : a;
  };

  const lineThrough = (P,Q) => ({ P, d: nrm(sub(Q,P)) });
  const intersectY = (L, y) => {
    const t = (y - L.P.y) / L.d.y;
    return { x: L.P.x + t*L.d.x, y };
  };

  // ∠PVQ at vertex V (0..180)
  function angleAt(P, V, Q) {
    const u = { x: P.x - V.x, y: P.y - V.y };
    const v = { x: Q.x - V.x, y: Q.y - V.y };
    return angleBetween(u, v);
  }

  function drawAngleArcAt(P, uDir, vDir, radius=16, color=COLORS.arc) {
    const a1 = Math.atan2(uDir.y, uDir.x);
    const a2 = Math.atan2(vDir.y, vDir.x);
    let diff = ((a2 - a1 + Math.PI*3)%(Math.PI*2)) - Math.PI;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(P.x, P.y, radius, a1, a1 + diff, diff < 0);
    ctx.stroke();
    ctx.restore();
  }
  function drawPoint(p, label, color=COLORS.label) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI*2); ctx.fill();
    if (label) {
      ctx.fillStyle = color;
      ctx.font = "12px sans-serif";
      ctx.fillText(label, p.x+6, p.y-6);
    }
    ctx.restore();
  }

  // ---------- input ----------
  const hitR = 12; let dragging = false;
  const getPointer = (evt) => {
    const r = canvasEl.getBoundingClientRect();
    const t = evt.touches && evt.touches.length>0 ? evt.touches[0] : evt;
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  };
  const near = (p,q)=> Math.hypot(p.x-q.x,p.y-q.y) <= hitR;

  function onDown(evt){
    const p = getPointer(evt);
    if (protractorCtl?.onPointerDown(p, evt)) { evt.preventDefault(); return; }
    if (state.showHandle && G && near(p, G.handle)) { dragging = true; evt.preventDefault(); }
  }
  function onMove(evt){
    const p = getPointer(evt);
    if (protractorCtl?.onPointerMove(p, evt)) { evt.preventDefault(); return; }
    if (!dragging || !G) return;
    const v = sub(p, G.apex);
    const ang = Math.abs(toDeg(Math.atan2(v.y, v.x)));
    state.slantDeg = clamp(180 - ang, SLANT_MIN, SLANT_MAX);
    syncSliderWithState();
    render();
    evt.preventDefault();
  }
  function onUp(evt){ protractorCtl?.onPointerUp(getPointer(evt), evt); dragging = false; }

  function drawClippedY(L, color, width, yMin, yMax) {
    const pTop = intersectY(L, yMin);
    const pBot = intersectY(L, yMax);
    if (!pTop || !pBot || !isFinite(pTop.x) || !isFinite(pBot.x)) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pTop.x, yMin);
    ctx.lineTo(pBot.x, yMax);
    ctx.stroke();
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // --- slider helpers (fixed placement inside host) ---
  const SLIDER_OFFSET = { x: 70, y: 22 };

  function createHandleSlider() {
    if (sliderEl || !canvasEl?.parentElement) return;
    sliderEl = document.createElement("input");
    sliderEl.type = "range";
    sliderEl.min = String(SLANT_MIN);
    sliderEl.max = String(SLANT_MAX);
    sliderEl.step = "0.1";
    sliderEl.value = String(state.slantDeg);

    Object.assign(sliderEl.style, {
      position: "absolute",
      zIndex: 10,
      width: "160px",
      display: "block",
      transform: "translate(0, 0)",
      opacity: "0.95",
      background: "transparent",
      pointerEvents: "auto",
    });

    sliderEl.addEventListener("mousedown", (e) => e.stopPropagation());
    sliderEl.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
    sliderEl.addEventListener("input", onSliderInput);

    const host = canvasEl.parentElement;
    if (host) {
      if (!host.style.position) host.style.position = "relative";
      host.appendChild(sliderEl);
    }
    positionSliderFixed();
  }

  function onSliderInput(e) {
    const v = clamp(parseFloat(e.target.value), SLANT_MIN, SLANT_MAX);
    if (!Number.isFinite(v)) return;
    state.slantDeg = v;
    render();
  }

  function positionSliderFixed() {
    if (!sliderEl || !canvasEl) return;
    sliderEl.style.left = `${SLIDER_OFFSET.x}px`;
    sliderEl.style.top  = `${SLIDER_OFFSET.y}px`;
  }

  function syncSliderWithState() {
    if (!sliderEl) return;
    const v = clamp(state.slantDeg, SLANT_MIN, SLANT_MAX);
    if (Math.abs(parseFloat(sliderEl.value) - v) > 0.05) {
      sliderEl.value = String(v);
    }
  }

  // ---------- render ----------
  function render() {
    if (!ctx) return;
    const w = canvasEl.width, h = canvasEl.height;

    // reset
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const YSHIFT = 200;
    const gapPx = Math.max(160, Math.round(h * 0.12));

    const y1 = clamp(h * 0.08 + YSHIFT, 40, h - 40 - 2 * gapPx);
    const y2 = y1 + gapPx;
    const y3 = y2 + gapPx;

    // transversals meet at apex on top line
    const apex = { x: w * 0.37, y: y1 };
    const t = state.slantDeg;
    const leftAng  = 270 + t;
    const rightAng = 270 - t;
    const dL = { x: Math.cos(toRad(leftAng)),  y: Math.sin(toRad(leftAng))  };
    const dR = { x: Math.cos(toRad(rightAng)), y: Math.sin(toRad(rightAng)) };

    const Lleft  = lineThrough(apex, { x: apex.x + dL.x * 100, y: apex.y + dL.y * 100 });
    const Lright = lineThrough(apex, { x: apex.x + dR.x * 100, y: apex.y + dR.y * 100 });

    const A = intersectY(Lleft, y1);

    // vertical (used only for intersections/labels)
    const Vx = apex.x;
    const Vline = lineThrough({ x: Vx, y: y1 - 60 }, { x: Vx, y: y3 + 140 });

    // parallels
    ctx.strokeStyle = COLORS.parallel; ctx.lineWidth = STROKES.parallel;
    ctx.beginPath(); ctx.moveTo(30, y1); ctx.lineTo(w - 30, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, y2); ctx.lineTo(w - 30, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, y3); ctx.lineTo(w - 30, y3); ctx.stroke();

    // transversals
    const MARGIN_Y = 100;
    drawClippedY(Lleft,  COLORS.trans,    STROKES.trans,    MARGIN_Y, h - MARGIN_Y);
    drawClippedY(Lright, COLORS.trans,    STROKES.trans,    MARGIN_Y, h - MARGIN_Y);
    drawClippedY(Vline,  COLORS.vertical, STROKES.vertical, MARGIN_Y, h - MARGIN_Y);

    // intersections
    const B  = intersectY(Lleft,  y2);
    const C  = intersectY(Lleft,  y3);
    const F  = intersectY(Lright, y2);
    const Gp = intersectY(Lright, y3);
    const D  = { x: Vline.P.x, y: y2 };
    const E  = { x: Vline.P.x, y: y3 };

    // angle arcs for visual cues
    drawAngleArcAt(A, east, dL, 16);
    drawAngleArcAt(B, dL, west, 20);
    drawAngleArcAt({ x: B.x + 26, y: B.y }, west, dL, 12);
    drawAngleArcAt(D, east, { x: 0, y: -1 }, 15);
    drawAngleArcAt(F, west, dR, 20);
    drawAngleArcAt({ x: F.x - 26, y: F.y }, dR, west, 12);
    drawAngleArcAt(C, dL, east, 20);
    drawAngleArcAt(E, east, { x: 0, y: 1 }, 15);
    drawAngleArcAt(Gp, dR, east, 24);

    // labeled reference points on the parallels
    const M = { x:  90,    y: y1 };
    const N = { x:  w - 90, y: y1 };
    const P = { x:  60,    y: y2 };
    const Q = { x:  w - 90, y: y2 };
    const S = { x:  60,    y: y3 };
    const T = { x:  w - 90, y: y3 };

    drawPoint(M, "M"); drawPoint(N, "N");
    drawPoint(P, "P"); drawPoint(Q, "Q");
    drawPoint(S, "S"); drawPoint(T, "T");
    drawPoint(A, "A"); drawPoint(B, "B"); drawPoint(C, "C");
    drawPoint(D, "D"); drawPoint(E, "E"); drawPoint(F, "F"); drawPoint(Gp, "G");

    // auxiliary markers
    const W = { x: apex.x + dL.x * 430, y: apex.y + dL.y * 430 };
    const U = { x: apex.x + dR.x * 430, y: apex.y + dR.y * 430 };
    const V = { x: Vline.P.x,           y: y3 + 90 };
    drawPoint(W, "W"); drawPoint(V, "V"); drawPoint(U, "U");

    // optional drag handle
    const handle = { x: apex.x + dR.x * 265, y: apex.y + dR.y * 265 };
    if (state.showHandle) {
      ctx.fillStyle = "#2e7d32";
      ctx.beginPath(); ctx.arc(handle.x, handle.y, 6, 0, Math.PI * 2); ctx.fill();
    }

    // protractor — place once and draw (no visibility toggling here)
    protractorCtl?.placeOnce(w - 120, y1 - 60, 70);
    protractorCtl?.draw(ctx);

    // ---- named angles for UI tables ----
    const Gpt = Gp; // alias
    const PTS = { A, B, C, D, E, F, G: Gpt, W, V, U, M, N, P, Q, S, T };

    // Vertically opposite
    const namedVertOpp = {
      t1_agt: angleAt(PTS.A, PTS.G, PTS.T),
      t1_egu: angleAt(PTS.E, PTS.G, PTS.U),
      t1_age: angleAt(PTS.A, PTS.G, PTS.E),
      t1_tgu: angleAt(PTS.T, PTS.G, PTS.U),

      t2_abp: angleAt(PTS.A, PTS.B, PTS.P),
      t2_qbw: angleAt(PTS.Q, PTS.B, PTS.W),
      t2_abq: angleAt(PTS.A, PTS.B, PTS.Q),
      t2_pbw: angleAt(PTS.P, PTS.B, PTS.W),

      t3_aeg: angleAt(PTS.A, PTS.E, PTS.G),
      t3_sev: angleAt(PTS.S, PTS.E, PTS.V),
      t3_aes: angleAt(PTS.A, PTS.E, PTS.S),
      t3_tev: angleAt(PTS.T, PTS.E, PTS.V),
    };

    // Corresponding
    const namedCorrespond = {
      corr_t1_afq: angleAt(PTS.A, PTS.F, PTS.Q),
      corr_t1_agt: angleAt(PTS.A, PTS.G, PTS.T),
      corr_t1_afd: angleAt(PTS.A, PTS.F, PTS.D),
      corr_t1_age: angleAt(PTS.A, PTS.G, PTS.E),

      corr_t2_adf: angleAt(PTS.A, PTS.D, PTS.F),
      corr_t2_aeg: angleAt(PTS.A, PTS.E, PTS.G),
      corr_t2_pdv: angleAt(PTS.P, PTS.D, PTS.V),
      corr_t2_sev: angleAt(PTS.S, PTS.E, PTS.V),

      corr_t3_nab: angleAt(PTS.N, PTS.A, PTS.B),
      corr_t3_qbc: angleAt(PTS.Q, PTS.B, PTS.C),
      corr_t3_mab: angleAt(PTS.M, PTS.A, PTS.B),
      corr_t3_pbc: angleAt(PTS.P, PTS.B, PTS.C),
    };

    // Co-Interior
    const namedInterior = {
      i1_qfg: angleAt(PTS.Q, PTS.F, PTS.G),
      i1_fgt: angleAt(PTS.F, PTS.G, PTS.T),

      i1_dfg: angleAt(PTS.D, PTS.F, PTS.G),
      i1_fge: angleAt(PTS.F, PTS.G, PTS.E),

      i2_pde: angleAt(PTS.P, PTS.D, PTS.E),
      i2_des: angleAt(PTS.D, PTS.E, PTS.S),

      i2_fde: angleAt(PTS.F, PTS.D, PTS.E),
      i2_deg: angleAt(PTS.D, PTS.E, PTS.G),

      i3_nab: angleAt(PTS.N, PTS.A, PTS.B),
      i3_abd: angleAt(PTS.A, PTS.B, PTS.D),

      i3_dbc: angleAt(PTS.D, PTS.B, PTS.C),
      i3_bct: angleAt(PTS.B, PTS.C, PTS.T),
    };

    // Alternate Interior
    const namedAlternate = {
      alt_t1_qfg: angleAt(PTS.Q, PTS.F, PTS.G),
      alt_t1_fge: angleAt(PTS.F, PTS.G, PTS.E),
      alt_t1_dfg: angleAt(PTS.D, PTS.F, PTS.G),
      alt_t1_fgt: angleAt(PTS.F, PTS.G, PTS.T),

      alt_t2_pde: angleAt(PTS.P, PTS.D, PTS.E),
      alt_t2_deg: angleAt(PTS.D, PTS.E, PTS.G),
      alt_t2_fde: angleAt(PTS.F, PTS.D, PTS.E),
      alt_t2_des: angleAt(PTS.D, PTS.E, PTS.S),

      alt_t3_nab: angleAt(PTS.N, PTS.A, PTS.B),
      alt_t3_abp: angleAt(PTS.A, PTS.B, PTS.P),
      alt_t3_mab: angleAt(PTS.M, PTS.A, PTS.B),
      alt_t3_abf: angleAt(PTS.A, PTS.B, PTS.F),
    };

    // ---- mode HUD (unchanged) ----
    let a1 = null, a2 = null, sum = null;
    switch (state.mode) {
      case "corresponding": a1 = acuteToHoriz(dL, true);  a2 = acuteToHoriz(dL, true);  sum = a1 + a2; break;
      case "alternate":     a1 = acuteToHoriz(dL, true);  a2 = acuteToHoriz(dL, false); sum = a1 + a2; break;
      case "cointerior": {
        const i1 = acuteToHoriz(dL, false);
        const i2 = 180 - acuteToHoriz(dL, false);
        a1 = i1; a2 = i2; sum = a1 + a2; break;
      }
      case "vert-opposite": {
        const ac = angleBetween(dL, { x: -dR.x, y: -dR.y });
        a1 = ac; a2 = ac; sum = a1 + a2; break;
      }
      case "linear-pair":   a1 = 90; a2 = 90; sum = 180; break;
      default:              a1 = acuteToHoriz(dL, true);  a2 = acuteToHoriz(dL, true);  sum = a1 + a2;
    }

    measured = { a1, a2, sum, named: {
      ...namedVertOpp,
      ...namedCorrespond,
      ...namedInterior,
      ...namedAlternate,
    } };

    ctx.fillStyle = COLORS.hud;
    ctx.font = "14px sans-serif";
    const hud = state.mode === "cointerior"
      ? `Interior sum: ${sum.toFixed(1)}°  (a=${a1.toFixed(1)}°, b=${a2.toFixed(1)}°)`
      : `Angles: ${a1.toFixed(1)}°, ${a2.toFixed(1)}°`;
    ctx.fillText(hud, 12, 22);

    G = { apex, handle };
    positionSliderFixed();
    syncSliderWithState();

    onChangeCb?.({ ...state, measured });
  }

  return {
    init,
    destroy,
    render,
    setState,
    updateFromInputs,
    setFigure,
    toggleProtractor,
    setProtractorVisible,
    getMeasured,
  };
}
