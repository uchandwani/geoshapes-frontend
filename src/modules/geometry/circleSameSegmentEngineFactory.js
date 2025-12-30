// apps/frontend/src/modules/geometry/circleSameSegmentEngineFactory.js
// Contract: init({ canvasEl, onChange? })
export function circleSameSegmentEngineFactory() {
  let canvasEl = null, ctx = null;
  let state = { angle1: "", angle2: "" };

  function init({ canvasEl: el }) {
    canvasEl = el || null;
    ctx = canvasEl ? canvasEl.getContext("2d") : null;
    render();
  }

  function drawTangent({ midpoint, length, color = "#C62828", angleDeg = 90 }) {
  // angleDeg: 0 = horizontal, 90 = vertical, 120 = slanted up-left, etc.
  const theta = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(theta) * (length / 2);
  const dy = Math.sin(theta) * (length / 2);
  const a = { x: midpoint.x - dx, y: midpoint.y - dy };
  const b = { x: midpoint.x + dx, y: midpoint.y + dy };
  drawSegment(a, b, color);
}


 function render() {
  if (!ctx || !canvasEl) return;
  const w = canvasEl.width, h = canvasEl.height;

  // ---------- helpers ----------
  const drawSegment = (a, b, color = "#222") => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  const drawPoint = (p, label, color = "#C62828") => {
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (label) {
      ctx.fillStyle = "#111";
      ctx.font = "12px sans-serif";
      ctx.fillText(label, p.x + 6, p.y - 6);
    }
  };

  const polar = (cx, cy, r, deg) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const drawTangent = ({ midpoint, length, color = "#C62828", angleDeg = 90 }) => {
    // angleDeg: 0=horizontal, 90=vertical (canvas Y grows downward)
    const theta = (angleDeg * Math.PI) / 180;
    const dx = Math.cos(theta) * (length / 2);
    const dy = Math.sin(theta) * (length / 2);
    drawSegment({ x: midpoint.x - dx, y: midpoint.y - dy }, { x: midpoint.x + dx, y: midpoint.y + dy }, color);
  };

  const drawGrid = (step = 0, color = "#eee") => {
    if (!step) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- clear ----------
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 2;

  // Optional grid (set to 0 to disable)
  drawGrid(0);

  // ---------- base circle ----------
  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) * 0.38; // leaves padding around the circle

  ctx.beginPath();
  ctx.strokeStyle = "#222"; // black circle like your original
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // ---------- figure-specific geometry ----------
  const figure = (state && state.figure) || "sin"; // "sin" | "cos" | "tan"

  // chord Y (horizontal chord), vary a bit by figure to match originals
  let yChord = cy + r * 0.55;
  if (figure === "tan") yChord = cy + r * 0.75;

  // true chord–circle intersections
  const dy = yChord - cy;
  const dx = Math.sqrt(Math.max(0, r * r - dy * dy));
  const C = { x: cx - dx, y: yChord };
  const B = { x: cx + dx, y: yChord };

  // A position on the circle + tangent orientation
  let Adeg = -90;    // -90 = top of circle
  let tanDeg = 0;    // 0 = horizontal, 90 = vertical
  if (figure === "sin") {
    Adeg = -90;      // top
    tanDeg = 0;      // horizontal tangent
  } else if (figure === "cos") {
    Adeg = -6;       // slightly above rightmost point (matches legacy)
    tanDeg = 90;     // vertical tangent
  } else if (figure === "tan") {
    Adeg = 140;      // top-left quadrant
    tanDeg = 120;    // slanted tangent up-left / down-right
  }
  const A = polar(cx, cy, r, Adeg);

  // D as a small marker along the tangent from A (purely visual)
  const Doffset = 36;
  const tRad = (tanDeg * Math.PI) / 180;
  const D = { x: A.x - Math.cos(tRad) * Doffset, y: A.y - Math.sin(tRad) * Doffset };

  // ---------- draw segments ----------
  // chord (CB) - blue
  drawSegment(C, B, "#1565C0");
  // CA - red
  drawSegment(C, A, "#C62828");
  // AB - blue
  drawSegment(A, B, "#1565C0");
  // tangent at A - red
  drawTangent({ midpoint: A, length: r * 1.4, color: "#C62828", angleDeg: tanDeg });

  // points + labels
  drawPoint({ x: cx, y: cy }, "O", "#C62828");
  drawPoint(A, "A");
  drawPoint(B, "B");
  drawPoint(C, "C");
  drawPoint(D, "D");

  // ---------- HUD ----------
  ctx.font = "14px sans-serif";
  ctx.fillStyle = "#000";
  ctx.fillText(`Render @ ${new Date().toLocaleTimeString()}`, 8, 16);

  const a1 = num(state.angle1);
  const a2 = num(state.angle2);
  const haveBoth = Number.isFinite(a1) && Number.isFinite(a2);
  const within = haveBoth && Math.abs(a1 - a2) <= 0.5;

  ctx.fillText(`∠1=${format(state.angle1)}  ∠2=${format(state.angle2)}`, 8, 34);

  if (haveBoth) {
    ctx.fillStyle = within ? "#0a0" : "#a00";
    ctx.fillText(within ? "✓ equal within ±0.5°" : "✗ not equal within ±0.5°", 8, 52);
    ctx.fillStyle = "#000";
  }
}


  function updateFromInputs(payload = {}) {
    state = { ...state, ...payload };
    render();
  }

  function setState(s = {}) {
    state = { ...state, ...s };
    render();
  }

  function destroy() {}

  return { init, render, updateFromInputs, setState, destroy };
}

function num(v) { return v === "" ? NaN : Number(v); }
function format(v) { return v === "" ? "—" : String(v); }
