
import React from "react";

export default function HeaderNav({ active, onChange }) {
  const items = [
    { key: "subtended", label: "Subtended" },
    { key: "cyclic", label: "Cyclic Quad" },
    { key: "altsegment", label: "Alternate Segment" },
  ];
  return (
    <div
      style={{
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 12px",
        background: "#fff",
        boxShadow: "0 1px 6px rgba(0,0,0,.08)",
        position: "sticky",
        top: 0,
        zIndex: 2,
      }}
    >
      <strong>Circle Theorems</strong>
      <div style={{ display: "flex", gap: 6 }}>
        {items.map((it) => (
          <button
            key={it.key}
            onClick={() => onChange(it.key)}
            style={{
              padding: "6px 10px",
              borderRadius: 999,
              border: it.key === active ? 0 : "1px solid #CBD5E1",
              background: it.key === active ? "#2563EB" : "#fff",
              color: it.key === active ? "#fff" : "#0F172A",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}
