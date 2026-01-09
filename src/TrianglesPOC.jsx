// src/TrianglesPOC.jsx

import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import "./styles/geometry.css";

import AngleSumPOC from "./triangles/AnglesSumPOC.jsx";
import IsoscelesPOC from "./triangles/IsoscelesPOC.jsx";
import ExteriorAnglePOC from "./triangles/ExteriorAnglePOC.jsx";
import MidSegmentPOC from "./triangles/MidSegmentPOC.jsx";
import ProportionalityPOC from "./triangles/ProportionalityPOC.jsx";
import AngleBisectorPOC from "./triangles/AngleBisectorPOC.jsx";

import QASection from "./QASection.jsx";
import SimpleQA from "./components/SimpleQA.jsx";

import { useI18n } from "./i18n/I18nProvider";
import { useSearchParams } from "react-router-dom";
import { useStudent } from "./student/StudentContext";
import { supabase } from "./lib/supabaseClient";
import { useLocation, useNavigate } from "react-router-dom";

/* -------------------- tiny UI -------------------- */
const pill = (on) => ({
  padding: "6px 10px",
  borderRadius: 999,
  fontSize: 13,
  cursor: "pointer",
  border: on ? 0 : "1px solid #CBD5E1",
  background: on ? "#2563EB" : "#fff",
  color: on ? "#fff" : "#0F172A",
});

const ORDER = ["sum", "isosceles", "exterior", "mid", "proportionality", "bisector"];

/* -------------------- persistence helpers -------------------- */
const LS_KEYS = {
  mode: "tri_poc_mode",
  qid: (mode) => `tri_poc_qid__${mode}`,
};

function safeLSGet(key) {
  try {
    if (typeof window === "undefined") return null;
    const v = window.localStorage.getItem(key);
    return v && String(v).trim() !== "" ? String(v).trim() : null;
  } catch {
    return null;
  }
}
function safeLSSet(key, val) {
  try {
    if (typeof window === "undefined") return;
    if (val == null || String(val).trim() === "") return;
    window.localStorage.setItem(key, String(val));
  } catch {
    /* ignore */
  }
}

