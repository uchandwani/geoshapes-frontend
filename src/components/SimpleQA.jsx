import React, { useState, useMemo } from "react";

/**
 * SimpleQA — minimal fallback Q&A panel.
 * Props:
 *  - prompt: string
 *  - rubricKey: string | number
 */
export default function SimpleQA({ prompt, rubricKey }) {
  const [ans, setAns] = useState("");
  const [status, setStatus] = useState(null); // "ok" | "nope" | null

  const normRubric = useMemo(() => (rubricKey ?? "").toString().trim().toLowerCase(), [rubricKey]);

  function check() {
    const a = ans.trim().toLowerCase();
    // numeric tolerance if both numeric
    const numA = Number(a), numR = Number(normRubric);
    if (!Number.isNaN(numA) && !Number.isNaN(numR)) {
      const ok = Math.abs(numA - numR) <= 0.5; // loose tolerance
      setStatus(ok ? "ok" : "nope");
    } else {
      setStatus(a === normRubric ? "ok" : "nope");
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 8, color: "#0F172A" }}>{prompt}</div>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={ans}
          onChange={(e) => setAns(e.target.value)}
          placeholder="Type your answer…"
          style={{ flex: 1, padding: "8px 10px", border: "1px solid #CBD5E1", borderRadius: 8 }}
        />
        <button onClick={check} style={{
          padding: "8px 12px", borderRadius: 8, border: 0, background: "#2563EB", color: "#fff", cursor: "pointer"
        }}>Check</button>
      </div>
      {status === "ok" && <div style={{ marginTop: 8, color: "#16a34a" }}>✔ Correct</div>}
      {status === "nope" && <div style={{ marginTop: 8, color: "#dc2626" }}>✘ Try again</div>}
    </div>
  );
}
