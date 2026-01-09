// TeacherDashboard.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

/**
 * TeacherDashboard — SINGLE SOURCE OF TRUTH
 *
 * Reads:
 *  - teachers_poc(id, class_id, school_id, name)
 *  - students_poc(id, code, name, class_id)
 *  - exercise_attempts_poc(
 *      id, student_id, exercise_id, status, score,
 *      started_at, submitted_at, submitted_answer, answers,
 *      reviewed_at, reviewer_teacher_id, updated_at
 *    )
 *  - exercises_poc(id, code, title, module, topic, difficulty)
 *
 * Writes (teacher decision):
 *  - exercise_attempts_poc.status = "approved" | "rejected"
 *  - reviewed_at, reviewer_teacher_id
 */
export default function TeacherDashboard({ teacherId }) {
  const safeTeacherId = useMemo(() => teacherId ?? null, [teacherId]);

  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState("");

  const [teacher, setTeacher] = useState(null);
  const [classId, setClassId] = useState(null);

  const [tab, setTab] = useState("pending"); // "pending" | "history" | "students"
  const [onlySubmittedInGrid, setOnlySubmittedInGrid] = useState(false);

  const [students, setStudents] = useState([]);
  const [attempts, setAttempts] = useState([]);

  // exercise meta keyed by exercise_id
  const [exerciseMetaById, setExerciseMetaById] = useState({});

  const [busyId, setBusyId] = useState(null);

  const normalizeStatus = (s) => {
    const v = String(s || "").toLowerCase().trim();
    return v || "started";
  };

  const load = useCallback(async () => {
    if (!safeTeacherId) {
      setLoading(false);
      setErrMsg("");
      setTeacher(null);
      setClassId(null);
      setStudents([]);
      setAttempts([]);
      setExerciseMetaById({});
      return;
    }

    setLoading(true);
    setErrMsg("");

    try {
      // 1) teacher -> class_id
      const { data: t, error: tErr } = await supabase
        .from("teachers_poc")
        .select("id, class_id, school_id, name")
        .eq("id", safeTeacherId)
        .maybeSingle();

      if (tErr) throw tErr;

      setTeacher(t || null);
      const cId = t?.class_id ?? null;
      setClassId(cId);

      if (!cId) {
        setStudents([]);
        setAttempts([]);
        setExerciseMetaById({});
        setLoading(false);
        return;
      }

      // 2) students in class
      const { data: st, error: stErr } = await supabase
        .from("students_poc")
        .select("id, code, name, class_id")
        .eq("class_id", cId)
        .order("code", { ascending: true });

      if (stErr) throw stErr;
      setStudents(st || []);

      const studentIds = (st || []).map((x) => x.id).filter(Boolean);
      if (studentIds.length === 0) {
        setAttempts([]);
        setExerciseMetaById({});
        setLoading(false);
        return;
      }

      // 3) attempts for these students (single source of truth)
      const { data: aRows, error: aErr } = await supabase
        .from("exercise_attempts_poc")
        .select(
          "id, student_id, exercise_id, status, score, started_at, submitted_at, submitted_answer, answers, reviewed_at, reviewer_teacher_id, updated_at"
        )
        .in("student_id", studentIds)
        .order("submitted_at", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(5000);

      if (aErr) throw aErr;

      const normalized = (aRows || []).map((r) => ({
        ...r,
        status: normalizeStatus(r.status),
      }));
      setAttempts(normalized);

      // 4) exercise meta (nice labels)
      const exerciseIds = Array.from(
        new Set(normalized.map((r) => r.exercise_id).filter(Boolean))
      );

      if (exerciseIds.length > 0) {
        const { data: ex, error: exErr } = await supabase
          .from("exercises_poc")
          .select("id, code, title, module, topic, difficulty")
          .in("id", exerciseIds);

        if (exErr) throw exErr;

        const map = {};
        (ex || []).forEach((row) => {
          if (row?.id) map[row.id] = row;
        });
        setExerciseMetaById(map);
      } else {
        setExerciseMetaById({});
      }
    } catch (e) {
      console.error("[TeacherDashboard] load error:", e);
      setErrMsg(e?.message || String(e));
      setStudents([]);
      setAttempts([]);
      setExerciseMetaById({});
    } finally {
      setLoading(false);
    }
  }, [safeTeacherId]);

  useEffect(() => {
    load();
  }, [load]);

  const studentById = useMemo(() => {
    const m = new Map();
    (students || []).forEach((s) => m.set(s.id, s));
    return m;
  }, [students]);

  const pendingRows = useMemo(() => {
    return (attempts || [])
      .filter((r) => normalizeStatus(r.status) === "submitted")
      .sort(
        (a, b) =>
          new Date(b.submitted_at || 0).getTime() - new Date(a.submitted_at || 0).getTime()
      );
  }, [attempts]);

  const historyRows = useMemo(() => {
    return (attempts || [])
      .filter((r) => {
        const st = normalizeStatus(r.status);
        return st === "approved" || st === "rejected";
      })
      .sort(
        (a, b) =>
          new Date(b.reviewed_at || b.updated_at || 0).getTime() -
          new Date(a.reviewed_at || a.updated_at || 0).getTime()
      );
  }, [attempts]);

  const exerciseList = useMemo(() => {
    const ids = Array.from(new Set((attempts || []).map((r) => r.exercise_id).filter(Boolean)));
    const list = ids
      .map((id) => ({ id, ...(exerciseMetaById[id] || {}) }))
      .filter((x) => !!x.code)
      .sort((a, b) => String(a.code).localeCompare(String(b.code)));
    return list;
  }, [attempts, exerciseMetaById]);

  const attemptMap = useMemo(() => {
    const m = new Map();
    (attempts || []).forEach((r) => {
      if (!r.student_id || !r.exercise_id) return;
      m.set(`${r.student_id}:${r.exercise_id}`, r);
    });
    return m;
  }, [attempts]);

  const StatusBadge = ({ status }) => {
    const st = normalizeStatus(status);
    const bg =
      st === "submitted"
        ? "#FEF3C7"
        : st === "approved"
        ? "#DCFCE7"
        : st === "rejected"
        ? "#FEE2E2"
        : "#F1F5F9";
    const fg =
      st === "submitted"
        ? "#92400E"
        : st === "approved"
        ? "#166534"
        : st === "rejected"
        ? "#991B1B"
        : "#334155";
    return (
      <span
        style={{
          fontSize: 12,
          padding: "2px 8px",
          borderRadius: 999,
          background: bg,
          color: fg,
        }}
      >
        {st}
      </span>
    );
  };

  const renderAnswer = (row) => {
    const sa = row?.submitted_answer;
    if (sa != null && String(sa).trim() !== "") return String(sa);

    const obj = row?.answers;
    if (obj && typeof obj === "object") {
      try {
        return JSON.stringify(obj);
      } catch {
        return String(obj);
      }
    }
    return "—";
  };

  const approveOrReject = useCallback(
    async ({ attemptId, decision }) => {
      if (!attemptId || !safeTeacherId) return;

      setBusyId(attemptId);
      setErrMsg("");

      try {
        const nowIso = new Date().toISOString();

        const { data: up, error: upErr } = await supabase
          .from("exercise_attempts_poc")
          .update({
            status: decision, // "approved" | "rejected"
            reviewed_at: nowIso,
            reviewer_teacher_id: safeTeacherId,
          })
          .eq("id", attemptId)
          .select(
            "id, student_id, exercise_id, status, score, started_at, submitted_at, submitted_answer, answers, reviewed_at, reviewer_teacher_id, updated_at"
          )
          .maybeSingle();

        if (upErr) throw upErr;

        setAttempts((prev) => {
          const arr = Array.isArray(prev) ? [...prev] : [];
          const idx = arr.findIndex((x) => x.id === attemptId);
          if (idx >= 0) arr[idx] = { ...arr[idx], ...up, status: normalizeStatus(up.status) };
          return arr;
        });
      } catch (e) {
        console.error("[TeacherDashboard] approveOrReject error:", e);
        setErrMsg(e?.message || String(e));
      } finally {
        setBusyId(null);
      }
    },
    [safeTeacherId]
  );

  if (loading) return <div style={{ padding: 16 }}>Loading…</div>;
  if (!safeTeacherId) return <div style={{ padding: 16 }}>Teacher not selected.</div>;

  return (
    <div style={{ padding: 16 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>Teacher Dashboard</h2>
        <button onClick={load} style={{ padding: "6px 10px" }}>
          Refresh
        </button>

        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button
            onClick={() => setTab("pending")}
            style={{
              padding: "6px 10px",
              background: tab === "pending" ? "#0f172a" : "#fff",
              color: tab === "pending" ? "#fff" : "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          >
            Pending approvals
          </button>

          <button
            onClick={() => setTab("history")}
            style={{
              padding: "6px 10px",
              background: tab === "history" ? "#0f172a" : "#fff",
              color: tab === "history" ? "#fff" : "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          >
            History
          </button>

          <button
            onClick={() => setTab("students")}
            style={{
              padding: "6px 10px",
              background: tab === "students" ? "#0f172a" : "#fff",
              color: tab === "students" ? "#fff" : "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          >
            Students
          </button>
        </div>
      </div>

      {errMsg ? (
        <div style={{ marginTop: 10, color: "#b91c1c", fontSize: 12 }}>
          <b>err</b>:{" "}
          <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{errMsg}</span>
        </div>
      ) : null}

      {!classId ? (
        <div style={{ marginTop: 12 }}>No class assigned to this teacher.</div>
      ) : tab === "pending" ? (
        <div style={{ marginTop: 12 }}>
          {pendingRows.length === 0 ? (
            <div>No pending approvals 🎉</div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {pendingRows.map((r) => {
                const s = studentById.get(r.student_id);
                const meta = exerciseMetaById[r.exercise_id] || null;

                return (
                  <div
                    key={r.id}
                    style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 12, background: "#fff" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <div style={{ fontWeight: 700 }}>
                        {s?.name || "Unknown student"}{" "}
                        <span style={{ fontWeight: 400, opacity: 0.7, fontSize: 12 }}>
                          ({s?.code || r.student_id})
                        </span>
                      </div>

                      <StatusBadge status={r.status} />

                      <div style={{ marginLeft: "auto", opacity: 0.7, fontSize: 12 }}>
                        {r.submitted_at ? new Date(r.submitted_at).toLocaleString() : "—"}
                      </div>
                    </div>

                    <div style={{ marginTop: 6, fontSize: 12, opacity: 0.8 }}>
                      <b>{meta?.code || r.exercise_id}</b>
                      {meta?.title ? ` — ${meta.title}` : ""}
                      {meta?.module ? ` (${meta.module}${meta.topic ? ` / ${meta.topic}` : ""})` : ""}
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Student answer</div>
                      <div
                        style={{
                          padding: 10,
                          borderRadius: 10,
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        }}
                      >
                        {renderAnswer(r)}
                      </div>
                    </div>

                    <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                      <button
                        onClick={() => approveOrReject({ attemptId: r.id, decision: "approved" })}
                        disabled={busyId === r.id}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 10,
                          border: 0,
                          background: "#16a34a",
                          color: "#fff",
                          opacity: busyId === r.id ? 0.6 : 1,
                        }}
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => approveOrReject({ attemptId: r.id, decision: "rejected" })}
                        disabled={busyId === r.id}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 10,
                          border: 0,
                          background: "#dc2626",
                          color: "#fff",
                          opacity: busyId === r.id ? 0.6 : 1,
                        }}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === "history" ? (
        <div style={{ marginTop: 12 }}>
          {historyRows.length === 0 ? (
            <div>No history yet.</div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {historyRows.map((r) => {
                const s = studentById.get(r.student_id);
                const meta = exerciseMetaById[r.exercise_id] || null;

                return (
                  <div
                    key={r.id}
                    style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 12, background: "#fff" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <div style={{ fontWeight: 700 }}>
                        {s?.name || "Unknown student"}{" "}
                        <span style={{ fontWeight: 400, opacity: 0.7, fontSize: 12 }}>
                          ({s?.code || r.student_id})
                        </span>
                      </div>

                      <StatusBadge status={r.status} />

                      <div style={{ marginLeft: "auto", opacity: 0.7, fontSize: 12 }}>
                        {r.reviewed_at ? new Date(r.reviewed_at).toLocaleString() : "—"}
                      </div>
                    </div>

                    <div style={{ marginTop: 6, fontSize: 12, opacity: 0.8 }}>
                      <b>{meta?.code || r.exercise_id}</b>
                      {meta?.title ? ` — ${meta.title}` : ""}
                      {meta?.module ? ` (${meta.module}${meta.topic ? ` / ${meta.topic}` : ""})` : ""}
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Student answer</div>
                      <div
                        style={{
                          padding: 10,
                          borderRadius: 10,
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        }}
                      >
                        {renderAnswer(r)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        // Students grid
        <div style={{ marginTop: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
            <input
              type="checkbox"
              checked={onlySubmittedInGrid}
              onChange={(e) => setOnlySubmittedInGrid(e.target.checked)}
            />
            Show only submitted (grid cells)
          </label>

          {students.length === 0 ? (
            <div style={{ marginTop: 12 }}>No students found for this class.</div>
          ) : exerciseList.length === 0 ? (
            <div style={{ marginTop: 12 }}>No attempts found yet.</div>
          ) : (
            <div style={{ overflowX: "auto", marginTop: 12 }}>
              <table border="1" cellPadding="8" style={{ width: "100%", minWidth: 900 }}>
                <thead>
                  <tr>
                    <th style={{ position: "sticky", left: 0, background: "#fff", zIndex: 1 }}>Student</th>
                    {exerciseList.map((ex) => (
                      <th key={ex.id} title={ex.title || ""}>
                        {ex.code}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td style={{ position: "sticky", left: 0, background: "#fff", zIndex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{s.name}</div>
                        <div style={{ fontSize: 12, opacity: 0.7 }}>{s.code}</div>
                      </td>

                      {exerciseList.map((ex) => {
                        const row = attemptMap.get(`${s.id}:${ex.id}`) || null;
                        const st = row ? normalizeStatus(row.status) : "started";

                        if (onlySubmittedInGrid && st !== "submitted") return <td key={`${s.id}:${ex.id}`}>—</td>;

                        return (
                          <td key={`${s.id}:${ex.id}`}>
                            <StatusBadge status={st} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
