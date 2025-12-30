// src/shared/useSubmission.js
export function useSubmission(exerciseCode, studentId) {
  const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

  const load = async () => {
    const url = `${API_BASE}/submissions/by-student?code=${encodeURIComponent(exerciseCode)}&student=${encodeURIComponent(studentId)}`;
    const res = await fetch(url);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Load failed: HTTP ${res.status}`);
    return res.json();
  };

  const save = async ({ isFinal = false, analysisText = "", workInputs = {}, tableInputs = [], summaryStats = {} }) => {
    const res = await fetch(`${API_BASE}/submissions/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseCode,
        studentId,
        isFinal,
        analysisText,
        workInputs,
        tableInputs,
        summaryStats,
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => "");
      throw new Error(`Save failed: HTTP ${res.status}${msg ? ` – ${msg}` : ""}`);
    }
    return res.json().catch(() => ({}));
  };

  return { load, save };
}
