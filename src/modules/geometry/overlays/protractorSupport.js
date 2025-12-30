import { ProtractorOverlay } from "./ProtractorOverlay";
import { makeProtractorOverlayFromClass } from "./ProtractorOverlayAdapter";

export function createProtractorSupport(opts = {}) {
  const { canvasEl, requestRender, implementation = "overlay", ProtractorClass } = opts;

  const inst =
    implementation === "class" && ProtractorClass
      ? makeProtractorOverlayFromClass({ canvasEl, ProtractorClass, requestRender })
      : wrapOverlayInstance(new ProtractorOverlay());

  const state = { placed: false };

  function placeOnce(x, y, r) {
    if (state.placed) return;
    state.placed = true;
    if (typeof inst.setPosition === "function") inst.setPosition(x, y, r);
    else { inst.cx = x; inst.cy = y; if (typeof r === "number") inst.r = r; }
    // IMPORTANT: no requestRender() here — placeOnce is called *during* render.
  }

  return {
    onPointerDown: (pt, evt) => !!inst.pointerDown?.(pt, evt),
    onPointerMove: (pt, evt) => {
      const handled = !!inst.pointerMove?.(pt, evt);
      if (handled) requestRender?.();
      return handled;
    },
    onPointerUp:   (pt, evt) => inst.pointerUp?.(pt, evt),

    placeOnce,
    draw: (ctx) => {
      if (typeof inst.draw === "function") inst.draw(ctx);
      else if (typeof inst.render === "function") inst.render(ctx);
    },

    toggle:     () => { inst.visible = !getVisible(inst); requestRender?.(); },
    setVisible: (on) => { inst.visible = !!on; requestRender?.(); },

    destroy: () => {},

    instance: inst,
  };
}

function wrapOverlayInstance(o) {
  if (typeof o.setPosition !== "function") {
    o.setPosition = function (x, y, r) { this.cx = x; this.cy = y; if (typeof r === "number") this.r = r; };
  }
  return o;
}
function getVisible(inst) {
  return typeof inst.visible === "function" ? inst.visible() : !!inst.visible;
}
