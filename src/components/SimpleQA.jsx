// src/components/SimpleQA.jsx
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

const normalizeStatus = (s) => String(s || "").toLowerCase().trim() || "not_started";

export default function SimpleQA({
  prompt,
  rubricKey, // you are using this as the "correct answer" value (number/string)
  exerciseCode: exerciseCodeProp,
  classId: classIdProp,
  studentId: studentIdProp,
  schoolId: schoolIdProp,
  onSubmitted,
  tolerance = 0.5, // numeric tolerance for numeric answers
  compactRow = false, // ✅ NEW: render question+input+buttons in a single row
  showStatus = true,
  inputWidth = "clamp(120px, 18vw, 260px)", // ✅ shorter input
}) {
  const loc = useLocation();

  const [ans, setAns] = useState("");
  const [checkStatus, setCheckStatus] = useState(null); // "ok" | "nope" | null
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const [remoteRow, setRemoteRow] = useState(null);

  const remoteStatus = useMemo(() => normalizeStatus(remoteRow?.status), [remoteRow?.status]);
  const isReadOnly = remoteStatus === "submitted" || remoteStatus === "approved";

  const correctNorm = useMemo(() => String(rubricKey ?? "").trim().toLowerCase(), [rubricKey]);

  /* -------------------- resolve ids + exerciseCode -------------------- */
  const { effectiveStudentId, effectiveClassId, effectiveExerciseCode, effectiveSchoolIdFromInputs } =
    useMemo(() => {
      const qs = new URLSearchParams(loc.search);

      const studentId =
        studentIdProp ||
        qs.get("studentId") ||
        qs.get("student_id") ||
        (typeof window !== "undefined" ? window.localStorage.getItem("poc_student_id") : null) ||
        (typeof window !== "undefined" ? window.localStorage.getItem("poc_studentId") : null) ||
        null;

      const classId =
        classIdProp ||
        qs.get("classId") ||
        qs.get("class_id") ||
        (typeof window !== "undefined" ? window.localStorage.getItem("poc_class_id") : null) ||
        (typeof window !== "undefined" ? window.localStorage.getItem("poc_classId") : null) ||
        null;

      const schoolId =
        schoolIdProp ||
        qs.get("schoolId") ||
        qs.get("school_id") ||
        (typeof window !== "undefined" ? window.localStorage.getItem("poc_school_id") : null) ||
        (typeof window !== "undefined" ? window.localStorage.getItem("poc_schoolId") : null) ||
        null;

      const code =
        (exerciseCodeProp || qs.get("exerciseCode") || qs.get("exercise_code") || "").trim() || null;

      // persist common ids
      try {
        if (typeof window !== "undefined") {
          if (classId) {
            window.localStorage.setItem("poc_class_id", classId);
            window.localStorage.setItem("poc_classId", classId);
          }
          if (studentId) {
            window.localStorage.setItem("poc_student_id", studentId);
            window.localStorage.setItem("poc_studentId", studentId);
          }
          if (schoolId) {
            window.localStorage.setItem("poc_school_id", schoolId);
            window.localStorage.setItem("poc_schoolId", schoolId);
          }
        }
      } catch {
        /* ignore */
      }

      return {
        effectiveStudentId: studentId,
        effectiveClassId: classId,
        effectiveExerciseCode: code,
        effectiveSchoolIdFromInputs: schoolId,
      };
    }, [loc.search, studentIdProp, classIdProp, schoolIdProp, exerciseCodeProp]);

  /* -------------------- check answer -------------------- */
  const check = useCallback(() => {
    const a = ans.trim().toLowerCase();

    const numA = Number(a);
    const numR = Number(correctNorm);

    if (!Number.isNaN(numA) && !Number.isNaN(numR)) {
      const ok = Math.abs(numA - numR) <= tolerance;
      setCheckStatus(ok ? "ok" : "nope");
    } else {
      setCheckStatus(a === correctNorm ? "ok" : "nope");
    }
  }, [ans, correctNorm, tolerance]);

  /* -------------------- caches -------------------- */
  const exerciseIdCacheRef = useRef({}); // code -> exercise_id
  const schoolIdCacheRef = useRef({}); // classId -> school_id
  const ensuredKeyRef = useRef(""); // avoid repeated insert loops (React strict mode)

  /* -------------------- resolve exercise_id -------------------- */
  const resolveExerciseId = useCallback(async (exerciseCode) => {
    const code = String(exerciseCode || "").trim();
    if (!code) return null;

    const cache = exerciseIdCacheRef.current || {};
    if (cache[code]) return cache[code];

    const { data, error } = await supabase
      .from("exercises_poc")
      .select("id, module, code")
      .eq("code", code);

    if (error) throw error;

    const rows = Array.isArray(data) ? data : [];
    if (!rows.length) return null;

    // If duplicates exist across modules, pick by prefix
    let picked = rows[0];
    const upper = code.toUpperCase();
    if (rows.length > 1) {
      if (upper.startsWith("TRI_")) picked = rows.find((r) => r.module === "triangles") || picked;
      if (upper.startsWith("CIR_")) picked = rows.find((r) => r.module === "circles") || picked;
    }

    if (picked?.id) {
      cache[code] = picked.id;
      exerciseIdCacheRef.current = cache;
    }
    return picked?.id || null;
  }, []);

  /* -------------------- resolve school_id (from inputs or classes_poc) -------------------- */
  const resolveSchoolId = useCallback(
    async (classId) => {
      if (effectiveSchoolIdFromInputs) return effectiveSchoolIdFromInputs;
      if (!classId) return null;

      const cache = schoolIdCacheRef.current || {};
      if (cache[classId]) return cache[classId];

      const { data, error } = await supabase
        .from("classes_poc")
        .select("school_id")
        .eq("id", classId)
        .maybeSingle();

      if (error) throw error;

      const sid = data?.school_id || null;
      if (sid) {
        cache[classId] = sid;
        schoolIdCacheRef.current = cache;

        try {
          if (typeof window !== "undefined") {
            window.localStorage.setItem("poc_school_id", sid);
            window.localStorage.setItem("poc_schoolId", sid);
          }
        } catch {
          /* ignore */
        }
      }
      return sid;
    },
    [effectiveSchoolIdFromInputs]
  );

  /* -------------------- fetch latest attempt -------------------- */
  const fetchAttempt = useCallback(async ({ schoolId, classId, studentId, exerciseId }) => {
    const { data, error } = await supabase
      .from("exercise_attempts_poc")
      .select(
        // ✅ NO updated_at
        "id, school_id, class_id, student_id, exercise_id, status, attempt_no, score, started_at, submitted_at, reviewed_at, submitted_answer, answers, feedback"
      )
      .eq("school_id", schoolId)
      .eq("class_id", classId)
      .eq("student_id", studentId)
      .eq("exercise_id", exerciseId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data ?? null;
  }, []);

  /* -------------------- ensure started row exists -------------------- */
  const ensureStarted = useCallback(
    async ({ schoolId, classId, studentId, exerciseId }) => {
      const key = `${schoolId}:${classId}:${studentId}:${exerciseId}`;
      if (ensuredKeyRef.current === key) return;
      ensuredKeyRef.current = key;

      const existing = await fetchAttempt({ schoolId, classId, studentId, exerciseId });
      if (existing) return;

      const nowIso = new Date().toISOString();

      const { error } = await supabase.from("exercise_attempts_poc").insert({
        school_id: schoolId,
        class_id: classId,
        student_id: studentId,
        exercise_id: exerciseId,
        status: "started",
        attempt_no: 1,
        started_at: nowIso,
        // ✅ IMPORTANT: your table has answers NOT NULL
        answers: {}, // keep empty until submit
      });

      if (error) {
        // ignore duplicates (race/strict-mode double run)
        if (String(error.code) === "23505") return;
        throw error;
      }
    },
    [fetchAttempt]
  );

  /* -------------------- load attempt (on question/id change) -------------------- */
  useEffect(() => {
    let cancelled = false;

    async function run() {
      setErrMsg("");
      setCheckStatus(null);

      // reset input until we load
      setAns("");

      if (!effectiveClassId || !effectiveStudentId || !effectiveExerciseCode) {
        setRemoteRow(null);
        return;
      }

      try {
        const exerciseId = await resolveExerciseId(effectiveExerciseCode);
        if (!exerciseId) throw new Error(`Unknown exerciseCode: ${effectiveExerciseCode}`);

        const schoolId = await resolveSchoolId(effectiveClassId);
        if (!schoolId) throw new Error(`Missing school_id (couldn't resolve from class_id)`);

        await ensureStarted({ schoolId, classId: effectiveClassId, studentId: effectiveStudentId, exerciseId });

        const row = await fetchAttempt({
          schoolId,
          classId: effectiveClassId,
          studentId: effectiveStudentId,
          exerciseId,
        });
        if (cancelled) return;

        setRemoteRow(row);

        // prefill if already answered
        if (row?.submitted_answer != null && String(row.submitted_answer).trim() !== "") {
          setAns(String(row.submitted_answer));
        }
      } catch (e) {
        if (cancelled) return;
        console.error("[SimpleQA] load attempt error:", e);
        setErrMsg(e?.message || String(e));
        setRemoteRow(null);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [
    effectiveClassId,
    effectiveStudentId,
    effectiveExerciseCode,
    resolveExerciseId,
    resolveSchoolId,
    ensureStarted,
    fetchAttempt,
  ]);

  /* -------------------- submit -------------------- */
  const canSubmit =
    !!effectiveClassId &&
    !!effectiveStudentId &&
    !!effectiveExerciseCode &&
    checkStatus === "ok" &&
    !isReadOnly &&
    !busy;

  const submit = useCallback(async () => {
    if (!canSubmit) return;

    setBusy(true);
    setErrMsg("");

    try {
      const exerciseId = await resolveExerciseId(effectiveExerciseCode);
      if (!exerciseId) throw new Error(`Unknown exerciseCode: ${effectiveExerciseCode}`);

      const schoolId = await resolveSchoolId(effectiveClassId);
      if (!schoolId) throw new Error(`Missing school_id (couldn't resolve from class_id)`);

      // Always update by attempt id to avoid updating multiple rows
      let attemptId = remoteRow?.id || null;
      if (!attemptId) {
        const latest = await fetchAttempt({
          schoolId,
          classId: effectiveClassId,
          studentId: effectiveStudentId,
          exerciseId,
        });
        attemptId = latest?.id || null;
      }
      if (!attemptId) throw new Error("No attempt row found to submit.");

      const nowIso = new Date().toISOString();
      const trimmed = ans.trim();

      const { data, error } = await supabase
        .from("exercise_attempts_poc")
        .update({
          status: "submitted",
          submitted_at: nowIso,
          score: 100,
          submitted_answer: trimmed || null,
          answers: { answer: trimmed }, // ✅ still NOT NULL
        })
        .eq("id", attemptId)
        .select(
          "id, school_id, class_id, student_id, exercise_id, status, attempt_no, score, started_at, submitted_at, reviewed_at, submitted_answer, answers, feedback"
        )
        .maybeSingle();

      if (error) throw error;

      setRemoteRow(data ?? null);
      onSubmitted?.({ row: data ?? null, status: data?.status || "submitted" });
    } catch (e) {
      console.error("[SimpleQA] submit error:", e);
      setErrMsg(e?.message || String(e));
    } finally {
      setBusy(false);
    }
  }, [
    canSubmit,
    ans,
    effectiveClassId,
    effectiveStudentId,
    effectiveExerciseCode,
    resolveExerciseId,
    resolveSchoolId,
    remoteRow?.id,
    fetchAttempt,
    onSubmitted,
  ]);

  /* -------------------- UI helpers -------------------- */
  const checkBtnBg = "#2563EB";
  const submitBtnBg = "#0f172a";

  const promptTitle = String(prompt || "").trim();

  /* -------------------- UI -------------------- */
  return (
    <div>
      {/* ✅ Compact single-row layout (prompt + input + buttons in ONE line) */}
      {compactRow ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            minWidth: 0,
          }}
        >
          <div
            title={promptTitle}
            style={{
              flex: "1 1 auto",
              minWidth: 0,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: "#0F172A",
              fontWeight: 600,
              fontSize: 14,
              lineHeight: 1.25,
            }}
          >
            {prompt}
          </div>

          <input
            value={ans}
            onChange={(e) => setAns(e.target.value)}
            placeholder="Type your answer…"
            disabled={isReadOnly || busy}
            style={{
              flex: "0 0 auto",
              width: "clamp(140px, 28vw, 420px)",
              height: 32,
              padding: "6px 10px",
              border: "1px solid #CBD5E1",
              borderRadius: 10,
              background: isReadOnly ? "#F8FAFC" : "#fff",
            }}
          />

          <button
            type="button"
            onClick={check}
            disabled={isReadOnly || busy}
            style={{
              flex: "0 0 auto",
              padding: "8px 12px",
              borderRadius: 10,
              border: 0,
              background: checkBtnBg,
              color: "#fff",
              cursor: isReadOnly || busy ? "not-allowed" : "pointer",
              opacity: isReadOnly || busy ? 0.6 : 1,
              whiteSpace: "nowrap",
            }}
          >
            Check
          </button>

          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            style={{
              flex: "0 0 auto",
              padding: "8px 12px",
              borderRadius: 10,
              border: 0,
              background: submitBtnBg,
              color: "#fff",
              cursor: !canSubmit ? "not-allowed" : "pointer",
              opacity: !canSubmit ? 0.5 : 1,
              whiteSpace: "nowrap",
            }}
            title={
              !effectiveExerciseCode
                ? "Missing exerciseCode"
                : !effectiveClassId
                ? "Missing classId"
                : !effectiveStudentId
                ? "Missing studentId"
                : checkStatus !== "ok"
                ? "First get ✔ Correct"
                : isReadOnly
                ? "Already submitted/approved"
                : "Submit for teacher review"
            }
          >
            {busy ? "Submitting…" : "Submit"}
          </button>
        </div>
      ) : (
        /* ✅ Old layout (kept as-is for backward compatibility) */
        <>
          <div style={{ marginBottom: 8, color: "#0F172A" }}>{prompt}</div>

          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={ans}
              onChange={(e) => setAns(e.target.value)}
              placeholder="Type your answer…"
              disabled={isReadOnly || busy}
              style={{
                flex: 1,
                padding: "8px 10px",
                border: "1px solid #CBD5E1",
                borderRadius: 8,
                background: isReadOnly ? "#F8FAFC" : "#fff",
              }}
            />

            <button
              type="button"
              onClick={check}
              disabled={isReadOnly || busy}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: 0,
                background: checkBtnBg,
                color: "#fff",
                cursor: isReadOnly || busy ? "not-allowed" : "pointer",
                opacity: isReadOnly || busy ? 0.6 : 1,
              }}
            >
              Check
            </button>

            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: 0,
                background: submitBtnBg,
                color: "#fff",
                cursor: !canSubmit ? "not-allowed" : "pointer",
                opacity: !canSubmit ? 0.5 : 1,
              }}
              title={
                !effectiveExerciseCode
                  ? "Missing exerciseCode"
                  : !effectiveClassId
                  ? "Missing classId"
                  : !effectiveStudentId
                  ? "Missing studentId"
                  : checkStatus !== "ok"
                  ? "First get ✔ Correct"
                  : isReadOnly
                  ? "Already submitted/approved"
                  : "Submit for teacher review"
              }
            >
              {busy ? "Submitting…" : "Submit"}
            </button>
          </div>
        </>
      )}

      {checkStatus === "ok" && <div style={{ marginTop: 8, color: "#16a34a" }}>✔ Correct</div>}
      {checkStatus === "nope" && <div style={{ marginTop: 8, color: "#dc2626" }}>✘ Try again</div>}

      {showStatus && !!remoteRow?.status && (
        <div style={{ marginTop: 8, color: "#475569", fontSize: 12 }}>
          Status: <b>{normalizeStatus(remoteRow.status)}</b>
          {isReadOnly ? " (read-only)" : ""}
        </div>
      )}

      {errMsg ? (
        <div style={{ marginTop: 10, color: "#b91c1c", fontSize: 12 }}>
          <b>err</b>:{" "}
          <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{errMsg}</span>
        </div>
      ) : null}
    </div>
  );
}
