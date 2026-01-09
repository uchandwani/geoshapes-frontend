// src/teacher/TeacherPendingApprovals.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

/**
 * TeacherPendingApprovals (POC)
 *
 * SINGLE SOURCE: public.exercise_attempts_poc
 *
 * Key behavior:
 * - Pending approvals = status='submitted' AND (reviewed_at is null OR submitted_at > reviewed_at)
 *   (supports resubmissions after teacher send-back)
 *
 * Tables assumed (best-effort / optional columns):
 * - teachers_poc: id, code, name, class_id, school_id
 * - students_poc: id, code, name, class_id
 * - exercises_poc: id, code, title, module, topic, difficulty
 * - exercise_attempts_poc:
 *      id, student_id, class_id?, exercise_id,
 *      status, submitted_at, reviewed_at,
 *      submitted_answer, answers, score,
 *      reviewer_teacher_id?, review_action?, feedback?
 */

const norm = (s) => String(s || "").toLowerCase().trim();
const normalizeStatus = (s) => norm(s) || "started";

const needsReviewNow = (row) => {
  const st = normalizeStatus(row?.status);
  if (st !== "submitted") return false;
  if (!row?.reviewed_at) return true;
  if (!row?.submitted_at) return true;
  return new Date(row.submitted_at).getTime() > new Date(row.reviewed_at).getTime();
};

function isMissingColErr(e) {
  const msg = String(e?.message || "");
  return msg.includes("column") && msg.includes("does not exist");
}

function StatusBadge({ status }) {
  const st = normalizeStatus(status);
  const bg =
    st === "submitted"
      ? "#FEF3C7"
      : st === "approved"
      ? "#DCFCE7"
      : st === "needs_changes"
      ? "#FEE2E2"
      : "#F1F5F9";
  const fg =
    st === "submitted"
      ? "#92400E"
      : st === "approved"
      ? "#166534"
      : st === "needs_changes"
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
}