function pickFirstNonEmpty(...vals) {
  for (const v of vals) {
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return null;
}

/* ===================== status normalization (align w/ attempts flow) ===================== */
function normalizeAttemptStatus(status, submittedAt) {
  const s = String(status || "").toLowerCase().trim();

  if (s === "needs_changes" || s === "rejected") return "needs_rework";
  if (s === "not_started" || s === "") {
    return submittedAt ? "submitted" : "started";
  }
  if (s === "started" || s === "in_progress") {
    return submittedAt ? "submitted" : "started";
  }

  if (s === "needs_rework" || s === "submitted" || s === "resubmitted" || s === "approved") return s;
  return s || "started";
}

function isReadOnlyStatus(s) {
  const v = String(s || "").toLowerCase().trim();
  return v === "submitted" || v === "resubmitted" || v === "approved";
}

/* ===================== URL triMode normalization ===================== */
function normalizeTriMode(v) {
  const s = String(v || "").trim();
  // legacy keys support
  if (s === "angleSum") return "sum";
  if (s === "exteriorAngle") return "exterior";
  if (s === "midSegment") return "mid";
  if (s === "angleBisector") return "bisector";
  return s || "sum";
}

/* ===================== Approved Modal (same as Circles) ===================== */
function ApprovedModal({ open, onClose, onNext, hasNext, questionLabel, attempt, answerValue }) {
  if (!open) return null;

  const reviewedAt = attempt?.reviewed_at ? new Date(attempt.reviewed_at).toLocaleString() : null;

  return (
    <div role="dialog" aria-modal="true" className="poc-modal-backdrop" onClick={onClose}>
      <div className="poc-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="poc-modal-header">
          <div className="poc-modal-icon">✅</div>
          <div style={{ display: "grid", gap: 4 }}>
            <div className="poc-modal-title">Approved</div>
            <div className="poc-modal-subtitle">Your answer has been reviewed and approved by the teacher.</div>
          </div>

          <button type="button" className="pill-outline-mini" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="poc-modal-body">
          <div className="poc-modal-section">
            <div className="poc-modal-section-title">Question</div>
            <div className="poc-modal-text">{questionLabel || "—"}</div>
          </div>

          <div className="poc-modal-grid">
            <div className="poc-modal-kv">
              <div className="poc-k">Status</div>
              <div className="poc-v">
                <span className="poc-badge ok">approved</span>
              </div>
            </div>

            <div className="poc-modal-kv">
              <div className="poc-k">Reviewed</div>
              <div className="poc-v">{reviewedAt || "—"}</div>
            </div>

            <div className="poc-modal-kv">
              <div className="poc-k">Your answer</div>
              <div className="poc-v mono">{answerValue ?? "—"}</div>
            </div>

            <div className="poc-modal-kv">
              <div className="poc-k">Score</div>
              <div className="poc-v mono">{attempt?.score != null ? String(attempt.score) : "—"}</div>
            </div>
          </div>

          {attempt?.feedback ? (
            <div className="poc-modal-section">
              <div className="poc-modal-section-title">Teacher feedback</div>
              <div className="poc-modal-feedback">{attempt.feedback}</div>
            </div>
          ) : null}

          <div className="poc-modal-hint">
            🔒 This question is now <b>read-only</b>. You can move on to the next one.
          </div>
        </div>

        <div className="poc-modal-actions">
          <button type="button" className="pill-outline-mini" onClick={onClose}>
            Review diagram
          </button>

          <button
            type="button"
            className="pill-mini on"
            onClick={onNext}
            disabled={!hasNext}
            title={!hasNext ? "No next question" : "Go to next question"}
          >
            Next question →
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TrianglesPOC() {
  const { t } = useI18n();
  const loc = useLocation();
  const nav = useNavigate();
  const svgRef = useRef(null);

  const qs = useMemo(() => new URLSearchParams(loc.search), [loc.search]);

  // Pull student context (same pattern as Circles)
  const studentHook = useStudent();
  const studentCtx = studentHook?.studentCtx ?? studentHook ?? null;

  // ✅ Resolve classId/studentId from: StudentCtx -> URL -> localStorage
  const resolvedIds = useMemo(() => {
    const looksLikeClass =
      !!studentCtx && (studentCtx.teacher_id || studentCtx.school_id || studentCtx.code || studentCtx.teacher);

    const classIdFromCtx =
      pickFirstNonEmpty(studentCtx?.class_id, studentCtx?.classId) ||
      pickFirstNonEmpty(studentCtx?.class?.id, studentCtx?.class?.class_id) ||
      pickFirstNonEmpty(studentCtx?.classMeta?.id, studentCtx?.class_meta?.id) ||
      pickFirstNonEmpty(studentCtx?.activeClass?.id, studentCtx?.selectedClass?.id) ||
      (looksLikeClass && studentCtx?.id ? String(studentCtx.id).trim() : null);

    const studentIdFromCtx =
      pickFirstNonEmpty(studentCtx?.student_id, studentCtx?.studentId) ||
      pickFirstNonEmpty(studentCtx?.student?.id, studentCtx?.selectedStudent?.id, studentCtx?.activeStudent?.id) ||
      pickFirstNonEmpty(studentCtx?.profile?.id, studentCtx?.user?.id);

    const classId =
      classIdFromCtx ||
      qs.get("classId") ||
      qs.get("class_id") ||
      safeLSGet("poc_class_id") ||
      safeLSGet("poc_classId") ||
      null;

    const studentId =
      studentIdFromCtx ||
      qs.get("studentId") ||
      qs.get("student_id") ||
      safeLSGet("poc_student_id") ||
      safeLSGet("poc_studentId") ||
      null;

    return { classId, studentId };
  }, [studentCtx, qs]);

  const [pocIds, setPocIds] = useState({ classId: null, studentId: null });

  useEffect(() => {
    const { classId, studentId } = resolvedIds;
    setPocIds({ classId, studentId });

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
      }
    } catch {
      /* ignore */
    }
  }, [resolvedIds.classId, resolvedIds.studentId]);

  const effectiveClassId = pocIds.classId;
  const effectiveStudentId = pocIds.studentId;

  // ✅ SINGLE SOURCE OF TRUTH: URL triMode (fallback: localStorage -> "sum")
  const modeFromUrl = useMemo(() => {
    const raw = pickFirstNonEmpty(qs.get("triMode"), qs.get("mode"), safeLSGet(LS_KEYS.mode), "sum");
    const norm = normalizeTriMode(raw);
    return ORDER.includes(norm) ? norm : "sum";
  }, [qs]);

  const [mode, setModeState] = useState(modeFromUrl);

  // keep state in sync with URL (top header controls triMode)
  useEffect(() => {
    setModeState(modeFromUrl);
  }, [modeFromUrl]);

  // one-time URL normalization: ensure triMode exists + remove legacy keys
  useEffect(() => {
    const q = new URLSearchParams(loc.search);
    const raw = pickFirstNonEmpty(q.get("triMode"), q.get("mode"));
    const norm = normalizeTriMode(pickFirstNonEmpty(raw, safeLSGet(LS_KEYS.mode), "sum"));

    const needs =
      !q.get("triMode") || q.get("triMode") !== norm || q.has("mode") || (raw && raw !== norm);

    if (!needs) return;

    q.set("triMode", norm);
    q.delete("mode");

    nav(`${loc.pathname}?${q.toString()}`, { replace: true });
  }, [loc.pathname, loc.search, nav]);

  // use this ONLY if you ever need to change mode internally (optional)
  const setMode = useCallback(
    (nextMode) => {
      const q = new URLSearchParams(loc.search);
      q.set("triMode", normalizeTriMode(nextMode));
      q.delete("triQid"); // prevent stale question id between modes
      q.delete("qid");
      q.delete("mode");
      nav(`${loc.pathname}?${q.toString()}`);
    },
    [loc.pathname, loc.search, nav]
  );

  // persist last mode
  useEffect(() => {
    safeLSSet(LS_KEYS.mode, mode);
  }, [mode]);

  // Tab titles, questions, instructions from i18n
  const TITLES = useMemo(
    () => ({
      sum: t("triangles.tabs.sum", "Angle Sum"),
      isosceles: t("triangles.tabs.isosceles", "Isosceles"),
      exterior: t("triangles.tabs.exterior", "Exterior Angle"),
      mid: t("triangles.tabs.mid", "Mid-Segment"),
      proportionality: t("triangles.tabs.proportionality", "Proportionality"),
      bisector: t("triangles.tabs.bisector", "Angle Bisector"),
    }),
    [t]
  );

  
  const BANK = useMemo(
    () => ({
      sum: t("triangles.questions.sum", []) || [],
      isosceles: t("triangles.questions.isosceles", []) || [],
      exterior: t("triangles.questions.exterior", []) || [],
      mid: t("triangles.questions.mid", []) || [],
      proportionality: t("triangles.questions.proportionality", []) || [],
      bisector: t("triangles.questions.bisector", []) || [],
    }),
    [t]
  );

  const questions = BANK[mode] ?? [];

  // Which POC to render
  const Stage = useMemo(() => {
    switch (mode) {
      case "sum":
        return AngleSumPOC ?? (() => null);
      case "isosceles":
        return IsoscelesPOC ?? (() => null);
      case "exterior":
        return ExteriorAnglePOC ?? (() => null);
      case "mid":
        return MidSegmentPOC ?? (() => null);
      case "proportionality":
        return ProportionalityPOC ?? (() => null);
      case "bisector":
        return AngleBisectorPOC ?? (() => null);
      default:
        return () => null;
    }
  }, [mode]);

  /* -------------------- Q index + restore by qid -------------------- */
  const findIdxByQid = useCallback(
    (qid) => {
      if (!qid || !questions?.length) return -1;
      const i = questions.findIndex((q) => String(q?.id) === String(qid));
      return i >= 0 ? i : -1;
    },
    [questions]
  );

  const [idx, setIdx] = useState(0);

  // restore idx on mode/questions change (URL triQid -> localStorage qid -> 0)
  useEffect(() => {
    if (!questions?.length) {
      setIdx(0);
      return;
    }

    const q = new URLSearchParams(loc.search);
    const urlQid = pickFirstNonEmpty(q.get("triQid"), q.get("qid"));
    const lsQid = safeLSGet(LS_KEYS.qid(mode));
    const desiredQid = pickFirstNonEmpty(urlQid, lsQid);

    const i = findIdxByQid(desiredQid);
    setIdx(i >= 0 ? i : 0);
  }, [mode, questions, loc.search, findIdxByQid]);

  // keep idx valid if questions length shrinks
  useEffect(() => {
    if (!questions.length) return;
    if (idx >= questions.length) setIdx(0);
  }, [idx, questions.length]);

  const current = questions[idx] ?? null;

  /**
   * ✅ SimpleQA needs a non-null exerciseCode that exists in exercises_poc.
   * If i18n questions don’t have one yet, generate a stable fallback.
   */
  const exerciseCode = useMemo(() => {
    if (!current) return null;

    const fromQuestion = current.exerciseCode || current.exercise_code || current.code || current.exercise || null;
    if (fromQuestion) return String(fromQuestion);

    const m = String(mode || "sum").toUpperCase();
    return `TRI_${m}_Q${idx + 1}`;
  }, [current, mode, idx]);

  // persist current qid in localStorage + URL (DO NOT touch triMode/lang here)
  useEffect(() => {
    if (current?.id) safeLSSet(LS_KEYS.qid(mode), current.id);

    const q = new URLSearchParams(loc.search);
    if (current?.id) q.set("triQid", String(current.id));
    else q.delete("triQid");

    q.delete("qid"); // legacy
    const nextSearch = q.toString();
    const curSearch = String(loc.search || "").replace(/^\?/, "");

    if (nextSearch !== curSearch) {
      nav(`${loc.pathname}?${nextSearch}`, { replace: true });
    }
  }, [current?.id, mode, loc.pathname, loc.search, nav]);

  /* -------------------- nav helpers -------------------- */
  const viewW = 1000;
  const viewH = 400 ;

  const goPrev = useCallback(() => {
    setIdx((i) => (questions.length ? (i - 1 + questions.length) % questions.length : 0));
  }, [questions.length]);

  const goNext = useCallback(() => {
    setIdx((i) => (questions.length ? (i + 1) % questions.length : 0));
  }, [questions.length]);

  const onKeyNav = useCallback(
    (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    },
    [goPrev, goNext]
  );

  /* ===================== fetch attempt row for current exerciseCode ===================== */
  const exerciseMetaCacheRef = useRef({}); // { [code]: { exerciseId, title, topic, module } }
  const [currentAttempt, setCurrentAttempt] = useState(null);
  const [attemptErr, setAttemptErr] = useState("");

  const fetchAttemptForCurrent = useCallback(async () => {
    setAttemptErr("");

    if (!effectiveClassId || !effectiveStudentId || !exerciseCode) {
      setCurrentAttempt(null);
      return;
    }

    const code = String(exerciseCode).trim();
    if (!code) {
      setCurrentAttempt(null);
      return;
    }

    try {
      const cache = exerciseMetaCacheRef.current || {};
      let meta = cache[code] || null;

      // Resolve exercise_id from exercises_poc (cache it)
      if (!meta?.exerciseId) {
        const { data: ex, error: exErr } = await supabase
          .from("exercises_poc")
          .select("id, code, title, topic, module")
          .eq("code", code)
          .maybeSingle();

        if (exErr) throw exErr;

        if (ex?.id) {
          meta = { exerciseId: ex.id, title: ex.title, topic: ex.topic, module: ex.module };
          cache[code] = meta;
          exerciseMetaCacheRef.current = cache;
        } else {
          setCurrentAttempt(null);
          return;
        }
      }

      // Fetch latest attempt WITHOUT updated_at
      const { data: att, error: attErr } = await supabase
        .from("exercise_attempts_poc")
        .select(
          "id, school_id, student_id, class_id, exercise_id, status, attempt_no, answers, submitted_answer, payload, started_at, submitted_at, reviewed_at, review_action, sent_back_at, sent_back_count, feedback, reviewer_teacher_id, score, is_correct"
        )
        .eq("student_id", effectiveStudentId)
        .eq("class_id", effectiveClassId)
        .eq("exercise_id", meta.exerciseId)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (attErr) throw attErr;

      setCurrentAttempt(att ?? null);
    } catch (e) {
      console.error("[TrianglesPOC] fetchAttempt error:", e);
      setAttemptErr(e?.message || String(e));
      setCurrentAttempt(null);
    }
  }, [effectiveClassId, effectiveStudentId, exerciseCode]);

  useEffect(() => {
    fetchAttemptForCurrent();
  }, [fetchAttemptForCurrent]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onFocus = () => fetchAttemptForCurrent();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchAttemptForCurrent]);

  const currentStatusNorm = useMemo(
    () => normalizeAttemptStatus(currentAttempt?.status, currentAttempt?.submitted_at),
    [currentAttempt?.status, currentAttempt?.submitted_at]
  );
  const currentIsReadOnly = isReadOnlyStatus(currentStatusNorm);

  /* ===================== approved modal (show once per reviewed_at) ===================== */
  const [showApprovedModal, setShowApprovedModal] = useState(false);

  const approvedSeenKey = useMemo(() => {
    const reviewedAt = currentAttempt?.reviewed_at || "no_review";
    return `poc_triangles_approved_seen:${effectiveClassId || "no_class"}:${effectiveStudentId || "no_student"}:${
      exerciseCode || "no_code"
    }:${reviewedAt}`;
  }, [effectiveClassId, effectiveStudentId, exerciseCode, currentAttempt?.reviewed_at]);

  const markApprovedSeen = useCallback(() => {
    safeLSSet(approvedSeenKey, "1");
  }, [approvedSeenKey]);

  const hasNext = useMemo(() => {
    if (!questions?.length) return false;
    return idx >= 0 && idx < questions.length - 1;
  }, [idx, questions?.length]);

  const answerValue = useMemo(() => {
    if (!currentAttempt) return null;

    const v1 = currentAttempt?.submitted_answer;
    if (v1 != null && String(v1).trim() !== "") return v1;

    const a = currentAttempt?.answers;
    if (a && typeof a === "object") {
      const rk = current?.rubricKey != null ? String(current.rubricKey) : null;
      const vRk = rk ? a?.[rk] : null;
      if (vRk != null && String(vRk).trim() !== "") return vRk;

      const vQid = current?.id != null ? a?.[String(current.id)] : null;
      if (vQid != null && String(vQid).trim() !== "") return vQid;

      const vAny = a?.answer;
      if (vAny != null && String(vAny).trim() !== "") return vAny;
    }

    return null;
  }, [currentAttempt, current?.id, current?.rubricKey]);

  useEffect(() => {
    if (String(currentStatusNorm || "").toLowerCase() !== "approved") {
      setShowApprovedModal(false);
      return;
    }

    if (!effectiveClassId || !effectiveStudentId || !exerciseCode) return;

    const already = safeLSGet(approvedSeenKey) === "1";
    if (!already) setShowApprovedModal(true);
  }, [currentStatusNorm, effectiveClassId, effectiveStudentId, exerciseCode, approvedSeenKey]);

  const closeApproved = useCallback(() => {
    markApprovedSeen();
    setShowApprovedModal(false);
  }, [markApprovedSeen]);

  const nextFromApproved = useCallback(() => {
    markApprovedSeen();
    setShowApprovedModal(false);
    if (hasNext) setIdx((i) => i + 1);
  }, [markApprovedSeen, hasNext]);

  const handleSubmitted = useCallback(() => {
    fetchAttemptForCurrent();
  }, [fetchAttemptForCurrent]);

  return (
  <div className="geom-page" tabIndex={0} onKeyDown={onKeyNav}>
    {/* Q&A on top, Diagram below */}
    <div className="geom-layout geom-layout-tri-topqa">
      {/* ✅ TOP: Q&A (like Circles) */}
      <div className="qa-panel qa-panel-top">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 8,
            gap: 10,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, color: "#0F172A" }}>
            {TITLES[mode]} — {t("app.qa", "Q&A")}
          </h3>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={goPrev} style={pill(false)} aria-label={t("ui.prev", "Previous")}>
              {t("ui.prev", "◀")}
            </button>

            <div style={{ fontSize: 12, color: "#475569" }}>
              {questions.length ? idx + 1 : 0} / {questions.length}
            </div>

            <button onClick={goNext} style={pill(false)} aria-label={t("ui.next", "Next")}>
              {t("ui.next", "▶")}
            </button>
          </div>
        </div>

        {/* Status line */}
        {exerciseCode ? (
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
            

            {attemptErr ? (
              <span style={{ color: "#b91c1c", fontSize: 12 }}>
                <b>attempt</b>:{" "}
                <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                  {attemptErr}
                </span>
              </span>
            ) : null}
          </div>
        ) : null}

        {current ? (
            <SimpleQA
              key={`${exerciseCode || current.id}:${effectiveClassId || "no_class"}:${effectiveStudentId || "no_student"}`}
              prompt={current.prompt}
              rubricKey={current.rubricKey}
              exerciseCode={exerciseCode}
              classId={effectiveClassId}
              studentId={effectiveStudentId}
              onSubmitted={handleSubmitted}
              compactRow
              inputPx={360}          // tweak: 300–420
              showStatusLine         // remove this prop if you want to hide status completely
            />
          ) : (
            <div style={{ color: "#64748B", fontSize: 14 }}>
              {t("misc.noQuestions", "No questions found.")}
            </div>
          )}

      </div>

      {/* ✅ BOTTOM: Diagram (no Instructions block for Triangles) */}
