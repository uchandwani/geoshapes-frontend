export class DividerOverlay {
  constructor({ pivot = {x: 300, y: 300}, span = 120, spreadDeg = 40 } = {}) {
    this.visible = false;
    this.pivot = { ...pivot };
    this.spreadDeg = spreadDeg;
    this.span = span;               // leg length
    this.dragging = null;           // 'pivot' | 'leg1' | 'leg2' | null
    this._prev = null;
  }

  getLegs() {
    const a = (this.spreadDeg * Math.PI) / 180;
    const l1 = { x: this.pivot.x + this.span * Math.cos(Math.PI + a/2),
                 y: this.pivot.y + this.span * Math.sin(Math.PI + a/2) };
    const l2 = { x: this.pivot.x + this.span * Math.cos(-a/2),
                 y: this.pivot.y + this.span * Math.sin(-a/2) };
    return { l1, l2 };
  }

  draw(ctx) {
    const { l1, l2 } = this.getLegs();

    // legs
    ctx.beginPath();
    ctx.moveTo(this.pivot.x, this.pivot.y); ctx.lineTo(l1.x, l1.y);
    ctx.moveTo(this.pivot.x, this.pivot.y); ctx.lineTo(l2.x, l2.y);
    ctx.strokeStyle = "#008080"; ctx.lineWidth = 3; ctx.stroke();

    // pivot
    ctx.beginPath(); ctx.arc(this.pivot.x, this.pivot.y, 8, 0, Math.PI*2);
    ctx.fillStyle = "#008080"; ctx.fill();

    // leg handles
    ctx.beginPath(); ctx.arc(l1.x, l1.y, 7, 0, Math.PI*2); ctx.fillStyle="#666"; ctx.fill();
    ctx.beginPath(); ctx.arc(l2.x, l2.y, 7, 0, Math.PI*2); ctx.fillStyle="#666"; ctx.fill();
  }

  _hit(pt, p, r=10){ return Math.hypot(pt.x-p.x, pt.y-p.y) <= r; }

  pointerDown(pt){
    if (!this.visible) return false;
    const { l1, l2 } = this.getLegs();
    if (this._hit(pt, {x:this.pivot.x,y:this.pivot.y}, 10)){ this.dragging="pivot"; this._prev=pt; return true; }
    if (this._hit(pt, l1, 10)){ this.dragging="leg1"; this._prev=pt; return true; }
    if (this._hit(pt, l2, 10)){ this.dragging="leg2"; this._prev=pt; return true; }
    return false;
  }

  pointerMove(pt){
    if (!this.visible || !this.dragging) return false;
    if (this.dragging === "pivot" && this._prev){
      this.pivot.x += pt.x - this._prev.x; this.pivot.y += pt.y - this._prev.y; this._prev = pt; return true;
    }
    // dragging a leg changes spread angle
    const { l1, l2 } = this.getLegs();
    const target = this.dragging === "leg1" ? l1 : l2;
    const vec = { x: pt.x - this.pivot.x, y: pt.y - this.pivot.y };
    const ang = (Math.atan2(vec.y, vec.x) + 2*Math.PI) % (2*Math.PI);
    const other = this.dragging === "leg1"
      ? Math.atan2(l2.y - this.pivot.y, l2.x - this.pivot.x)
      : Math.atan2(l1.y - this.pivot.y, l1.x - this.pivot.x);

    let d = Math.abs(((ang - other + Math.PI*3) % (Math.PI*2)) - Math.PI);
    d = Math.min(d, Math.PI - 0.05); // keep < 180°
    this.spreadDeg = (d * 180) / Math.PI;
    this.span = Math.max(40, Math.hypot(pt.x - this.pivot.x, pt.y - this.pivot.y));
    return true;
  }

  pointerUp(){ this.dragging=null; this._prev=null; }
}
