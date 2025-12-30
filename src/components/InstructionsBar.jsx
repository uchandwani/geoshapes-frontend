import React from "react";

/** Small scrollable instruction panel.
 * Shows ~2–3 items; scrolls for more.
 */
export default function InstructionsBar({ items = [] }) {
  return (
    <div
      className="instructions-bar"
      style={{
        background: "#F1F5F9",
        border: "1px dashed #CBD5E1",
        borderRadius: 8,
        padding: "6px 8px",
        maxHeight: 96,               // ~2–3 lines visible
        overflowY: "auto",
        color: "#0F172A",
      }}
      aria-label="Instructions"
    >
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
        <span
          aria-hidden
          style={{
            width: 18, height: 18, borderRadius: 999,
            background: "#2563EB", display: "inline-flex",
            alignItems: "center", justifyContent: "center", color: "#fff",
            fontSize: 12, fontWeight: 700
          }}
        >i</span>
        <strong style={{ fontSize: 13 }}>Instructions</strong>
      </div>
      <ol style={{ margin: "0 0 0 18px", padding: 0, display: "grid", gap: 6 }}>
        {items.map((t, i) => (
          <li key={i} style={{ fontSize: 13, lineHeight: 1.25 }}>{t}</li>
        ))}
      </ol>
    </div>
  );
}
