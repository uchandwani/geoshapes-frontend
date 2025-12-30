import { API_BASE } from './apiBase';

// save submission (shared across modules)
export async function saveSubmission(payload) {
  const res = await fetch(`${API_BASE}/submissions/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  // tolerate non-JSON response bodies
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = { raw: txt }; }
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `HTTP ${res.status}`);
  }
  return data;
}

export async function fetchSubmission(exerciseCode, studentId) {
  const url = `${API_BASE}/submissions/by-student?code=${encodeURIComponent(exerciseCode)}&student=${encodeURIComponent(studentId)}`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchExercise(code) {
  const res = await fetch(`${API_BASE}/exercises/by-code/${encodeURIComponent(code)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