<div className="stage-panel">
  <div
    className="stage-viewport"
    style={{ "--stage-ar": `${viewW} / ${viewH}` }} /* dynamic aspect ratio */
  >
    <svg
      ref={svgRef}
      className="geom-stage"
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMin meet"
      role="img"
      aria-label="Triangle theorems interactive stage"
      style={{ touchAction: "none", width: "100%", height: "100%" }}
    >
      <defs>
        <pattern id="tri-grid-minor" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
        </pattern>

        <pattern id="tri-grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
        </pattern>
      </defs>

      {/* background grid */}
      <rect x="0" y="0" width={viewW} height={viewH} fill="url(#tri-grid-minor)" />
      <rect x="0" y="0" width={viewW} height={viewH} fill="url(#tri-grid-major)" />

      {/* theorem stage (readOnly prop is safe even if stage ignores it) */}
      <Stage width={viewW} height={viewH} svgRef={svgRef} readOnly={currentIsReadOnly} />
    </svg>
  </div>
</div>

    </div>

    {/* ✅ Approved modal (show once per reviewed_at) */}
    <ApprovedModal
      open={showApprovedModal}
      onClose={closeApproved}
      onNext={nextFromApproved}
      hasNext={hasNext}
      questionLabel={current?.prompt || `${TITLES[mode]} — Q${idx + 1}`}
      attempt={currentAttempt}
      answerValue={answerValue}
    />
  </div>
);

}
