// Reusable, engine-agnostic protractor. No DOM. Pure canvas + mouse.
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

export class ProtractorOverlay {
  constructor({ cx = 200, cy = 200, r = 120, rotDeg = 0 } = {}) {
    this.visible = false;
    this.cx = cx; this.cy = cy; this.r = r; this.rotDeg = rotDeg;
    this.dragging = null; // 'center' | 'resize' | 'rotate' | null
    this._prev = null;
  }

  seedIfNeeded({ cx, cy }) {
    if (!this._seeded) { this.cx = cx; this.cy = cy; this._seeded = true; }
  }

  // ---------- drawing ----------
  draw(ctx) {
    const { cx, cy, r } = this;

    // body
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,0,0.08)";
    ctx.fill();
    ctx.strokeStyle = "#444";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // ticks + labels
    for (let d = 0; d < 360; d++) {
      const isQ = d % 90 === 0;
      const isM = !isQ && d % 10 === 0;
      const len = isQ ? 18 : isM ? 12 : 6;
      const a = toRad(d + this.rotDeg);
      const x1 = cx + (r - len) * Math.cos(a);
      const y1 = cy + (r - len) * Math.sin(a);
      const x2 = cx + r * Math.cos(a);
      const y2 = cy + r * Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = isQ ? "#CB4154" : isM ? "#555" : "#aaa";
      ctx.lineWidth = isQ ? 2 : 1;
      ctx.stroke();

      if (isM) {
        const lx = cx + (r + 12) * Math.cos(a);
        const ly = cy + (r + 12) * Math.sin(a);
        ctx.fillStyle = "#222";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(d), lx, ly);
      }
    }

    // zero ray
    const a0 = toRad(this.rotDeg);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r * Math.cos(a0), cy + r * Math.sin(a0));
    ctx.strokeStyle = "#2b6cb0";
    ctx.lineWidth = 2;
    ctx.stroke();

    // rotate handle
    const h = this._handlePos();
    ctx.beginPath();
    ctx.arc(h.x, h.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#2b6cb0";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---------- hit-tests & pointer ----------
  _handlePos() {
    const hr = this.r + 26;
    const a = toRad(this.rotDeg);
    return { x: this.cx + hr * Math.cos(a), y: this.cy + hr * Math.sin(a) };
  }
  _hitRotate(pt) { const h = this._handlePos(); return Math.hypot(pt.x - h.x, pt.y - h.y) <= 12; }
  _hitEdge(pt) { const d = Math.hypot(pt.x - this.cx, pt.y - this.cy); return Math.abs(d - this.r) <= 10; }
  _hitCenter(pt) { const d = Math.hypot(pt.x - this.cx, pt.y - this.cy); return d <= this.r; }

  pointerDown(pt) {
    if (!this.visible) return false;
    if (this._hitRotate(pt)) { this.dragging = "rotate"; this._prev = pt; return true; }
    if (this._hitEdge(pt))   { this.dragging = "resize"; this._prev = pt; return true; }
    if (this._hitCenter(pt)) { this.dragging = "center"; this._prev = pt; return true; }
    return false;
  }

  pointerMove(pt) {
    if (!this.visible || !this.dragging) return false;
    if (this.dragging === "center" && this._prev) {
      this.cx += pt.x - this._prev.x; this.cy += pt.y - this._prev.y; this._prev = pt; return true;
    }
    if (this.dragging === "resize") {
      this.r = Math.max(50, Math.hypot(pt.x - this.cx, pt.y - this.cy)); return true;
    }
    if (this.dragging === "rotate") {
      this.rotDeg = (toDeg(Math.atan2(pt.y - this.cy, pt.x - this.cx)) + 360) % 360; return true;
    }
    return false;
  }

  pointerUp() { this.dragging = null; this._prev = null; }
}
