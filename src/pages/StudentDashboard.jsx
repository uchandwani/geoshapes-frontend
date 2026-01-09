// src/pages/StudentDashboard.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";

const readLS = (k) => {
  try {
    const v = window.localStorage.getItem(k);
    return v && String(v).trim() !== "" ? String(v).trim() : null;
  } catch {
    return null;
  }
};

const isUuid = (v) =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

/** Normalize statuses (defensive) */
const normStatus = (s) => (s ? String(s).toLowerCase().trim() : "unknown");

/** Pending review lock: student must not move submitted → in_progress/started */
const isSubmittedPendingReview = (status, reviewedAt) =>
  normStatus(status) === "submitted" && !reviewedAt;

export default function StudentDashboard({ studentId: studentIdProp }) {
  const nav = useNavigate();

  const { user, loading: authLoading, isAdmin, activeRole, activeProfile } = useAuth();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  const isRpcMissing = (err) => {
    if (!err) return false;
    const m = (err.message || "").toLowerCase();
    return (
      err.code === "PGRST202" ||
      m.includes("could not find the function") ||
      (m.includes("function") && m.includes("not found")) ||
      m.includes("schema cache")
    );
  };

  const isMissingTableOrColumn = (err) => {
    if (!err) return false;
    const code = err.code || err?.details?.code;
    if (code === "42P01") return true; // undefined_table
    if (code === "42703") return true; // undefined_column
    const m = (err.message || "").toLowerCase();
    return m.includes("does not exist") || m.includes("undefined");
  };

  // ------------------------------------------------------------
  // Resolve identity (single source of truth)
  // ------------------------------------------------------------
  const safeStudentId = useMemo(() => {
    if (studentIdProp && isUuid(studentIdProp)) return studentIdProp;

    if (isAdmin) {
      const sid = readLS("poc_student_id") || readLS("poc_studentId");
      return sid && isUuid(sid) ? sid : null;
    }

    const sid = activeProfile?.student_id ?? null;
    return sid && isUuid(sid) ? sid : null;
  }, [studentIdProp, isAdmin, activeProfile?.student_id]);

  const safeClassId = useMemo(() => {
    if (isAdmin) {
      const cid = readLS("poc_class_id") || readLS("poc_classId");
      return cid && isUuid(cid) ? cid : null;
    }
    const cid = activeProfile?.class_id ?? null;
    return cid && isUuid(cid) ? cid : null;
  }, [isAdmin, activeProfile?.class_id]);

  const safeSchoolId = useMemo(() => {
    if (isAdmin) {
      const sid = readLS("poc_school_id") || readLS("poc_schoolId");
      return sid && isUuid(sid) ? sid : null;
    }
    const sid = activeProfile?.school_id ?? null;
    return sid && isUuid(sid) ? sid : null;
  }, [isAdmin, activeProfile?.school_id]);

  // ------------------------------------------------------------
  // Role guardrails
  // ------------------------------------------------------------
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setRows([]);
      setLoading(false);
      setMsg("Not logged in. Please login as student.");
      return;
    }

    if (!isAdmin && activeRole === "teacher") {
      nav("/teacher", { replace: true });
      return;
    }

    if (!isAdmin && activeRole === "admin") {
      nav("/circles", { replace: true });
      return;
    }
  }, [authLoading, user, isAdmin, activeRole, nav]);

  // ---------------------- Helpers ----------------------

  const fetchTeacherIdForClass = useCallback(async (classId) => {
    if (!classId || !isUuid(classId)) return null;

    const { data, error } = await supabase
      .from("teachers_poc")
      .select("id, class_id, created_at")
      .eq("class_id", classId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      if (isMissingTableOrColumn(error)) return null;
      throw error;
    }
    return data?.[0]?.id ?? null;
  }, []);

  const loadLatestAttempts = useCallback(
    async ({ exerciseIds = null } = {}) => {
      if (!safeStudentId) return new Map();

      try {
        let q = supabase
          .from("exercise_attempts_poc")
          .select("id, exercise_id, status, score, submitted_at, feedback, started_at, attempt_no")
          .eq("student_id", safeStudentId)
          .order("started_at", { ascending: false })
          .limit(500);

        if (Array.isArray(exerciseIds) && exerciseIds.length > 0) {
          q = q.in("exercise_id", exerciseIds);
        }

        const { data, error } = await q;
        if (error) {
          if (isMissingTableOrColumn(error)) return new Map();
          throw error;
        }

        const latestByExercise = new Map();
        for (const a of data || []) {
          if (a?.exercise_id && !latestByExercise.has(a.exercise_id)) {
            latestByExercise.set(a.exercise_id, a);
          }
        }
        return latestByExercise;
      } catch {
        return new Map();
      }
    },
    [safeStudentId]
  );

  const loadAllExercisesWithAttemptStatus = useCallback(async () => {
    const { data: ex, error: exErr } = await supabase
      .from("exercises_poc")
      .select("id, code, title, module, topic, difficulty")
      .order("module", { ascending: true })
      .order("topic", { ascending: true })
      .order("code", { ascending: true });

    if (exErr) throw exErr;

    const latestByExercise = await loadLatestAttempts();

    return (ex || []).map((e) => {
      const a = latestByExercise.get(e.id);
      return {
        assignment_id: null,
        student_assignment_id: null,

        exercise_id: e.id,
        exercise_code: e.code ?? "",
        exercise_title: e.title ?? "",
        module: e.module ?? "",
        topic: e.topic ?? "",
        difficulty: e.difficulty ?? "",

        attempt_id: a?.id ?? null,
        status: a?.status ?? "not_started",
        score: a?.score ?? 0,
        submitted_at: a?.submitted_at ?? null,
        feedback: a?.feedback ?? null,
      };
    });
  }, [loadLatestAttempts]);

  // Class assignments are CLASS-level. Read by class_id.
  const loadAssignmentsForStudentClass = useCallback(async () => {
    const classId = safeClassId;
    if (!classId) return [];

    const { data: asg, error: asgErr } = await supabase
      .from("exercise_assignments_poc")
      .select(
        `
        id,
        class_id,
        teacher_id,
        exercise_id,
        assigned_at,
        due_at,
        is_active,
        exercise:exercises_poc(
          id,
          code,
          title,
          module,
          topic,
          difficulty
        )
      `
      )
      .eq("class_id", classId)
      .eq("is_active", true)
      .order("assigned_at", { ascending: false });

    if (asgErr) throw asgErr;

    const assignmentIds = (asg || []).map((a) => a.id).filter(Boolean);
    const exerciseIds = (asg || [])
      .map((a) => a.exercise?.id ?? a.exercise_id)
      .filter(Boolean);

    // Optional: per-student progress
    let progressByAssignmentId = new Map();
    if (assignmentIds.length > 0) {
      try {
        const { data: prog, error: progErr } = await supabase
          .from("student_assignment_progress_poc")
          .select("id, assignment_id, status, submitted_at, reviewed_at, review_comment")
          .eq("student_id", safeStudentId)
          .in("assignment_id", assignmentIds);

        if (progErr) {
          if (!isMissingTableOrColumn(progErr)) throw progErr;
        } else {
          (prog || []).forEach((p) => progressByAssignmentId.set(p.assignment_id, p));
        }
      } catch {
        progressByAssignmentId = new Map();
      }
    }

    // Optional: attempts
    const latestByExercise = await loadLatestAttempts({ exerciseIds });

    return (asg || []).map((a) => {
      const exerciseId = a.exercise?.id ?? a.exercise_id;
      const prog = progressByAssignmentId.get(a.id);
      const attempt = latestByExercise.get(exerciseId);

      const status = prog?.status ?? attempt?.status ?? "assigned";

      return {
        assignment_id: a.id,
        student_assignment_id: prog?.id ?? null,

        exercise_id: exerciseId,
        exercise_code: a.exercise?.code ?? "",
        exercise_title: a.exercise?.title ?? "",
        module: a.exercise?.module ?? "",
        topic: a.exercise?.topic ?? "",
        difficulty: a.exercise?.difficulty ?? "",

        attempt_id: attempt?.id ?? null,
        status,
        score: attempt?.score ?? 0,
        submitted_at: prog?.submitted_at ?? attempt?.submitted_at ?? null,
        feedback: prog?.review_comment ?? attempt?.feedback ?? null,
        reviewed_at: prog?.reviewed_at ?? null, // keep for lock logic if needed
      };
    });
  }, [safeClassId, safeStudentId, loadLatestAttempts]);

  // ---------------------- Main loader ----------------------
  const load = useCallback(async () => {
    if (!safeStudentId) {
      setRows([]);
      setLoading(false);

      if (isAdmin) {
        setMsg("Admin mode: select a student (Student Mode) to view assignments.");
      } else {
        setMsg("No student_id resolved for this login. Check user_profiles_poc.student_id.");
      }

      return;
    }

    setLoading(true);
    setMsg("");

    // 1) Optional RPC
    {
      const { data, error } = await supabase.rpc("get_student_exercises_poc", {
        p_student_id: safeStudentId,
      });

      if (!error) {
        setRows(Array.isArray(data) ? data : []);
        setLoading(false);
        return;
      }

      if (!isRpcMissing(error)) console.error("[StudentDashboard] get_student_exercises_poc error:", error);
    }

    // 2) Optional RPC
    {
      const { data, error } = await supabase.rpc("get_student_assignments_poc", {
        p_student_id: safeStudentId,
      });

      if (!error) {
        setRows(Array.isArray(data) ? data : []);
        setLoading(false);
        return;
      }

      if (!isRpcMissing(error)) console.error("[StudentDashboard] get_student_assignments_poc error:", error);
    }

    // 3) Class assignments (your current schema)
    try {
      const mapped = await loadAssignmentsForStudentClass();
      if (mapped.length > 0) {
        setRows(mapped);
        setLoading(false);
        return;
      }
    } catch (e) {
      console.error("[StudentDashboard] class-assignments fallback error:", e);
    }

    // 4) Last fallback: all exercises
    try {
      const merged = await loadAllExercisesWithAttemptStatus();
      setRows(merged);
      setLoading(false);
      return;
    } catch (e) {
      console.error("[StudentDashboard] all-exercises fallback error:", e);
      setRows([]);
      setLoading(false);
    }
  }, [safeStudentId, isAdmin, loadAssignmentsForStudentClass, loadAllExercisesWithAttemptStatus]);

  useEffect(() => {
    if (authLoading) return;
    load();
  }, [authLoading, load]);

  // ---------------------- Progress marker (monotonic for submitted pending review) ----------------------
  const ensureProgressInProgress = useCallback(
    async ({ assignmentId }) => {
      if (!assignmentId || !safeStudentId) return null;

      // 0) Read existing progress first. If already submitted (and not reviewed), DO NOT downgrade.
      let existing = null;
      try {
        const r1 = await supabase
          .from("student_assignment_progress_poc")
          .select("id,status,reviewed_at")
          .eq("assignment_id", assignmentId)
          .eq("student_id", safeStudentId)
          .maybeSingle();

        if (r1?.error) {
          if (!isMissingTableOrColumn(r1.error)) {
            // reviewed_at might not exist → retry with id,status only
            const r2 = await supabase
              .from("student_assignment_progress_poc")
              .select("id,status")
              .eq("assignment_id", assignmentId)
              .eq("student_id", safeStudentId)
              .maybeSingle();
            if (r2?.error) {
              if (!isMissingTableOrColumn(r2.error)) throw r2.error;
            } else {
              existing = r2.data || null;
            }
          }
        } else {
          existing = r1.data || null;
        }
      } catch (e) {
        console.error("[StudentDashboard] ensureProgressInProgress pre-read error:", e);
      }

      if (existing && isSubmittedPendingReview(existing.status, existing.reviewed_at)) {
        // ✅ lock: never allow submitted → in_progress by student navigation
        return existing;
      }

      const payloadWithStarted = {
        assignment_id: assignmentId,
        student_id: safeStudentId,
        status: "in_progress",
        started_at: new Date().toISOString(),
      };

      try {
        const res = await supabase
          .from("student_assignment_progress_poc")
          .upsert(payloadWithStarted, { onConflict: "assignment_id,student_id" })
          .select("id,status,reviewed_at")
          .maybeSingle();

        if (res.error) {
          if (isMissingTableOrColumn(res.error)) return null;

          // started_at missing → retry without it
          const res2 = await supabase
            .from("student_assignment_progress_poc")
            .upsert(
              { assignment_id: assignmentId, student_id: safeStudentId, status: "in_progress" },
              { onConflict: "assignment_id,student_id" }
            )
            .select("id,status,reviewed_at")
            .maybeSingle();

          if (res2.error) {
            if (isMissingTableOrColumn(res2.error)) return null;
            throw res2.error;
          }

          // extra safety: if DB returned submitted pending review, keep it
          if (res2.data && isSubmittedPendingReview(res2.data.status, res2.data.reviewed_at)) return res2.data;
          return res2.data || null;
        }

        if (res.data && isSubmittedPendingReview(res.data.status, res.data.reviewed_at)) return res.data;
        return res.data || null;
      } catch (e) {
        console.error("[StudentDashboard] ensureProgressInProgress error:", e);
        return null;
      }
    },
    [safeStudentId]
  );

  // ---------------------- Create attempt (direct insert) ----------------------
  const createAttemptDirect = useCallback(
    async ({ exerciseId }) => {
      if (!safeStudentId || !exerciseId) return null;

      const classId = safeClassId;
      const schoolId = safeSchoolId;

      if (!schoolId || !classId) {
        console.warn("[StudentDashboard] Missing school/class for attempt insert:", {
          schoolId,
          classId,
          safeStudentId,
        });
        return null;
      }

      const teacherId = await fetchTeacherIdForClass(classId); // may be null

      // compute next attempt_no
      let nextNo = 1;
      try {
        const { data: prev, error: prevErr } = await supabase
          .from("exercise_attempts_poc")
          .select("attempt_no")
          .eq("student_id", safeStudentId)
          .eq("exercise_id", exerciseId)
          .order("attempt_no", { ascending: false })
          .limit(1);

        if (!prevErr) {
          const last = prev?.[0]?.attempt_no;
          if (typeof last === "number" && last >= 1) nextNo = last + 1;
        }
      } catch {
        nextNo = 1;
      }

      const attemptPayload = {
        school_id: schoolId,
        class_id: classId,
        teacher_id: teacherId,
        student_id: safeStudentId,
        exercise_id: exerciseId,
        attempt_no: nextNo,
        answers: {},
        score: 0,
        status: "started",
        started_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("exercise_attempts_poc")
        .insert(attemptPayload)
        .select("id")
        .maybeSingle();

      if (error) {
        if (isMissingTableOrColumn(error)) return null;
        throw error;
      }

      return data || null;
    },
    [safeStudentId, safeClassId, safeSchoolId, fetchTeacherIdForClass]
  );

  const startAttempt = useCallback(
    async (row) => {
      const currentStatus = normStatus(row?.status);

      // ✅ Hard lock: submitted pending review should not “continue/start” and should not trigger any start/upsert logic.
      if (currentStatus === "submitted") {
        setMsg("Submitted — waiting for teacher review. This exercise is read-only until reviewed.");
        return;
      }

      // 🔒 prevent /attempt/undefined
      if (row?.attempt_id && isUuid(row.attempt_id)) {
        nav(`/student/attempt/${row.attempt_id}`);
        return;
      }

      const exerciseId = row?.exercise_id;
      const assignmentId = row?.assignment_id ?? null;
      if (!safeStudentId || !exerciseId) return;

      setMsg("");

      // mark progress (optional) — now monotonic for submitted pending review
      if (assignmentId) await ensureProgressInProgress({ assignmentId });

      // try RPC first
      const { data, error } = await supabase.rpc("start_exercise_attempt_poc", {
        p_student_id: safeStudentId,
        p_exercise_id: exerciseId,
      });

      if (!error) {
        const attempt = Array.isArray(data) ? data?.[0] : data;
        const attemptId = attempt?.attempt_id || attempt?.id;
        if (attemptId && isUuid(attemptId)) {
          nav(`/student/attempt/${attemptId}`);
          return;
        }
      } else {
        if (!isRpcMissing(error)) console.error("[StudentDashboard] start_exercise_attempt_poc error:", error);
      }

      // fallback: direct insert
      try {
        const created = await createAttemptDirect({ exerciseId });
        const attemptId = created?.id;
        if (attemptId && isUuid(attemptId)) {
          nav(`/student/attempt/${attemptId}`);
          return;
        }
      } catch (e) {
        console.error("[StudentDashboard] createAttemptDirect error:", e);
      }

      setMsg("Could not start attempt. Check console + DB constraints.");
    },
    [safeStudentId, nav, ensureProgressInProgress, createAttemptDirect]
  );

  // ---------------------- UI helpers ----------------------
  const statusLabel = (s) => (s ? String(s).toLowerCase() : "unknown");

  const buttonLabel = (s) => {
    const v = statusLabel(s);
    if (v === "not_started" || v === "assigned") return "Start";
    if (v === "approved") return "Redo";
    if (v === "submitted") return "Submitted";
    return "Continue";
  };

  // ---------------------- Render ----------------------
  if (authLoading) return <div style={{ padding: 16 }}>Loading user…</div>;

  if (!user) {
    return (
      <div style={{ padding: 16 }}>
        <h2 style={{ marginTop: 0 }}>Student Dashboard</h2>
        <div style={{ marginTop: 8 }}>{msg || "Not logged in. Please login as student."}</div>
        <button style={{ marginTop: 12 }} onClick={() => nav("/login")}>
          Go to Login
        </button>
      </div>
    );
  }

  if (!isAdmin && activeRole !== "student") {
    return <div style={{ padding: 16 }}>Redirecting…</div>;
  }

  if (loading) return <div style={{ padding: 16 }}>Loading exercises…</div>;

  const hasAny = rows.length > 0;

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <h2 style={{ margin: 0 }}>Exercises</h2>
        <button onClick={load} style={{ padding: "6px 10px" }}>
          Refresh
        </button>
        <span style={{ fontSize: 12, opacity: 0.8 }}>
          student_id: {safeStudentId ? `${safeStudentId.slice(0, 8)}…` : "—"}
        </span>
        <span style={{ fontSize: 12, opacity: 0.7 }}>
          class_id: {safeClassId ? `${safeClassId.slice(0, 8)}…` : "—"}
        </span>
      </div>

      {msg ? (
        <div
          style={{
            marginTop: 10,
            background: "#FEF3C7",
            border: "1px solid #F59E0B",
            padding: 10,
            borderRadius: 6,
          }}
        >
          {msg}
        </div>
      ) : null}

      {!hasAny ? (
        <div style={{ marginTop: 12 }}>No exercises found.</div>
      ) : (
        <table border="1" cellPadding="8" style={{ width: "100%", marginTop: 12 }}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Title</th>
              <th>Module</th>
              <th>Topic</th>
              <th>Difficulty</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>

          <tbody>
            {rows.map((r) => {
              const key = `${r.exercise_id || "x"}:${r.assignment_id || "na"}`;
              const status = statusLabel(r.status);
              const locked = status === "submitted";

              return (
                <tr key={key}>
                  <td>{r.exercise_code}</td>
                  <td>{r.exercise_title}</td>
                  <td>{r.module}</td>
                  <td>{r.topic}</td>
                  <td>{r.difficulty}</td>
                  <td>{status}</td>
                  <td>
                    <button onClick={() => startAttempt(r)} disabled={locked}>
                      {buttonLabel(status)}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