export default function TeacherPendingApprovals({ teacherCtx }) {
  const teacherId = useMemo(
    () => teacherCtx?.teacher_id || teacherCtx?.id || null,
    [teacherCtx]
  );

  const teacherCode = useMemo(
    () => teacherCtx?.code || teacherCtx?.teacher_code || null,
    [teacherCtx]
  );

  const [resolvedTeacher, setResolvedTeacher] = useState(null);
  const classId = resolvedTeacher?.class_id || teacherCtx?.class_id || null;

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [students, setStudents] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [exerciseById, setExerciseById] = useState({});
  const [busyId, setBusyId] = useState(null);

  // Resolve teacher row so we always have class_id
  useEffect(() => {
    let cancelled = false;

    async function resolveTeacher() {
      setErr("");

      if (teacherCtx?.class_id) {
        setResolvedTeacher(teacherCtx);
        return;
      }

      if (!teacherCode && !teacherId) {
        setResolvedTeacher(null);
        return;
      }

      try {
        let q = supabase.from("teachers_poc").select("id, code, name, class_id, school_id");
        if (teacherCode) q = q.eq("code", teacherCode);
        else q = q.eq("id", teacherId);

        const { data, error } = await q.maybeSingle();
        if (error) throw error;
        if (!cancelled) setResolvedTeacher(data || null);
      } catch (e) {
        console.error("[TeacherPendingApprovals] resolveTeacher error:", e);
        if (!cancelled) {
          setResolvedTeacher(null);
          setErr(e?.message || String(e));
        }
      }
    }

    resolveTeacher();
    return () => {
      cancelled = true;
    };
  }, [teacherCtx, teacherCode, teacherId]);

  const studentById = useMemo(() => {
    const m = new Map();
    (students || []).forEach((s) => m.set(s.id, s));
    return m;
  }, [students]);

  const pending = useMemo(() => {
    return (attempts || [])
      .filter(needsReviewNow)
      .sort(
        (a, b) =>
          new Date(b.submitted_at || 0).getTime() - new Date(a.submitted_at || 0).getTime()
      );
  }, [attempts]);

  const history = useMemo(() => {
    return (attempts || [])
      .filter((a) => {
        const st = normalizeStatus(a.status);
        return st === "approved" || st === "needs_changes";
      })
      .sort(
        (a, b) =>
          new Date(b.reviewed_at || b.submitted_at || 0).getTime() -
          new Date(a.reviewed_at || a.submitted_at || 0).getTime()
      );
  }, [attempts]);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");

    try {
      if (!classId) {
        setStudents([]);
        setAttempts([]);
        setExerciseById({});
        setLoading(false);
        return;
      }

      // Always load students (for display)
      const { data: st, error: stErr } = await supabase
        .from("students_poc")
        .select("id, code, name, class_id")
        .eq("class_id", classId)
        .order("code", { ascending: true });

      if (stErr) throw stErr;
      const stRows = st || [];
      setStudents(stRows);

      // Try: load attempts by class_id (best & simplest if column exists)
      let atRows = [];
      try {
        const { data: at, error: atErr } = await supabase
          .from("exercise_attempts_poc")
          .select(
            [
              "id",
              "student_id",
              "class_id",
              "exercise_id",
              "status",
              "score",
              "started_at",
              "submitted_at",
              "reviewed_at",
              "submitted_answer",
              "answers",
              "feedback",
            ].join(",")
          )
          .eq("class_id", classId)
          .order("submitted_at", { ascending: false, nullsFirst: false })
          .order("started_at", { ascending: false, nullsFirst: false })
          .limit(5000);

        if (atErr) throw atErr;
        atRows = at || [];
      } catch (e) {
        // Fallback: if class_id column doesn't exist or query fails, fetch by student_ids
        if (!isMissingColErr(e)) {
          console.warn("[TeacherPendingApprovals] class_id query failed, falling back:", e);
        }

        const studentIds = stRows.map((s) => s.id).filter(Boolean);
        if (!studentIds.length) {
          setAttempts([]);
          setExerciseById({});
          setLoading(false);
          return;
        }

        const { data: at2, error: at2Err } = await supabase
          .from("exercise_attempts_poc")
          .select(
            [
              "id",
              "student_id",
              "exercise_id",
              "status",
              "score",
              "started_at",
              "submitted_at",
              "reviewed_at",
              "submitted_answer",
              "answers",
              "feedback",
            ].join(",")
          )
          .in("student_id", studentIds)
          .order("submitted_at", { ascending: false, nullsFirst: false })
          .order("started_at", { ascending: false, nullsFirst: false })
          .limit(5000);

        if (at2Err) throw at2Err;
        atRows = at2 || [];
      }

      const normalized = (atRows || []).map((r) => ({
        ...r,
        status: normalizeStatus(r.status),
      }));
      setAttempts(normalized);

      // Exercise meta
      const exIds = Array.from(new Set(normalized.map((r) => r.exercise_id).filter(Boolean)));
      if (!exIds.length) {
        setExerciseById({});
        setLoading(false);
        return;
      }

      const { data: ex, error: exErr } = await supabase
        .from("exercises_poc")
        .select("id, code, title, module, topic, difficulty")
        .in("id", exIds);

      if (exErr) {
        console.warn("[TeacherPendingApprovals] exercises_poc meta load failed:", exErr);
        setExerciseById({});
      } else {
        const map = {};
        (ex || []).forEach((row) => {
          if (row?.id) map[row.id] = row;
        });
        setExerciseById(map);
      }
    } catch (e) {
      console.error("[TeacherPendingApprovals] load error:", e);
      setErr(e?.message || String(e));
      setStudents([]);
      setAttempts([]);
      setExerciseById({});
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = useCallback(
    async (attemptId, decision) => {
      if (!attemptId) return;
      setBusyId(attemptId);
      setErr("");

      try {
        const nowIso = new Date().toISOString();

        // Preferred patch (if columns exist)
        const patch = {
          status: decision, // "approved" | "needs_changes"
          reviewed_at: nowIso,
          reviewer_teacher_id: teacherId,
          review_action: decision === "approved" ? "approved" : "sent_back",
        };

        let upData = null;

        const { data, error } = await supabase
          .from("exercise_attempts_poc")
          .update(patch)
          .eq("id", attemptId)
          .select(
            [
              "id",
              "student_id",
              "exercise_id",
              "status",
              "score",
              "started_at",
              "submitted_at",
              "reviewed_at",
              "submitted_answer",
              "answers",
              "feedback",
            ].join(",")
          )
          .maybeSingle();

        if (!error) {
          upData = data;
        } else {
          // fallback: status-only
          if (!isMissingColErr(error)) throw error;

          const { data: d2, error: e2 } = await supabase
            .from("exercise_attempts_poc")
            .update({ status: decision })
            .eq("id", attemptId)
            .select(
              [
                "id",
                "student_id",
                "exercise_id",
                "status",
                "score",
                "started_at",
                "submitted_at",
                "reviewed_at",
                "submitted_answer",
                "answers",
                "feedback",
              ].join(",")
            )
            .maybeSingle();

          if (e2) throw e2;
          upData = d2;
        }

        // Update local state
        setAttempts((prev) => {
          const arr = Array.isArray(prev) ? [...prev] : [];
          const idx = arr.findIndex((x) => x.id === attemptId);
          if (idx >= 0) {
            arr[idx] = {
              ...arr[idx],
              ...(upData || {}),
              status: normalizeStatus((upData || {}).status || decision),
            };
          }
          return arr;
        });
      } catch (e) {
        console.error("[TeacherPendingApprovals] decide error:", e);
        setErr(e?.message || String(e));
      } finally {
        setBusyId(null);
      }
    },
    [teacherId]
  );

  if (loading) return <div style={{ padding: 16 }}>Loading…</div>;

  const debugLine = `teacherId=${teacherId || "—"} | teacherCode=${teacherCode || "—"} | classId=${
    classId ? `${String(classId).slice(0, 8)}…` : "—"
  } | pending=${pending.length} | history=${history.length}`;

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>Pending approvals</h2>
        <button onClick={load} style={{ padding: "6px 10px" }}>
          Refresh
        </button>
        <div style={{ marginLeft: "auto", fontSize: 12, opacity: 0.7 }}>
          Class: {classId ? `${String(classId).slice(0, 8)}…` : "—"}
        </div>
      </div>

      <div style={{ marginTop: 6, fontSize: 11, opacity: 0.6, fontFamily: "ui-monospace, Menlo, monospace" }}>
        {debugLine}
      </div>

      {err ? (
        <div style={{ marginTop: 10, color: "#b91c1c", fontSize: 12 }}>
          <b>err</b>:{" "}
          <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{err}</span>
        </div>
      ) : null}

      {!classId ? (
        <div style={{ marginTop: 12 }}>
          Teacher has no class in context. Ensure teacherCtx includes <b>class_id</b>, or set{" "}
          <b>teacherCtx.code</b> (e.g., <b>T1</b>) so we can resolve it.
        </div>
      ) : pending.length === 0 ? (
        <div style={{ marginTop: 12 }}>No pending approvals 🎉</div>
      ) : (
        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
          {pending.map((a) => {
            const s = studentById.get(a.student_id);
            const ex = exerciseById[a.exercise_id] || null;

            const answerText =
              a.submitted_answer != null && String(a.submitted_answer).trim() !== ""
                ? String(a.submitted_answer)
                : a.answers
                ? JSON.stringify(a.answers)
                : "—";

            return (
              <div
                key={a.id}
                style={{
                  border: "1px solid #IRR: 1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: 12,
                  background: "#fff",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ fontWeight: 700 }}>
                    {s?.name || "Unknown student"}{" "}
                    <span style={{ fontWeight: 400, opacity: 0.7, fontSize: 12 }}>
                      ({s?.code || a.student_id})
                    </span>
                  </div>

                  <StatusBadge status={a.status} />

                  <div style={{ marginLeft: "auto", opacity: 0.7, fontSize: 12 }}>
                    {a.submitted_at ? new Date(a.submitted_at).toLocaleString() : "—"}
                  </div>
                </div>

                <div style={{ marginTop: 6, fontSize: 12, opacity: 0.85 }}>
                  <b>{ex?.code || a.exercise_id}</b>
                  {ex?.title ? ` — ${ex.title}` : ""}
                  {ex?.module ? ` (${ex.module}${ex.topic ? ` / ${ex.topic}` : ""})` : ""}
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
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    {answerText}
                  </div>
                </div>

                <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                  <button
                    onClick={() => decide(a.id, "approved")}
                    disabled={busyId === a.id}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: 0,
                      background: "#16a34a",
                      color: "#fff",
                      opacity: busyId === a.id ? 0.6 : 1,
                      cursor: busyId === a.id ? "not-allowed" : "pointer",
                    }}
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => decide(a.id, "needs_changes")}
                    disabled={busyId === a.id}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: 0,
                      background: "#dc2626",
                      color: "#fff",
                      opacity: busyId === a.id ? 0.6 : 1,
                      cursor: busyId === a.id ? "not-allowed" : "pointer",
                    }}
                  >
                    Needs changes
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {history.length > 0 ? (
        <div style={{ marginTop: 18, fontSize: 12, opacity: 0.7 }}>
          History count: {history.length}
        </div>
      ) : null}
    </div>
  );
}
