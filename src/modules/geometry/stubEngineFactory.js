// apps/frontend/src/modules/geometry/stubEngineFactory.js
export function stubEngineFactory() {
  let canvasEl = null;
  let ctx = null;

  function init({ canvasEl: el, onChange }) {
    canvasEl = el || null;
    if (!canvasEl) {
      console.error("[stubEngine] init(): missing canvasEl");
      return;
    }
    ctx = canvasEl.getContext("2d");
    render();
  }

  function render() {
    if (!ctx || !canvasEl) return;
    const w = canvasEl.width, h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.font = "12px sans-serif";
    ctx.fillText("Stub Engine", 16, 24);
  }

  function updateFromInputs() { render(); }
  function setState() {}
  function destroy() {}

  return { init, render, updateFromInputs, setState, destroy };
}
