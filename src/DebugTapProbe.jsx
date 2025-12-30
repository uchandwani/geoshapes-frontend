// DebugTapProbe.jsx (put anywhere in src and import it)
import { useEffect } from "react";

export default function DebugTapProbe() {
  useEffect(() => {
    const log = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      console.log("[tap] target:", e.target, "topmost:", el);
    };
    window.addEventListener("pointerdown", log, { capture: true });
    return () => window.removeEventListener("pointerdown", log, true);
  }, []);
  return null;
}
