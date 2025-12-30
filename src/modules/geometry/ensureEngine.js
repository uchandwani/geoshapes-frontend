// apps/frontend/src/modules/geometry/ensureEngine.js
export function ensureEngineContract(engine) {
  if (typeof engine?.init !== "function") {
    throw new Error("Engine must implement init({ canvasEl, onChange? })");
  }
}
