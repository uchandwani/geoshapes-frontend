// ProtractorLite.js — zero dependencies; draws on the same 2D canvas
export class Protractor {
  constructor({
    center = { x: 300, y: 300 },
    radius = 120,
    angleOffset = 0, // degrees (0° mark orientation)
  } = {}) {
    this.center = { ...center };
    this.radius = radius;
    this.angleOffset = angleOffset;

    this.canvas = null;
    this.requestRender = null; // engine's render callback
    this.visible = false;

    this.dragging = null; // "center" | "edge" | "button" | null
    this.pendingRotation = null;

    this._hit = { onEdge: false, onCenter: false, onButton: null };
    this._buttons = []; // [{x,y,w,h,delta}]
    this._dpr = 1;
  }

  // ---- Public API -----------------------------------------------------------
  attach({ canvas, requestRender }) {
    this.canvas = canvas;
    this.requestRender = requestRender;

    this._computeDPR();

    canvas.addEventListener("mousedown", this._onDown);
    canvas.addEventListener("mousemove", this._onMove);
    window.addEventListener("mouseup", this._onUp);

    canvas.addEventListener("touchstart", this._onDown, { passive: false });
    canvas.addEventListener("touchmove", this._onMove, { passive: false });
    window.addEventListener("touchend", this._onUp);
  }

  detach() {
    if (!this.canvas) return;
    this.canvas.removeEventListener("mousedown", this._onDown);
    this.canvas.removeEventListener("mousemove", this._onMove);
    window.removeEventListener("mouseup", this._onUp);

    this.canvas.removeEventListener("touchstart", this._onDown);
    this.canvas.removeEventListener("touchmove", this._onMove);
    window.removeEventListener("touchend", this._onUp);

    this.canvas = null;
  }

  setVisible(v) {
    this.visible = !!v;
    this.requestRender?.();
  }
  isVisible() { return this.visible; }

  setCenter(x, y) {
    this.center.x = x; this.center.y = y;
    this.requestRender?.();
  }
  setRadius(r) {
    this.radius = Math.max(20, r|0);
    this.requestRender?.();
  }
  rotateBy(deg) {
    this.angleOffset = (this.angleOffset + deg + 360) % 360;
    this.requestRender?.();
  }

