// src/modules/geometry/CircleSameSegment.jsx
import React, { useEffect, useState } from "react";
import { API_BASE } from "../../services/apiBase";

export default function CircleSameSegment({ code = "Circle_01" }) {
  const userJson = localStorage.getItem("user");
  const user = userJson ? JSON.parse(userJson) : null;
  const studentId = user?.username || "demo-student";

  const [angle1, setAngle1] = useState("");
  const [angle2, setAngle2] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Load existing draft
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const res = await fetch(
          `${API_BASE}/submissions/by-student?code=${encodeURIComponent(code)}&student=${encodeURIComponent(studentId)}`
        );
        if (res.status === 404) {
          // no draft yet
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const saved = await res.json();
        if (!alive) return;
        const w = saved.workInputs || {};
        if (typeof w.angle1 !== "undefined") setAngle1(String(w.angle1));
        if (typeof w.angle2 !== "undefined") setAngle2(String(w.angle2));
        setNote(saved.analysisText || "");
      } catch (e) {
        if (alive) setError(e.message || "Failed to load saved work");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [code, studentId]);

  const save = async (isFinal) => {
    setSaving(true);
    setError("");

    // robust parse for weird backends (empty/HTML/etc.)
    const parseJsonSafe = async (res) => {
      const text = await res.text();
      if (!text) return null;
      try { return JSON.parse(text); } catch { return { raw: text }; }
    };

    try {
      const body = {
        exerciseCode: code,
        studentId,
        analysisText: note,
        workInputs: { angle1, angle2 },
        isFinal
      };
      const res = await fetch(`${API_BASE}/submissions/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}${errText ? ` – ${errText}` : ""}`);
      }
      const result = await parseJsonSafe(res);
      if (result && Object.prototype.hasOwnProperty.call(result, "ok") && !result.ok) {
        throw new Error(result.error || "Unknown save error");
      }
      alert(isFinal ? "✅ Final submitted!" : "💾 Draft saved!");
    } catch (e) {
      console.error("Save error:", e);
      setError(e.message || "Save failed");
      alert(`❌ Error: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl p-4 space-y-4 border rounded">
      <h2 className="text-lg font-semibold">Circle Theorem — Same Segment</h2>

      {loading ? <div>Loading…</div> : null}
      {error ? <div className="text-red-600 text-sm">⚠️ {error}</div> : null}

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col text-sm">
          ∠ACB (deg)
          <input
            type="number"
            step="0.1"
            value={angle1}
            onChange={(e) => setAngle1(e.target.value)}
            className="border rounded px-2 py-1"
          />
        </label>

        <label className="flex flex-col text-sm">
          ∠ADB (deg)
          <input
            type="number"
            step="0.1"
            value={angle2}
            onChange={(e) => setAngle2(e.target.value)}
            className="border rounded px-2 py-1"
          />
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Your reasoning</label>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full border rounded px-2 py-1"
          placeholder="Explain why the angles should be equal…"
        />
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => save(false)}
          disabled={saving}
          className="px-4 py-2 rounded bg-blue-500 text-white disabled:opacity-60"
        >
          💾 Save Draft
        </button>
        <button
          onClick={() => save(true)}
          disabled={saving}
          className="px-4 py-2 rounded bg-green-600 text-white disabled:opacity-60"
        >
          ✅ Submit Final
        </button>
      </div>
    </div>
  );
}
