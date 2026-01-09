// src/poc/supabaseWorkflow.js
import { supabase } from "../lib/supabaseClient";

/* ============================================================
   High-level contract (finalized flow)
   - Module-based discovery (no assignments required)
   - Single row per (student_id, class_id, exercise_id) in exercise_attempts_poc
   - Student actions:
       1) touchStarted()   -> ensures row exists; never downgrades submitted/approved/needs_changes
       2) saveDraftAttempt() (explicit button) -> status=in_progress, saves answers/payload
       3) submitAttempt()  -> status=submitted, submitted_at=now, attempt_no += 1
   - Teacher actions:
       4) approveAttempt()  -> status=approved (locks)
       5) sendBackAttempt() -> status=needs_changes + increments sent_back_count
   - Teacher queue "needs review now":
       status=submitted AND (reviewed_at is null OR submitted_at > reviewed_at)
   ============================================================ */

/* ---------- small browser helpers (safe in Vite) ---------- */
function resolveClassIdFallback() {
  try {
    if (typeof window === "undefined") return null;
    const url = new URL(window.location.href);

    const qs =
      url.searchParams.get("classId") ||
      url.searchParams.get("class_id") ||
      url.searchParams.get("classid");

    const ls =
      localStorage.getItem("poc_class_id") ||
      localStorage.getItem("poc_classId") ||
      null;

    return qs || ls || null;
  } catch {
    return null;
  }
}

function persistClassId(classId) {
  try {
    if (typeof window === "undefined") return;
    if (!classId) return;
    localStorage.setItem("poc_class_id", String(classId));
    localStorage.setItem("poc_classId", String(classId));
  } catch {
    /* ignore */
  }
}

/* ---------- JSON coercion helpers (avoid double-encoding) ---------- */
function tryParseJson(v) {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t) return null;

  // handle common "double encoded" case: "\"{...}\""
  try {
    const once = JSON.parse(t);
    if (typeof once === "string") {
      try {
        return JSON.parse(once);
      } catch {
        return once;
      }
    }
    return once;
  } catch {
    /* ignore */
  }

  // handle raw "{...}" string
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      return JSON.parse(t);
    } catch {
      /* ignore */
    }
  }
  return null;
}

function coerceJsonValue(v) {
  if (v == null) return null;
  if (typeof v === "string") return tryParseJson(v) ?? v;
  return v; // object/array already
}

/* ---------- status helpers ---------- */
const normStatus = (s) => (s ? String(s).toLowerCase().trim() : "");
const isLocked = (s) => normStatus(s) === "approved";
const isSubmitted = (s) => normStatus(s) === "submitted";
const isNeedsChanges = (s) => normStatus(s) === "needs_changes";

// Needs review now: new submission OR resubmission after last teacher action
export const needsReviewNow = (row) =>
  normStatus(row?.status) === "submitted" &&
  (!row?.reviewed_at || (row?.submitted_at && row.submitted_at > row.reviewed_at));

/* ============================================================
   Resolution helpers
   ============================================================ */

export async function getExerciseByCode(exerciseCode) {
  if (!exerciseCode) throw new Error("getExerciseByCode missing exerciseCode");
  const { data, error } = await supabase
    .from("exercises_poc")
    .select("id, code, title, topic, module")
    .eq("code", exerciseCode)
    .single();

  if (error) throw error;
  if (!data?.id) throw new Error(`Exercise not found for code='${exerciseCode}'`);
  return data;
}

// Best-effort resolve school_id + teacher_id for a class.
// (Useful for RLS + teacher filtering; safe if tables/columns missing.)
async function resolveClassMeta(classId) {
  if (!classId) return { school_id: null, teacher_id: null };

  let schoolId = null;
  let teacherId = null;

  // Try teachers_poc first (you have this table)
  try {
    const { data: t, error: tErr } = await supabase
      .from("teachers_poc")
      .select("id, school_id, class_id, created_at")
      .eq("class_id", classId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!tErr && t?.id) {
      teacherId = t.id;
      schoolId = t.school_id ?? schoolId;
    }
  } catch {
    /* ignore */
  }

  // Try classes_poc (optional; only if exists)
  try {
    const { data: c, error: cErr } = await supabase
      .from("classes_poc")
      .select("id, school_id")
      .eq("id", classId)
      .maybeSingle();

    if (!cErr && c?.school_id) schoolId = c.school_id;
  } catch {
    /* ignore */
  }

  return { school_id: schoolId, teacher_id: teacherId };
}

