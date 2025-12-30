export class OverlayManager {
  constructor() { this._map = new Map(); this._active = null; }
  register(name, overlay) { this._map.set(name, overlay); return overlay; }
  get(name) { return this._map.get(name); }
  toggle(name) { const ov = this._map.get(name); if (ov) ov.visible = !ov.visible; }
  draw(ctx) { for (const [, ov] of this._map) if (ov.visible && ov.draw) ov.draw(ctx); }
  pointerDown(pt, evt) {
    for (const [, ov] of this._map) {
      if (ov.visible && ov.pointerDown?.(pt, evt)) { this._active = ov; return true; }
    }
    return false;
  }
  pointerMove(pt, evt) { return !!(this._active?.visible && this._active.pointerMove?.(pt, evt)); }
  pointerUp(pt, evt) { if (this._active?.pointerUp) this._active.pointerUp(pt, evt); this._active = null; }
}

/**
 * Creates an overlay around a Protractor class instance.
 * IMPORTANT: requestRender is throttled via requestAnimationFrame to prevent
 * recursive renders during initial placement or drags.
 */
export function makeProtractorOverlayFromClass({ canvasEl, ProtractorClass, requestRender }) {
  const inst = new ProtractorClass();

  let raf = null;
  const scheduleRender = () => {
    if (raf != null) return;
    raf = window.requestAnimationFrame(() => {
      raf = null;
      requestRender?.();
    });
  };

  inst.attach?.({ canvas: canvasEl, requestRender: scheduleRender });

  const overlay = {
    visible: false,

    // used by engines to park/move/resize the tool
    setPosition(x, y, r) {
      inst.setCenter?.(x, y);
      inst.setRadius?.(r);
      scheduleRender();
    },

    draw(ctx) { inst.render?.(ctx); },

    // give the overlay first crack at pointer events; only claim them if dragging started
    pointerDown(_pt, evt) {
      const was = inst.dragging;
      inst._onDown?.(evt);
      return !!inst.dragging || inst.dragging !== was;
    },
    pointerMove(_pt, evt) {
      if (!inst.dragging) return false;
      inst._onMove?.(evt);
      return true;
    },
    pointerUp(_pt, evt) {
      inst._onUp?.(evt);
      return true;
    },
  };

  return overlay;
}
