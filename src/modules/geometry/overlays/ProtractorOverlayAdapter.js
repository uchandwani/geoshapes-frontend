// Factory that wraps a Protractor class as a simple overlay.
// Works with either "render(ctx)+attach(...)" or "draw(ctx)+handleMouseDown/Up" styles.
export function makeProtractorOverlayFromClass({
  canvasEl,
  ProtractorClass,
  center = { x: 0, y: 0 },
  radius = 120,
  requestRender, // << pass-through so classes that support it can use it
}) {
  if (!ProtractorClass) throw new Error("ProtractorClass is required");

  // Try constructing with (center, radius); fall back to no-arg constructor.
  let p;
  try {
    p = new ProtractorClass(center, radius);
  } catch {
    p = new ProtractorClass();
    // best-effort defaults
    if (p.center) { p.center.x = center.x; p.center.y = center.y; }
    if ("radius" in p) p.radius = radius;
  }

  // If this class expects an attach() call, give it the canvas + requestRender.
  const usesInternalDOM = typeof p.attach === "function";
  if (usesInternalDOM) {
    try { p.attach({ canvas: canvasEl, requestRender }); } catch {}
  }

  // Helpers to set position/rotation regardless of API flavor.
  function setPosition(x, y, r) {
    if (typeof p.setCenter === "function") {
      p.setCenter(x, y);
    } else if (p.center) {
      p.center.x = x; p.center.y = y;
    } else {
      p.cx = x; p.cy = y;
    }
    if (typeof r === "number") {
      if (typeof p.setRadius === "function") p.setRadius(r);
      else if ("radius" in p) p.radius = r;
      else p.r = r;
    }
  }
  function setRotation(deg) {
    if (typeof p.setRotation === "function") p.setRotation(deg);
    else if (typeof p.rotateBy === "function") {
      const prev = p.angleOffset || 0;
      p.rotateBy(deg - prev);
      p.angleOffset = deg;
    } else if ("angleOffset" in p) {
      p.angleOffset = deg;
    }
  }

  // Pointer piping: if the class self-handles DOM (via attach), we no-op.
  function pointerDown(pt, evt) {
    if (usesInternalDOM) return false;
    if (typeof p.handleMouseDown === "function") {
      p.handleMouseDown(pt.x, pt.y, !!evt?.shiftKey);
      return true;
    }
    return false;
  }
  function pointerMove(pt /*, evt*/) {
    if (usesInternalDOM) return false;
    // Support the "draggingEdge/draggingCenter/pendingRotation" pattern if present
    let handled = false;
    if (p.draggingEdge && typeof p.resize === "function") {
      p.resize(pt.x, pt.y); handled = true;
    } else if (p.draggingCenter && typeof p.drag === "function") {
      const dx = pt.x - (p._lastX ?? pt.x);
      const dy = pt.y - (p._lastY ?? pt.y);
      p.drag(dx, dy, []); handled = true;
    }
    p._lastX = pt.x; p._lastY = pt.y;
    return handled;
  }
  function pointerUp() {
    if (usesInternalDOM) return;
    if (typeof p.handleMouseUp === "function") p.handleMouseUp();
  }

  // Draw with whichever method the class exposes.
  function draw(ctx) {
    if (typeof p.draw === "function") p.draw(ctx);
    else if (typeof p.render === "function") p.render(ctx);
  }

  // Visibility unification.
  function setVisible(v) {
    if (typeof p.setVisible === "function") p.setVisible(!!v);
    else p.visible = !!v;
    requestRender?.();
  }
  function getVisible() {
    return typeof p.isVisible === "function" ? p.isVisible() : !!p.visible;
  }

  return {
    name: "protractor",
    _autoInit: false,
    setPosition,
    setRotation,
    pointerDown,
    pointerMove,
    pointerUp,
    draw,
    set visible(v) { setVisible(v); },
    get visible()  { return getVisible(); },
  };
}