export async function getAttemptRow({ studentId, classId, exerciseId }) {
  if (!studentId || !classId || !exerciseId) {
    throw new Error("getAttemptRow missing studentId/classId/exerciseId");
  }

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .select(
      [
        "id",
        "school_id",
        "class_id",
        "teacher_id",
        "student_id",
        "exercise_id",
        "status",
        "attempt_no",
        "answers",
        "submitted_answer",
        "payload",
        "started_at",
        "submitted_at",
        "reviewed_at",
        "review_action",
        "sent_back_at",
        "sent_back_count",
        "feedback",
        "reviewer_teacher_id",
        "score",
        "is_correct",
      ].join(",")
    )
    .eq("student_id", studentId)
    .eq("class_id", classId)
    .eq("exercise_id", exerciseId)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/* ============================================================
   Student-side APIs
   ============================================================ */

// 1) touchStarted: create row if missing; otherwise never downgrade submitted/approved/needs_changes
export async function touchStarted({ studentId, classId, exerciseCode }) {
  if (!studentId || !exerciseCode) {
    throw new Error("touchStarted missing studentId/exerciseCode");
  }

  const resolvedClassId = classId || resolveClassIdFallback();
  if (!resolvedClassId) {
    throw new Error(
      "touchStarted missing classId (pass it, or set ?classId=..., or localStorage poc_class_id)"
    );
  }
  persistClassId(resolvedClassId);

  const ex = await getExerciseByCode(exerciseCode);
  const existing = await getAttemptRow({
    studentId,
    classId: resolvedClassId,
    exerciseId: ex.id,
  });

  const now = new Date().toISOString();

  // If already exists, do NOT downgrade anything.
  if (existing) {
    if (isLocked(existing.status) || isSubmitted(existing.status) || isNeedsChanges(existing.status)) {
      return existing;
    }

    // Keep started/in_progress; just ensure started_at present
    const patch = {
      started_at: existing.started_at ?? now,
      status: normStatus(existing.status) || "started",
    };

    const { data, error } = await supabase
      .from("exercise_attempts_poc")
      .update(patch)
      .eq("id", existing.id)
      .select("*")
      .single();

    if (error) throw error;
    return data;
  }

  // Create row (single-row model expects unique index on student_id,class_id,exercise_id)
  const meta = await resolveClassMeta(resolvedClassId);

  const row = {
    student_id: studentId,
    class_id: resolvedClassId,
    exercise_id: ex.id,

    school_id: meta.school_id,
    teacher_id: meta.teacher_id,

    status: "started",
    started_at: now,
    attempt_no: 0,
    answers: {},
    payload: { exercise_code: exerciseCode, client_ts: now },
  };

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .upsert(row, { onConflict: "student_id,class_id,exercise_id" })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

// 2) Save Draft (explicit button): persists answers + sets in_progress
export async function saveDraftAttempt({
  studentId,
  classId,
  exerciseCode,
  answers,
  payloadPatch,
  submittedAnswer, // optional
}) {
  if (!studentId || !exerciseCode) throw new Error("saveDraftAttempt missing studentId/exerciseCode");

  const resolvedClassId = classId || resolveClassIdFallback();
  if (!resolvedClassId) {
    throw new Error(
      "saveDraftAttempt missing classId (pass it, or set ?classId=..., or localStorage poc_class_id)"
    );
  }
  persistClassId(resolvedClassId);

  const ex = await getExerciseByCode(exerciseCode);
  const existing =
    (await getAttemptRow({ studentId, classId: resolvedClassId, exerciseId: ex.id })) ??
    (await touchStarted({ studentId, classId: resolvedClassId, exerciseCode }));

  if (!existing?.id) throw new Error("saveDraftAttempt could not ensure attempt row");

  // Hard lock once approved
  if (isLocked(existing.status)) return existing;

  // IMPORTANT: never downgrade a pending submitted attempt
  if (isSubmitted(existing.status) && needsReviewNow(existing)) return existing;

  const answersVal = coerceJsonValue(answers) ?? existing.answers ?? {};
  const payloadVal = payloadPatch
    ? { ...(existing.payload ?? {}), ...(coerceJsonValue(payloadPatch) ?? {}) }
    : existing.payload;

  // If teacher sent back, student is allowed to move needs_changes -> in_progress
  const patch = {
    status: "in_progress",
    answers: answersVal,
    payload: payloadVal,
    submitted_answer: submittedAnswer ?? existing.submitted_answer ?? null,
  };

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .update(patch)
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

// 3) Submit / Resubmit: increments attempt_no, sets submitted_at, status='submitted'
export async function submitAttempt({
  studentId,
  classId,
  exerciseCode,
  answers,
  payload,
  submittedAnswer,
}) {
  if (!studentId || !exerciseCode) throw new Error("submitAttempt missing studentId/exerciseCode");

  const resolvedClassId = classId || resolveClassIdFallback();
  if (!resolvedClassId) {
    throw new Error(
      "submitAttempt missing classId (pass it, or set ?classId=..., or localStorage poc_class_id)"
    );
  }
  persistClassId(resolvedClassId);

  const ex = await getExerciseByCode(exerciseCode);
  const existing =
    (await getAttemptRow({ studentId, classId: resolvedClassId, exerciseId: ex.id })) ??
    (await touchStarted({ studentId, classId: resolvedClassId, exerciseCode }));

  if (!existing?.id) throw new Error("submitAttempt could not ensure attempt row");
  if (isLocked(existing.status)) return existing;

  // If already submitted and pending review, don't allow resubmission
  if (isSubmitted(existing.status) && needsReviewNow(existing)) return existing;

  const now = new Date().toISOString();
  const nextAttemptNo = (existing.attempt_no ?? 0) + 1;

  const answersVal = coerceJsonValue(answers) ?? existing.answers ?? {};
  const payloadVal = coerceJsonValue(payload) ?? existing.payload ?? {};
  const submittedAnswerVal = submittedAnswer ?? existing.submitted_answer ?? null;

  const patch = {
    status: "submitted",
    submitted_at: now,
    attempt_no: nextAttemptNo,
    answers: answersVal,
    payload: payloadVal,
    submitted_answer: submittedAnswerVal,
  };

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .update(patch)
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/* ============================================================
   Teacher-side APIs
   ============================================================ */

export async function approveAttempt({
  attemptId,
  teacherId,
  feedback = null,
  score = null,
  isCorrect = null,
}) {
  if (!attemptId || !teacherId) throw new Error("approveAttempt missing attemptId/teacherId");

  const now = new Date().toISOString();

  const patch = {
    status: "approved",
    review_action: "approved",
    reviewed_at: now,
    reviewer_teacher_id: teacherId,
    feedback,
    score,
    is_correct: typeof isCorrect === "boolean" ? isCorrect : null,
  };

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .update(patch)
    .eq("id", attemptId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function sendBackAttempt({ attemptId, teacherId, feedback }) {
  if (!attemptId || !teacherId) throw new Error("sendBackAttempt missing attemptId/teacherId");
  if (!feedback) throw new Error("sendBackAttempt requires feedback");

  const now = new Date().toISOString();

  // Read current sent_back_count to increment
  const { data: cur, error: curErr } = await supabase
    .from("exercise_attempts_poc")
    .select("id, sent_back_count")
    .eq("id", attemptId)
    .single();

  if (curErr) throw curErr;

  const patch = {
    status: "needs_changes",
    review_action: "sent_back",
    reviewed_at: now,
    reviewer_teacher_id: teacherId,
    feedback,
    sent_back_at: now,
    sent_back_count: (cur?.sent_back_count ?? 0) + 1,
  };

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .update(patch)
    .eq("id", attemptId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/* ============================================================
   Teacher queue queries (reliable for resubmissions)
   ============================================================ */

export async function fetchTeacherPendingApprovals({ classId }) {
  if (!classId) throw new Error("fetchTeacherPendingApprovals missing classId");

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .select(
      [
        "id",
        "student_id",
        "exercise_id",
        "class_id",
        "status",
        "attempt_no",
        "sent_back_count",
        "sent_back_at",
        "submitted_at",
        "reviewed_at",
        "submitted_answer",
        "answers",
        "payload",
        "feedback",
      ].join(",")
    )
    .eq("class_id", classId)
    .eq("status", "submitted")
    .order("submitted_at", { ascending: false });

  if (error) throw error;

  // Only those needing review now (new submission or resubmission after review)
  return (data ?? []).filter(needsReviewNow);
}

export async function fetchTeacherAwaitingResubmission({ classId }) {
  if (!classId) throw new Error("fetchTeacherAwaitingResubmission missing classId");

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .select(
      [
        "id",
        "student_id",
        "exercise_id",
        "class_id",
        "status",
        "attempt_no",
        "sent_back_count",
        "sent_back_at",
        "submitted_at",
        "reviewed_at",
        "feedback",
      ].join(",")
    )
    .eq("class_id", classId)
    .in("status", ["needs_changes", "in_progress"])
    .gt("sent_back_count", 0)
    .order("sent_back_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/* ============================================================
   Compatibility exports (to avoid breaking other imports today)
   ============================================================ */

/**
 * (Legacy name) Previously depended on exercise_assignments_poc.
 * Now: resolves exercises from exercises_poc only (module-based).
 */
export async function fetchActiveAssignmentsByCode({ classId, exerciseCodes }) {
  const codes = Array.from(new Set((exerciseCodes || []).filter(Boolean)));
  if (!codes.length) return { byCode: {}, missingCodes: codes };

  // classId intentionally ignored in module-based discovery
  if (!classId) {
    // still return exercise meta; caller may have used it for titles
  }

  const { data: exercises, error } = await supabase
    .from("exercises_poc")
    .select("id, code, title, topic, module")
    .in("code", codes);

  if (error) throw error;

  const byCode = {};
  for (const e of exercises || []) {
    byCode[e.code] = {
      exerciseId: e.id,
      assignmentId: null,
      title: e.title,
      topic: e.topic,
      module: e.module,
    };
  }

  const missingCodes = codes.filter((c) => !byCode[c]);
  return { byCode, missingCodes };
}

export async function fetchProgressByAssignments() {
  console.warn(
    "[supabaseWorkflow] fetchProgressByAssignments is deprecated (no assignments/progress). Returning {}."
  );
  return {};
}

export async function upsertProgress() {
  console.warn("[supabaseWorkflow] upsertProgress is deprecated (no assignments/progress). Returning null.");
  return null;
}

/**
 * (Legacy helper) Previously inserted a NEW attempt row each submit.
 * Now: routes to single-row model (draft/submit on same row).
 */
export async function insertAttempt({
  studentId,
  exerciseId,
  payload,
  status = "submitted",
  classId = null,
  answers = null,
  submittedAnswer = null,
}) {
  if (!studentId || !exerciseId) throw new Error("insertAttempt missing studentId/exerciseId");

  const resolvedClassId = classId || resolveClassIdFallback();
  if (!resolvedClassId) {
    throw new Error(
      "insertAttempt missing classId (pass it, or set ?classId=..., or localStorage poc_class_id)"
    );
  }
  persistClassId(resolvedClassId);

  const now = new Date().toISOString();

  // Ensure single row exists
  const existing = await getAttemptRow({ studentId, classId: resolvedClassId, exerciseId });
  let ensured = existing;

  if (!ensured) {
    const meta = await resolveClassMeta(resolvedClassId);

    const { data, error } = await supabase
      .from("exercise_attempts_poc")
      .upsert(
        {
          student_id: studentId,
          class_id: resolvedClassId,
          exercise_id: exerciseId,
          school_id: meta.school_id,
          teacher_id: meta.teacher_id,
          status: "started",
          started_at: now,
          attempt_no: 0,
          answers: {},
          payload: {},
        },
        { onConflict: "student_id,class_id,exercise_id" }
      )
      .select("*")
      .single();

    if (error) throw error;
    ensured = data;
  }

  if (isLocked(ensured.status)) return ensured;

  const st = normStatus(status);

  if (st === "submitted") {
    // treat as submit
    if (isSubmitted(ensured.status) && needsReviewNow(ensured)) return ensured;

    const nextAttemptNo = (ensured.attempt_no ?? 0) + 1;

    const patch = {
      status: "submitted",
      submitted_at: now,
      attempt_no: nextAttemptNo,
      answers: coerceJsonValue(answers) ?? ensured.answers ?? {},
      payload: coerceJsonValue(payload) ?? ensured.payload ?? {},
      submitted_answer: submittedAnswer ?? ensured.submitted_answer ?? null,
    };

    const { data, error } = await supabase
      .from("exercise_attempts_poc")
      .update(patch)
      .eq("id", ensured.id)
      .select("*")
      .single();

    if (error) throw error;
    return data;
  }

  // else treat as draft update
  if (isSubmitted(ensured.status) && needsReviewNow(ensured)) return ensured;

  const patch = {
    status: "in_progress",
    answers: coerceJsonValue(answers) ?? ensured.answers ?? {},
    payload: coerceJsonValue(payload) ?? ensured.payload ?? {},
    submitted_answer: submittedAnswer ?? ensured.submitted_answer ?? null,
  };

  const { data, error } = await supabase
    .from("exercise_attempts_poc")
    .update(patch)
    .eq("id", ensured.id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/**
 * (Legacy name) One-shot submit by code.
 * Now routes to submitAttempt (single-row model).
 */
export async function submitExercise({ studentId, classId, exerciseCode, payload, answers }) {
  const payloadVal = coerceJsonValue(payload);
  const answersVal = coerceJsonValue(answers);

  const submittedAnswer =
    payloadVal && typeof payloadVal === "object" ? payloadVal.answer ?? null : null;

  const attempt = await submitAttempt({
    studentId,
    classId,
    exerciseCode,
    answers: answersVal ?? undefined,
    payload: payloadVal ?? undefined,
    submittedAnswer,
  });

  return { attempt };
}