  render(ctx) {
    if (!this.visible) return;

    // Outer ring
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#000";
    ctx.beginPath();
    ctx.arc(this.center.x, this.center.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Ticks & labels
    this._drawTicks(ctx);

    // Center dot
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(this.center.x, this.center.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // On-canvas rotate buttons
    this._drawCanvasButtons(ctx);

    ctx.restore();
  }

  // ---- Internal: pointer plumbing ------------------------------------------
  _onDown = (evt) => {
    if (!this.visible || !this.canvas) return;
    const pt = this._getPointerPos(evt);
    const hit = this._hitTest(pt);
    this._hit = hit;

    if (hit.onButton) {
      this.pendingRotation = hit.onButton.delta;
      this.dragging = "button";
      evt.preventDefault();
      return;
    }
    if (hit.onEdge) {
      this.dragging = "edge";
      evt.preventDefault();
      return;
    }
    if (hit.onCenter) {
      this.dragging = "center";
      this._dragStart = pt;
      evt.preventDefault();
      return;
    }
  };

  _onMove = (evt) => {
    if (!this.visible || !this.canvas) return;
    if (!this.dragging) return;

    const pt = this._getPointerPos(evt);
    if (this.dragging === "center") {
      const dx = pt.x - this._dragStart.x;
      const dy = pt.y - this._dragStart.y;
      this.center.x += dx; this.center.y += dy;
      this._dragStart = pt;
      this.requestRender?.();
      evt.preventDefault();
      return;
    }
    if (this.dragging === "edge") {
      const r = Math.hypot(pt.x - this.center.x, pt.y - this.center.y);
      this.setRadius(r);
      evt.preventDefault();
      return;
    }
  };

  _onUp = () => {
    if (!this.visible) return;
    // apply pending rotation (click on button)
    if (this.dragging === "button" && this.pendingRotation != null) {
      this.rotateBy(this.pendingRotation);
    }
    this.dragging = null;
    this.pendingRotation = null;
  };

  // ---- Internal: drawing helpers -------------------------------------------
  _drawTicks(ctx) {
    const R = this.radius;
    const cx = this.center.x, cy = this.center.y;

    for (let deg = 0; deg < 360; deg++) {
      const adj = (360 - deg + this.angleOffset) % 360;
      const rad = (adj * Math.PI) / 180;

      // 30° = full line to center, 10° = long, 5° = medium, else short
      const isFull  = deg % 30 === 0;
      const isMajor = !isFull && deg % 10 === 0;
      const isMid   = !isFull && !isMajor && deg % 5 === 0;

      const len = isFull ? R
                : isMajor ? 40
                : isMid   ? 28
                          : 16;

      const x1 = cx + (R - len) * Math.cos(rad);
      const y1 = cy + (R - len) * Math.sin(rad);
      const x2 = cx + R * Math.cos(rad);
      const y2 = cy + R * Math.sin(rad);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = isFull ? "#77DD77" : (isMajor ? "#CB4154" : "#888");
      ctx.lineWidth = isFull ? 2 : (isMajor ? 1.5 : 0.75);
      ctx.stroke();

      if (isMajor) {
        const lx = cx + (R + 12) * Math.cos(rad);
        const ly = cy + (R + 12) * Math.sin(rad);
        ctx.save();
        ctx.fillStyle = "#111";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${deg}`, lx, ly);
        ctx.restore();
      }
    }
  }

  _drawCanvasButtons(ctx) {
    // 4 small rotate buttons around center (±1, ±5)
    this._buttons = [];
    const b = 28; // button size
    const gap = 40;

    const defs = [
      { label: "↺5°", dx: -gap, dy: -gap, delta: -5 },
      { label: "↺1°", dx: -gap, dy:  gap, delta: -1 },
      { label: "↻1°", dx:  gap, dy: -gap, delta:  1 },
      { label: "↻5°", dx:  gap, dy:  gap, delta:  5 },
    ];

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "12px sans-serif";

    defs.forEach(d => {
      const x = this.center.x + d.dx;
      const y = this.center.y + d.dy;

      ctx.beginPath();
      ctx.rect(x - b/2, y - b/2, b, b);
      ctx.fillStyle = "#CB4154";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.fillText(d.label, x, y);

      this._buttons.push({ x, y, w: b, h: b, delta: d.delta });
    });

    ctx.restore();
  }

  // ---- Internal: hit testing & coords --------------------------------------
  _getPointerPos(evt) {
    const rect = this.canvas.getBoundingClientRect();
    const isTouch = evt.touches && evt.touches.length > 0;
    const x = (isTouch ? evt.touches[0].clientX : evt.clientX) - rect.left;
    const y = (isTouch ? evt.touches[0].clientY : evt.clientY) - rect.top;
    return { x: x * this._dpr, y: y * this._dpr };
  }

  _computeDPR() {
    const cssW = this.canvas.clientWidth || this.canvas.width;
    this._dpr = cssW ? this.canvas.width / cssW : 1;
  }

  _hitTest(pt) {
    // buttons first
    for (const btn of this._buttons) {
      const left = btn.x - btn.w/2, right = btn.x + btn.w/2;
      const top  = btn.y - btn.h/2, bottom = btn.y + btn.h/2;
      if (pt.x >= left && pt.x <= right && pt.y >= top && pt.y <= bottom) {
        return { onEdge: false, onCenter: false, onButton: btn };
      }
    }

    // edge (resize)
    const dist = Math.hypot(pt.x - this.center.x, pt.y - this.center.y);
    if (Math.abs(dist - this.radius) <= 10) {
      return { onEdge: true, onCenter: false, onButton: null };
    }

    // center (drag)
    if (dist <= this.radius) {
      return { onEdge: false, onCenter: true, onButton: null };
    }

    return { onEdge: false, onCenter: false, onButton: null };
  }
}
