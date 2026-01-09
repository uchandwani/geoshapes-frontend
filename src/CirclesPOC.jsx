// src/CirclesPOC.jsx
import React, { useMemo, useRef, useState, useCallback, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useStudent } from "./student/StudentContext";

import "./styles/geometry.css";

import { supabase } from "./lib/supabaseClient";
import { UI_SECTION, SECTION_TABS_CIRCLES, circlesModeToUiSection } from "./configs/exerciseSections";
import { touchStarted, submitAttempt } from "./poc/supabaseWorkflow";

import QuestionStepper from "./components/QuestionStepper.jsx";

/* -------------------- tiny UI -------------------- */
const pillMini = (on) => `pill-mini ${on ? "on" : ""}`;

/* ===================== helpers ===================== */
const parseAngle = (s) => {
  if (!s) return null;
  const m = String(s).trim().match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

const nearNum = (a, b, tol = 1.2) =>
  typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= tol;

const normDeg = (d) => ((d % 360) + 360) % 360;

/** Normalize status defensively:
 * - If status is "started"/"in_progress" but submitted_at exists => treat as submitted.
 */
const normalizeStatus = (status, submittedAt) => {
  const s = String(status || "").toLowerCase().trim();
  if ((s === "started" || s === "in_progress" || s === "" || s === "needs_changes") && submittedAt) {
    // NOTE: keep needs_changes as needs_changes even if submitted_at exists? In your new flow,
    // send-back sets status=needs_changes AND reviewed_at/sent_back_at; submitted_at is from last submit.
    // So don't auto-convert needs_changes to submitted.
    if (s === "needs_changes") return "needs_changes";
    return "submitted";
  }
  return s || "not_started";
};

const isDoneStatus = (s) => {
  const v = String(s || "").toLowerCase();
  return v === "submitted" || v === "approved";
};

/* ---------- persist/restore active question (per student+class) ---------- */
const activeQidKey = (classId, studentId) =>
  `poc_circles_active_qid:${classId || "no_class"}:${studentId || "no_student"}`;

function safeLsGet(key) {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLsSet(key, val) {
  try {
    if (typeof window === "undefined") return;
    if (!key || !val) return;
    window.localStorage.setItem(key, String(val));
  } catch {
    /* ignore */
  }
}

const pickFrom = (obj, keys) => {
  if (!obj) return null;
  for (const k of keys) {
    const v = obj?.[k];
    if (v != null && String(v).trim() !== "") return v;
  }
  return null;
};

/* ---------- approved-modal "seen" key (shown once per reviewed_at) ---------- */
const approvedSeenKey = (classId, studentId, qid, reviewedAt) =>
  `poc_circles_approved_seen:${classId || "no_class"}:${studentId || "no_student"}:${qid || "no_q"}:${
    reviewedAt || "no_review"
  }`;

/* ===================== DEBUG: Attempt Bar (single-row model) ===================== */
function AssignmentDebugBar({ enabled, classId, studentId, exerciseCode }) {
  const [exerciseMeta, setExerciseMeta] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    const reset = () => {
      setErrMsg("");
      setExerciseMeta(null);
      setAttempt(null);
    };

    const run = async () => {
      reset();
      if (!enabled) return;

      const code = (exerciseCode || "").trim();
      if (!classId) {
        setErrMsg("Missing classId (add ?classId=... or set localStorage poc_class_id)");
        return;
      }
      if (!studentId) {
        setErrMsg("Missing studentId");
        return;
      }
      if (!code) {
        setErrMsg("Missing exerciseCode");
        return;
      }

      try {
        const { data: ex, error: exErr } = await supabase
          .from("exercises_poc")
          .select("id, code, title, topic, module")
          .eq("code", code)
          .maybeSingle();

        if (exErr) throw exErr;
        if (!ex?.id) {
          setErrMsg(`Exercise not found in exercises_poc for code='${code}'.`);
          return;
        }
        if (cancelled) return;
        setExerciseMeta(ex);

        const { data: att, error: attErr } = await supabase
          .from("exercise_attempts_poc")
          .select(
            "id, student_id, class_id, exercise_id, status, attempt_no, submitted_answer, started_at, submitted_at, reviewed_at, review_action, sent_back_at, sent_back_count, score, is_correct"
          )
          .eq("student_id", studentId)
          .eq("class_id", classId)
          .eq("exercise_id", ex.id)
          .maybeSingle();

        if (attErr) throw attErr;
        if (cancelled) return;
        setAttempt(att ?? null);
      } catch (e) {
        if (cancelled) return;
        console.error("[AttemptDebugBar] error:", e);
        setErrMsg(e?.message || String(e));
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [enabled, classId, studentId, exerciseCode]);

  if (!enabled) return null;

  const pill = (label, value, title) => (
    <span
      style={{
        display: "inline-flex",
        gap: 6,
        alignItems: "center",
        padding: "4px 8px",
        borderRadius: 999,
        border: "1px solid #E2E8F0",
        background: "#fff",
        fontSize: 12,
        color: "#0f172a",
        maxWidth: 520,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
      title={title || value || ""}
    >
      <b style={{ color: "#334155" }}>{label}:</b>
      <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
        {value || "—"}
      </span>
    </span>
  );

  return (
    <div
      style={{
        marginLeft: "auto",
        display: "flex",
        flexWrap: "wrap",
        gap: 8,
        alignItems: "center",
        padding: "6px 10px",
        fontSize: 12,
        border: "1px dashed #94a3b8",
        borderRadius: 10,
        background: "#fff",
        maxWidth: 980,
        overflow: "hidden",
      }}
      title="Debug (POC): exercise_code → exercise_id → attempt row (single-row model)"
    >
      <span style={{ fontSize: 12, color: "#334155", fontWeight: 800 }}>DBG</span>
      {pill("exerciseCode", exerciseCode)}
      {pill("exerciseId", exerciseMeta?.id)}
      {pill("topic", exerciseMeta?.topic)}
      {pill("module", exerciseMeta?.module)}
      {pill("classId", classId)}
      {pill("studentId", studentId)}
      {pill("attempt.status", attempt?.status)}
      {pill("attempt.attempt_no", attempt?.attempt_no != null ? String(attempt.attempt_no) : null)}
      {pill("attempt.submitted_at", attempt?.submitted_at)}
      {pill("attempt.reviewed_at", attempt?.reviewed_at)}
      {pill("attempt.review_action", attempt?.review_action)}
      {pill("attempt.sent_back_count", attempt?.sent_back_count != null ? String(attempt.sent_back_count) : null)}
      {errMsg ? (
        <span style={{ color: "#b91c1c", fontSize: 12 }}>
          <b>err</b>:{" "}
          <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            {errMsg}
          </span>
        </span>
      ) : null}
    </div>
  );
}

/* ---------- PROOF MODAL (subtended theorem) ---------- */
function ProofModal({ open, onClose, geo }) {
  const [showIso, setShowIso] = useState(true);
  const [showExt, setShowExt] = useState(true);
  const [showFinal, setShowFinal] = useState(true);

  useEffect(() => {
    if (open) {
      setShowIso(true);
      setShowExt(true);
      setShowFinal(true);
    }
  }, [open]);

  if (!open) return null;

  const { viewW, viewH, cx, cy, R, A, B, C, centralDeg, inscC, angA, angB } = geo;

  const toRad = (d) => (d * Math.PI) / 180;
  const _normDeg = (d) => ((d % 360) + 360) % 360;

  const makeMinorArc = (px, py, r, a1, a2) => {
    a1 = _normDeg(a1);
    a2 = _normDeg(a2);
    let diff = _normDeg(a2 - a1);
    if (diff > 180) {
      const t = a1;
      a1 = a2;
      a2 = t;
      diff = 360 - diff;
    }
    const sx = px + r * Math.cos(toRad(a1));
    const sy = py + r * Math.sin(toRad(a1));
    const ex = px + r * Math.cos(toRad(a2));
    const ey = py + r * Math.sin(toRad(a2));
    return `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;
  };

  const dABccw = _normDeg(angB - angA);
  const minorIsAtoB = dABccw <= 180;

  const angleFromCenter = (P) => _normDeg((Math.atan2(P.y - cy, P.x - cx) * 180) / Math.PI);

  const aA = _normDeg(angA);
  const aB = _normDeg(angB);
  const aC = angleFromCenter(C);

  const inMinorSweep = (() => {
    if (minorIsAtoB) {
      const dAC = _normDeg(aC - aA);
      return dAC > 1e-6 && dAC < dABccw - 1e-6;
    } else {
      const dBC = _normDeg(aC - aB);
      const dBA = _normDeg(aA - aB);
      return dBC > 1e-6 && dBC < dBA - 1e-6;
    }
  })();

  const centralToUse = inMinorSweep ? 360 - centralDeg : centralDeg;
  const relationText = inMinorSweep ? `Reflex ∠AOB = 2 × ∠ACB` : `∠AOB = 2 × ∠ACB`;

  const centralArcPath = makeMinorArc(cx, cy, 34, angA, angB);

  const aToB = _normDeg((Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI);
  const aToC = _normDeg((Math.atan2(C.y - A.y, C.x - A.x) * 180) / Math.PI);
  const inscribedArcPath = makeMinorArc(A.x, A.y, 26, aToB, aToC);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="proof-modal"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.55)",
        display: "grid",
        placeItems: "center",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        className="proof-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: Math.min(820, viewW - 32),
          background: "#fff",
          borderRadius: 12,
          boxShadow: "0 20px 40px rgba(2,8,23,0.3)",
          padding: 16,
          display: "grid",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Proof: Angle at Centre is Double the Angle at the Circumference</h3>
          <button type="button" className="pill-outline-mini" onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 12 }}>
          <svg viewBox={`0 0 ${viewW} ${viewH}`} width="100%" height="360">
            <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />
            <path d={`M ${cx} ${cy} L ${A.x} ${A.y}`} stroke="#64748b" strokeWidth="2" />
            <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#64748b" strokeWidth="2" />
            <path
              d={`M ${cx} ${cy} L ${C.x} ${C.y}`}
              stroke="#cbd5e1"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <path d={`M ${A.x} ${A.y} L ${B.x} ${B.y}`} stroke="#2563eb" strokeWidth="3" fill="none" />
            <path d={`M ${A.x} ${A.y} L ${C.x} ${C.y}`} stroke="#16a34a" strokeWidth="2" />
            <path d={`M ${B.x} ${B.y} L ${C.x} ${C.y}`} stroke="#16a34a" strokeWidth="2" />
            <path d={centralArcPath} stroke="#10b981" strokeWidth="3" fill="none" />
            <path d={inscribedArcPath} stroke="#f59e0b" strokeWidth="3" fill="none" />
            <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
            <text x={cx + 10} y={cy + 4} className="geom-label">
              O
            </text>
            <text x={A.x + 12} y={A.y - 12} className="geom-label">
              A
            </text>
            <text x={B.x + 12} y={B.y - 12} className="geom-label">
              B
            </text>
            <text x={C.x + 12} y={C.y - 12} className="geom-label">
              C
            </text>

            {showIso && (
              <>
                <circle cx={(cx + A.x) / 2} cy={(cy + A.y) / 2} r="3" fill="#64748b" />
                <circle cx={(cx + B.x) / 2} cy={(cy + B.y) / 2} r="3" fill="#64748b" />
                <circle cx={(cx + C.x) / 2} cy={(cy + C.y) / 2} r="3" fill="#cbd5e1" />
                <text x={cx - 46} y={cy - 10} fontSize="12" fill="#334155">
                  OA=OB=OC
                </text>
              </>
            )}

            {showExt && (
              <>
                <line
                  x1={cx}
                  y1={cy}
                  x2={A.x + (A.x - cx) * 0.25}
                  y2={A.y + (A.y - cy) * 0.25}
                  stroke="#f97316"
                  strokeDasharray="5 6"
                  strokeWidth="2"
                />
                <text x={A.x + 10} y={A.y + 18} fontSize="12" fill="#9a3412">
                  Exterior @O relates to opposite interior @A
                </text>
              </>
            )}

            {showFinal && (
              <text x={cx} y={cy + R + 40} textAnchor="middle" className="geom-label headline">
                {relationText}: {Math.round(centralToUse)}° ≈ 2 × {Math.round(inscC)}°
              </text>
            )}
          </svg>

          <div style={{ alignSelf: "start", display: "grid", gap: 10 }}>
            <div className="ms-line" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={showIso} onChange={() => setShowIso((v) => !v)} id="iso" />
              <label htmlFor="iso">
                <b>Equal radii</b> ⇒ OA = OB (and OC), giving isosceles relations.
              </label>
            </div>

            <div className="ms-line" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={showExt} onChange={() => setShowExt((v) => !v)} id="ext" />
              <label htmlFor="ext">
                <b>Exterior-angle idea</b>: angle at the centre can be split as sum at A.
              </label>
            </div>

            <div className="ms-line" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={showFinal} onChange={() => setShowFinal((v) => !v)} id="final" />
              <label htmlFor="final">
                <b>Conclusion</b>: remaining arc ⇒ minor central = 2×inscribed; minor arc ⇒ reflex central = 2×inscribed.
              </label>
            </div>
          </div>
        </div>

        <small style={{ color: "#475569" }}>
          Mirrors the textbook cases. Adjust points on the main stage; reopen to refresh.
        </small>
      </div>
    </div>
  );
}

/* ===================== Approved Modal ===================== */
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

export default function CirclesPOC() {
  const MODES = UI_SECTION;

  // 🔒 SUBTENDED ONLY
  const MODE_TABS = useMemo(
    () => (SECTION_TABS_CIRCLES || []).filter((t) => t?.key === UI_SECTION.SUBTENDED),
    []
  );

  const [mode, setMode] = useState(UI_SECTION.SUBTENDED);
  const [showProof, setShowProof] = useState(false);

  // Stable mapping: 5 questions -> 5 exercise codes
  const EXERCISE_CODE_BY_QID = useMemo(
    () => ({
      "q01-adc": "CTR_Q1",
      "q02-minor": "CTR_Q2",
      "q03-opr": "CTR_Q3",
      "q04-major": "CTR_Q4",
      "q05-adc-var": "CTR_Q5",
    }),
    []
  );

  useEffect(() => {
    if (!MODE_TABS.length) return;
    if (!MODE_TABS.some((t) => t.key === mode)) setMode(MODE_TABS[0].key);
  }, [MODE_TABS, mode]);

  /* ---- stage sizing ---- */
  const viewW = 1000;
  const viewH = 1200;

  const winW = typeof window !== "undefined" ? window.innerWidth : 1024;
  const PAD =
    winW <= 860 ? { top: 60, right: 40, bottom: 140, left: 40 } : { top: 50, right: 40, bottom: 100, left: 40 };

  const usableW = viewW - PAD.left - PAD.right;
  const usableH = viewH - PAD.top - PAD.bottom;
  const R = Math.min(usableW, usableH) / 2.2;
  const cx = viewW / 2;
  const cy = PAD.top + R;

  const svgRef = useRef(null);

  const [activeQid, setActiveQid] = useState(null);

  const [pocIds, setPocIds] = useState({ classId: null, studentId: null });
  const effectiveClassId = pocIds.classId;
  const effectiveStudentId = pocIds.studentId;

  /* ---- DB workflow state (single-row attempt model; no assignments/progress) ---- */
  const [exerciseMetaByCode, setExerciseMetaByCode] = useState({});
  const [attemptByQid, setAttemptByQid] = useState({});
  const [submittingQid, setSubmittingQid] = useState(null);
  const [workflowErr, setWorkflowErr] = useState("");

  // cache exercise meta by code
  const exerciseMetaCacheRef = useRef({}); // { [code]: { exerciseId, title, topic, module } }

  /* ========= SUBTENDED: points on circle (angles in degrees) ========= */
  const [angA, setAngA] = useState(205);
  const [angB, setAngB] = useState(340);
  const [angC, setAngC] = useState(120);
  const [angD, setAngD] = useState(255);

  // Which chord does each inscribed angle subtend?
  const insChordRef = useRef({ C: ["A", "B"], D: ["A", "B"] });

  const DEFAULT_LAYERS = useMemo(
    () => ({
      grid: true,
      centralArc: true,
      inscribedAtC: true,
      inscribedAtD: true,
      chordAB: true,
      raysFromC: true,
      raysFromD: true,
      targets: false,
    }),
    []
  );

  const [showLayer, setShowLayer] = useState(DEFAULT_LAYERS);

  const locksRef = useRef({ A: false, B: false, C: false, D: false });
  const hiddenRef = useRef({ A: false, B: false, C: false, D: false });

  const [showTasks, setShowTasks] = useState(true);
  const [answers, setAnswers] = useState({});

  const toRad = useCallback((d) => (d * Math.PI) / 180, []);
  const toDeg = useCallback((r) => (r * 180) / Math.PI, []);

  const angleBetween = useCallback(
    (P, X, Y) => {
      const v1x = X.x - P.x;
      const v1y = X.y - P.y;
      const v2x = Y.x - P.x;
      const v2y = Y.y - P.y;
      const dot = v1x * v2x + v1y * v2y;
      const n1 = Math.hypot(v1x, v1y);
      const n2 = Math.hypot(v2x, v2y);
      if (!n1 || !n2) return 0;
      const cos = Math.min(1, Math.max(-1, dot / (n1 * n2)));
      return Math.abs(toDeg(Math.acos(cos)));
    },
    [toDeg]
  );

  const angleFromTo = useCallback((P, Q) => normDeg(toDeg(Math.atan2(Q.y - P.y, Q.x - P.x))), [toDeg]);

  const makeMinorArc = useCallback(
    (px, py, r, a1, a2) => {
      a1 = normDeg(a1);
      a2 = normDeg(a2);

      let diff = normDeg(a2 - a1);
      if (diff > 180) {
        [a1, a2] = [a2, a1];
        diff = 360 - diff;
      }

      const sx = px + r * Math.cos(toRad(a1));
      const sy = py + r * Math.sin(toRad(a1));
      const ex = px + r * Math.cos(toRad(a2));
      const ey = py + r * Math.sin(toRad(a2));

      const d = `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;

      const mid = normDeg(a1 + diff / 2);
      const mx = px + (r + 12) * Math.cos(toRad(mid));
      const my = py + (r + 12) * Math.sin(toRad(mid));

      return { d, mx, my };
    },
    [toRad]
  );

  const ptOnCircle = useCallback(
    (deg) => {
      const r = toRad(deg);
      return { x: cx + R * Math.cos(r), y: cy + R * Math.sin(r) };
    },
    [cx, cy, R, toRad]
  );

  const A = useMemo(() => ptOnCircle(angA), [angA, ptOnCircle]);
  const B = useMemo(() => ptOnCircle(angB), [angB, ptOnCircle]);
  const C = useMemo(() => ptOnCircle(angC), [angC, ptOnCircle]);
  const D = useMemo(() => ptOnCircle(angD), [angD, ptOnCircle]);

  /* ---- SUBTENDED derived values (central + inscribed) ---- */
  const centralDeg = useMemo(() => {
    let d = Math.abs(angA - angB) % 360;
    if (d > 180) d = 360 - d;
    return d;
  }, [angA, angB]);

  const byName = useCallback(
    (name) => {
      switch (name) {
        case "A":
          return A;
        case "B":
          return B;
        case "C":
          return C;
        case "D":
          return D;
        case "O":
          return { x: cx, y: cy };
        default:
          return null;
      }
    },
    [A, B, C, D, cx, cy]
  );

  const chordPair = useCallback((vertex) => insChordRef.current?.[vertex] || ["A", "B"], []);
  const chordPts = useCallback((pair) => [byName(pair[0]), byName(pair[1])], [byName]);

  const inscribedAt = useCallback(
    (vertex) => {
      const V = byName(vertex);
      const [p1, p2] = chordPts(chordPair(vertex));
      if (!V || !p1 || !p2) return 0;
      return angleBetween(V, p1, p2);
    },
    [byName, chordPts, chordPair, angleBetween]
  );

  const inscC = useMemo(() => inscribedAt("C"), [inscribedAt]);
  const inscD = useMemo(() => inscribedAt("D"), [inscribedAt]);

  const chordForDisplay = useMemo(() => {
    if (showLayer.inscribedAtD) return chordPair("D");
    if (showLayer.inscribedAtC) return chordPair("C");
    return ["A", "B"];
  }, [showLayer.inscribedAtC, showLayer.inscribedAtD, chordPair]);

  const [cP, cQ] = chordPts(chordPair("C"));
  const [dP, dQ] = chordPts(chordPair("D"));
  const [chP, chQ] = chordPts(chordForDisplay);

  /* ===================== NCERT-STYLE PROBLEMS (5 only) ===================== */
  const q01_findADC = useMemo(
    () => ({
      id: "q01-adc",
      label: "Q1: ∠BOC = 30° and ∠AOB = 60°. D is on the other arc ABC. Find ∠ADC.",
      hint: "Arc AC (minor) = 60° + 30° = 90°. ∠ADC = ½ × 90° = 45°.",
      question: { type: "input", prompt: "∠ADC = ?" },
      check: (_t, ans) => nearNum(parseAngle(ans?.["q01-adc"]), 45),
      diagram: {
        mode: "subtended",
        points: { A: { deg: 210 }, B: { deg: 270 }, C: { deg: 300 }, D: { deg: 90 } },
        locks: ["A", "B", "C"],
        chords: { inscribedD: ["A", "C"] },
        show: {
          grid: true,
          centralArc: true,
          chordAB: true,
          inscribedAtD: true,
          raysFromD: true,
          inscribedAtC: false,
          raysFromC: false,
        },
      },
    }),
    []
  );

  const q02_minorArc = useMemo(
    () => ({
      id: "q02-minor",
      label: "Q2: If AB equals the radius, find the angle subtended by AB at a point on the MINOR arc AB.",
      hint: "AB = radius ⇒ ΔOAB equilateral ⇒ ∠AOB = 60°. Minor-arc point sees MAJOR arc ⇒ angle = ½(360−60)=150°.",
      question: { type: "input", prompt: "Angle = ?" },
      check: (_t, ans) => nearNum(parseAngle(ans?.["q02-minor"]), 150),
      diagram: {
        mode: "subtended",
        points: { A: { deg: 210 }, B: { deg: 270 }, C: { deg: 240 }, D: { hidden: true } },
        locks: ["A", "B"],
        chords: { inscribedC: ["A", "B"] },
        show: {
          grid: true,
          centralArc: true,
          chordAB: true,
          inscribedAtC: true,
          raysFromC: true,
          inscribedAtD: false,
          raysFromD: false,
        },
      },
    }),
    []
  );

  const q03_findOPR = useMemo(
    () => ({
      id: "q03-opr",
      label: "Q3: ∠PQR = 100°. Find ∠OPR. (P,Q,R on a circle with centre O)",
      hint: "If ∠PQR = 100°, then minor ∠POR = 160°. In ΔOPR (radii), base angle = (180−160)/2 = 10°.",
      question: { type: "input", prompt: "∠OPR = ?" },
      check: (_t, ans) => nearNum(parseAngle(ans?.["q03-opr"]), 10),
      diagram: {
        mode: "subtended",
        points: { A: { deg: 200 }, B: { deg: 40 }, C: { deg: 300 }, D: { hidden: true } },
        locks: ["A", "B"],
        chords: { inscribedC: ["A", "B"] },
        show: {
          grid: true,
          centralArc: true,
          chordAB: true,
          inscribedAtC: true,
          raysFromC: true,
          inscribedAtD: false,
          raysFromD: false,
        },
      },
    }),
    []
  );

  const q04_majorArc = useMemo(
    () => ({
      id: "q04-major",
      label: "Q4: If AB equals the radius, find the angle subtended by AB at a point on the MAJOR arc AB.",
      hint: "ΔOAB equilateral ⇒ ∠AOB = 60°. Major-arc point sees MINOR arc ⇒ angle = ½·60 = 30°.",
      question: { type: "input", prompt: "Angle = ?" },
      check: (_t, ans) => nearNum(parseAngle(ans?.["q04-major"]), 30),
      diagram: {
        mode: "subtended",
        points: { A: { deg: 210 }, B: { deg: 270 }, D: { deg: 30 }, C: { hidden: true } },
        locks: ["A", "B"],
        chords: { inscribedD: ["A", "B"] },
        show: {
          grid: true,
          centralArc: true,
          chordAB: true,
          inscribedAtD: true,
          raysFromD: true,
          inscribedAtC: false,
          raysFromC: false,
        },
      },
    }),
    []
  );

  const q05_findADC_variant = useMemo(
    () => ({
      id: "q05-adc-var",
      label: "Q5: ∠AOB = 70° and ∠BOC = 50°. D is on the other arc ABC. Find ∠ADC.",
      hint: "Arc AC (minor) = 70° + 50° = 120°. ∠ADC = ½ × 120° = 60°.",
      question: { type: "input", prompt: "∠ADC = ?" },
      check: (_t, ans) => nearNum(parseAngle(ans?.["q05-adc-var"]), 60),
      diagram: {
        mode: "subtended",
        points: { A: { deg: 200 }, B: { deg: 270 }, C: { deg: 320 }, D: { deg: 90 } },
        locks: ["A", "B", "C"],
        chords: { inscribedD: ["A", "C"] },
        show: {
          grid: true,
          centralArc: true,
          chordAB: true,
          inscribedAtD: true,
          raysFromD: true,
          inscribedAtC: false,
          raysFromC: false,
        },
      },
    }),
    []
  );

  const ncertSpecs = useMemo(
    () => [q01_findADC, q02_minorArc, q03_findOPR, q04_majorArc, q05_findADC_variant],
    [q01_findADC, q02_minorArc, q03_findOPR, q04_majorArc, q05_findADC_variant]
  );

  /* ---- telemetry snapshot used by check() and by submit payload ---- */
  const teleSub = useMemo(
    () => ({
      centerDeg: centralDeg,
      inscribedC: inscC,
      inscribedD: inscD,
      C,
      D,
    }),
    [centralDeg, inscC, inscD, C, D]
  );

  const milestoneSpecs = useMemo(() => {
    return ncertSpecs.filter((q) => {
      const dMode = q.diagram?.mode;
      if (!dMode) return true;
      const mapped = circlesModeToUiSection(dMode) || dMode;
      return mapped === mode;
    });
  }, [ncertSpecs, mode]);

  const milestones = useMemo(() => {
    return milestoneSpecs.map((spec) => {
      const att = attemptByQid[spec.id];
      const st = normalizeStatus(att?.status, att?.submitted_at);
      const done = isDoneStatus(st);
      const ready = spec.check(teleSub, answers);
      return { ...spec, ready, done, status: st };
    });
  }, [milestoneSpecs, attemptByQid, teleSub, answers]);

  /* ---------- choose a stable current question on load ---------- */
  const preferredQid = useMemo(() => {
    if (!milestones?.length) return null;

    if (activeQid && milestones.some((m) => m.id === activeQid)) return activeQid;

    const saved =
      effectiveClassId && effectiveStudentId ? safeLsGet(activeQidKey(effectiveClassId, effectiveStudentId)) : null;

    if (saved && milestones.some((m) => m.id === saved)) return saved;

    // most recently submitted/attempted
    let bestId = null;
    let bestTs = -Infinity;

    for (const m of milestones) {
      const att = attemptByQid?.[m.id];
      const ts = att?.submitted_at || att?.started_at || null;
      const t = ts ? Date.parse(ts) : NaN;
      if (Number.isFinite(t) && t > bestTs) {
        bestTs = t;
        bestId = m.id;
      }
    }
    if (bestId) return bestId;

    return milestones.find((m) => !m.done)?.id || milestones[0]?.id || null;
  }, [milestones, activeQid, attemptByQid, effectiveClassId, effectiveStudentId]);

  useEffect(() => {
    if (!preferredQid) return;

    const activeValid = activeQid && milestones.some((m) => m.id === activeQid);
    if (activeValid) return;

    if (activeQid !== preferredQid) setActiveQid(preferredQid);
  }, [preferredQid, activeQid, milestones]);

  // persist whenever student changes question
  useEffect(() => {
    if (!activeQid) return;
    if (!effectiveClassId || !effectiveStudentId) return;

    safeLsSet(activeQidKey(effectiveClassId, effectiveStudentId), activeQid);
  }, [activeQid, effectiveClassId, effectiveStudentId]);

  /* ===================== DEBUG / POC IDS ===================== */
  const loc = useLocation();
  const studentHook = useStudent();
  const studentCtx = studentHook?.studentCtx ?? studentHook ?? null;

  const dbgParams = useMemo(() => new URLSearchParams(loc.search), [loc.search]);

  const dbgOn = useMemo(() => {
    if (typeof window === "undefined") return false;
    const qs = new URLSearchParams(loc.search);
    return qs.get("dbg") === "1" || window.localStorage.getItem("poc_dbg") === "1";
  }, [loc.search]);

  function getPath(obj, path) {
    try {
      return path.reduce((acc, k) => (acc != null ? acc[k] : null), obj);
    } catch {
      return null;
    }
  }

  function pickPaths(obj, paths) {
    for (const p of paths) {
      const v = getPath(obj, p);
      if (v != null && String(v).trim() !== "") return String(v).trim();
    }
    return null;
  }

  function pickFirstLocal(obj, keys) {
    if (!obj) return null;
    for (const k of keys) {
      const v = obj?.[k];
      if (v != null && String(v).trim() !== "") return String(v).trim();
    }
    return null;
  }

  const resolvedIds = useMemo(() => {
    if (typeof window === "undefined") return { classId: null, studentId: null };

    const qs = new URLSearchParams(loc.search);

    const looksLikeClass =
      !!studentCtx && (studentCtx.teacher_id || studentCtx.school_id || studentCtx.code || studentCtx.teacher);

    const classIdFromCtx =
      pickPaths(studentCtx, [
        ["class_id"],
        ["classId"],
        ["class", "id"],
        ["class", "class_id"],
        ["classMeta", "id"],
        ["class_meta", "id"],
        ["activeClass", "id"],
        ["selectedClass", "id"],
        ["selection", "class_id"],
      ]) || (looksLikeClass && studentCtx?.id ? String(studentCtx.id).trim() : null);

    const studentIdFromCtx =
      pickFirstLocal(studentCtx, ["student_id", "studentId"]) ||
      pickPaths(studentCtx, [
        ["student", "id"],
        ["student", "student_id"],
        ["selectedStudent", "id"],
        ["activeStudent", "id"],
        ["profile", "id"],
        ["user", "id"],
      ]);

    const classId =
      classIdFromCtx ||
      qs.get("classId") ||
      qs.get("class_id") ||
      window.localStorage.getItem("poc_class_id") ||
      window.localStorage.getItem("poc_classId") ||
      null;

    const studentId =
      studentIdFromCtx ||
      qs.get("studentId") ||
      qs.get("student_id") ||
      window.localStorage.getItem("poc_student_id") ||
      window.localStorage.getItem("poc_studentId") ||
      null;

    return { classId, studentId };
  }, [loc.search, studentCtx]);

  const lastResolvedRef = useRef({ classId: null, studentId: null });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const { classId, studentId } = resolvedIds;
    const prev = lastResolvedRef.current;

    const same = prev.classId === classId && prev.studentId === studentId;
    if (same) return;

    lastResolvedRef.current = { classId, studentId };

    try {
      if (classId) {
        window.localStorage.setItem("poc_class_id", classId);
        window.localStorage.setItem("poc_classId", classId);
      }
      if (studentId) {
        window.localStorage.setItem("poc_student_id", studentId);
        window.localStorage.setItem("poc_studentId", studentId);
      }
    } catch {}

    if (dbgOn) {
      const qs = new URLSearchParams(loc.search);
      console.groupCollapsed("[CirclesPOC] POC id resolution");
      console.log("studentCtx keys:", studentCtx ? Object.keys(studentCtx) : null);
      console.log("resolved:", { classId, studentId });
      console.log("qs classId:", qs.get("classId"), "qs class_id:", qs.get("class_id"));
      console.log("ls poc_class_id:", window.localStorage.getItem("poc_class_id"));
      console.groupEnd();
    }

    setPocIds({ classId, studentId });
  }, [resolvedIds.classId, resolvedIds.studentId, dbgOn, loc.search, studentCtx]);

  /* ===================== DB: load exercise meta + attempts (CLASS-SCOPED) ===================== */
  useEffect(() => {
    let cancelled = false;

    async function ensureExerciseMetaCached(codes) {
      const cache = exerciseMetaCacheRef.current || {};
      const missing = (codes || []).filter((c) => c && !cache[c]);

      if (missing.length) {
        const { data, error } = await supabase.from("exercises_poc").select("id, code, title, topic, module").in("code", missing);

        if (error) throw error;
        (data || []).forEach((row) => {
          if (row?.code && row?.id) {
            cache[row.code] = {
              exerciseId: row.id,
              title: row.title,
              topic: row.topic,
              module: row.module,
            };
          }
        });
        exerciseMetaCacheRef.current = cache;
      }

      const byCode = {};
      for (const c of codes || []) {
        if (cache[c]) byCode[c] = cache[c];
      }
      return { cache, byCode };
    }

    async function loadWorkflowState() {
      setWorkflowErr("");

      if (!effectiveClassId) {
        setExerciseMetaByCode({});
        setAttemptByQid({});
        return;
      }

      const codes = Object.values(EXERCISE_CODE_BY_QID);

      try {
        const { byCode } = await ensureExerciseMetaCached(codes);
        if (cancelled) return;

        setExerciseMetaByCode(byCode || {});

        const missingCodes = codes.filter((c) => !byCode?.[c]?.exerciseId);
        if (missingCodes.length) {
          setWorkflowErr(`Missing exercises in exercises_poc for codes: ${missingCodes.join(", ")}.`);
        }

        if (!effectiveStudentId) {
          setAttemptByQid({});
          return;
        }

        const exerciseIds = codes.map((c) => byCode?.[c]?.exerciseId).filter(Boolean);
        if (!exerciseIds.length) {
          setAttemptByQid({});
          return;
        }

        const { data, error } = await supabase
          .from("exercise_attempts_poc")
          .select(
            "id, student_id, class_id, exercise_id, status, attempt_no, answers, submitted_answer, payload, started_at, submitted_at, reviewed_at, review_action, sent_back_at, sent_back_count, feedback, reviewer_teacher_id, score, is_correct"
          )
          .eq("student_id", effectiveStudentId)
          .eq("class_id", effectiveClassId)
          .in("exercise_id", exerciseIds);

        if (error) throw error;
        if (cancelled) return;

        // map exercise_id -> row
        const byExerciseId = {};
        for (const row of data || []) {
          if (row?.exercise_id) byExerciseId[row.exercise_id] = row;
        }

        const nextAttemptByQid = {};

        for (const [qid, code] of Object.entries(EXERCISE_CODE_BY_QID)) {
          const exId = byCode?.[code]?.exerciseId;
          if (!exId) continue;
          const row = byExerciseId[exId] || null;
          if (row) nextAttemptByQid[qid] = row;
        }

        setAttemptByQid(nextAttemptByQid);

        // Prefill answers (do not overwrite local edits)
        setAnswers((prev) => {
          const out = { ...(prev || {}) };
          for (const [qid, row] of Object.entries(nextAttemptByQid)) {
            if (out[qid] != null && String(out[qid]).trim() !== "") continue;

            const v1 = row?.submitted_answer;
            if (v1 != null && String(v1).trim() !== "") {
              out[qid] = v1;
              continue;
            }

            const a = row?.answers;
            if (a && typeof a === "object") {
              const v2 = a?.[qid];
              const v3 = a?.answer;
              if (v2 != null && String(v2).trim() !== "") out[qid] = v2;
              else if (v3 != null && String(v3).trim() !== "") out[qid] = v3;
            }
          }
          return out;
        });
      } catch (e) {
        console.error("[CirclesPOC] workflow load error:", e);
        if (!cancelled) setWorkflowErr(e?.message || String(e));
      }
    }

    loadWorkflowState();
    return () => {
      cancelled = true;
    };
  }, [effectiveClassId, effectiveStudentId, EXERCISE_CODE_BY_QID]);

  const progressPct = useMemo(() => {
    const totalQ = milestones.length || 1;
    const done = milestones.filter((m) => m.done).length;
    return (done / totalQ) * 100;
  }, [milestones]);

  const currentQ = useMemo(() => {
    if (!milestones?.length) return null;

    const idToUse = (activeQid && milestones.some((m) => m.id === activeQid) && activeQid) || preferredQid || null;

    return milestones.find((m) => m.id === idToUse) || milestones.find((m) => !m.done) || milestones[0];
  }, [milestones, activeQid, preferredQid]);

  const resetAll = () => {
    setAnswers({});
    setWorkflowErr("");
    setActiveQid(null);
  };

  /* ---------- make questions drive the diagram ---------- */
  const applyDiagram = useCallback(
    (diagram) => {
      if (!diagram) return;

      hiddenRef.current = { A: false, B: false, C: false, D: false };
      locksRef.current = { A: false, B: false, C: false, D: false };
      insChordRef.current = { C: ["A", "B"], D: ["A", "B"] };

      if (diagram.show) setShowLayer({ ...DEFAULT_LAYERS, ...diagram.show });
      else setShowLayer(DEFAULT_LAYERS);

      if (diagram.mode) {
        const nextMode = circlesModeToUiSection(diagram.mode) || diagram.mode;
        const isAllowed = MODE_TABS.some((t) => t?.key === nextMode);
        if (isAllowed && nextMode !== mode) setMode(nextMode);
      }

      const next = {
        A: typeof diagram.points?.A?.deg === "number" ? normDeg(diagram.points.A.deg) : null,
        B: typeof diagram.points?.B?.deg === "number" ? normDeg(diagram.points.B.deg) : null,
        C: typeof diagram.points?.C?.deg === "number" ? normDeg(diagram.points.C.deg) : null,
        D: typeof diagram.points?.D?.deg === "number" ? normDeg(diagram.points.D.deg) : null,
      };

      ["A", "B", "C", "D"].forEach((k) => {
        const cfg = diagram.points?.[k];
        if (cfg && cfg.hidden != null) hiddenRef.current[k] = !!cfg.hidden;
      });

      if (next.A != null) setAngA(next.A);
      if (next.B != null) setAngB(next.B);
      if (next.C != null) setAngC(next.C);
      if (next.D != null) setAngD(next.D);

      const newLocks = { A: false, B: false, C: false, D: false };
      (diagram.locks || []).forEach((k) => {
        if (newLocks[k] !== undefined) newLocks[k] = true;
      });
      locksRef.current = newLocks;

      if (diagram.chords) {
        if (Array.isArray(diagram.chords.inscribedC) && diagram.chords.inscribedC.length === 2) {
          insChordRef.current.C = diagram.chords.inscribedC;
        }
        if (Array.isArray(diagram.chords.inscribedD) && diagram.chords.inscribedD.length === 2) {
          insChordRef.current.D = diagram.chords.inscribedD;
        }
      }
    },
    [DEFAULT_LAYERS, MODE_TABS, mode]
  );

  useEffect(() => {
    if (currentQ?.diagram) applyDiagram(currentQ.diagram);
  }, [currentQ?.id, applyDiagram]);

  /* ---- SUBTENDED drag behavior ---- */
  const dragRef = useRef(null);

  const clientToSvg = useCallback((evt) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }, []);

  const angleFromCenter = useCallback(
    (p) => {
      let deg = toDeg(Math.atan2(p.y - cy, p.x - cx));
      if (deg < 0) deg += 360;
      return deg;
    },
    [cx, cy, toDeg]
  );

  // Read-only when current question is submitted/approved
  const currentAttempt = currentQ ? attemptByQid[currentQ.id] : null;
  const currentStatusNorm = normalizeStatus(currentAttempt?.status, currentAttempt?.submitted_at);
  const currentIsReadOnly = !!currentQ && isDoneStatus(currentStatusNorm);

  /* ===================== Approved Modal wiring ===================== */
  const [showApprovedModal, setShowApprovedModal] = useState(false);

  const nextQid = useMemo(() => {
    if (!currentQ?.id || !milestones?.length) return null;
    const idx = milestones.findIndex((m) => m.id === currentQ.id);
    if (idx >= 0 && idx < milestones.length - 1) return milestones[idx + 1]?.id || null;
    return null;
  }, [milestones, currentQ?.id]);

  useEffect(() => {
    if (!currentQ?.id) return;
    if (!effectiveClassId || !effectiveStudentId) return;

    if (String(currentStatusNorm || "").toLowerCase() !== "approved") {
      setShowApprovedModal(false);
      return;
    }

    const reviewedAt = currentAttempt?.reviewed_at || "no_review";
    const key = approvedSeenKey(effectiveClassId, effectiveStudentId, currentQ.id, reviewedAt);
    const already = safeLsGet(key) === "1";

    if (!already) setShowApprovedModal(true);
  }, [currentQ?.id, currentStatusNorm, currentAttempt?.reviewed_at, effectiveClassId, effectiveStudentId]);

  const closeApprovedModal = useCallback(() => {
    if (!currentQ?.id || !effectiveClassId || !effectiveStudentId) {
      setShowApprovedModal(false);
      return;
    }
    const reviewedAt = currentAttempt?.reviewed_at || "no_review";
    safeLsSet(approvedSeenKey(effectiveClassId, effectiveStudentId, currentQ.id, reviewedAt), "1");
    setShowApprovedModal(false);
  }, [currentQ?.id, effectiveClassId, effectiveStudentId, currentAttempt?.reviewed_at]);

  const goNextFromApproved = useCallback(() => {
    if (nextQid) setActiveQid(nextQid);
    closeApprovedModal();
  }, [nextQid, closeApprovedModal]);

  const beginDrag = (which) => (evt) => {
    if (mode !== MODES.SUBTENDED) return;
    if (currentIsReadOnly) return;
    if (locksRef.current[which]) return;
    evt.preventDefault();
    evt.stopPropagation();
    dragRef.current = which;
    evt.currentTarget.setPointerCapture?.(evt.pointerId);
  };

  const onMove = useCallback(
    (evt) => {
      if (mode !== MODES.SUBTENDED || !dragRef.current) return;
      if (currentIsReadOnly) return;
      const p = clientToSvg(evt);
      const a = angleFromCenter(p);
      switch (dragRef.current) {
        case "A":
          if (!locksRef.current.A) setAngA(a);
          break;
        case "B":
          if (!locksRef.current.B) setAngB(a);
          break;
        case "C":
          if (!locksRef.current.C) setAngC(a);
          break;
        case "D":
          if (!locksRef.current.D) setAngD(a);
          break;
        default:
          break;
      }
    },
    [clientToSvg, angleFromCenter, mode, MODES.SUBTENDED, currentIsReadOnly]
  );

  const endDrag = useCallback(() => {
    if (mode !== MODES.SUBTENDED) return;
    dragRef.current = null;
  }, [mode, MODES.SUBTENDED]);

  /* ---- SUBTENDED paths & arcs ---- */
  const centralArc = makeMinorArc(cx, cy, 66, angA, angB);

  const arcC =
    cP && cQ
      ? makeMinorArc(C.x, C.y, 46, angleFromTo(C, cP), angleFromTo(C, cQ))
      : makeMinorArc(C.x, C.y, 46, angleFromTo(C, A), angleFromTo(C, B));

  const arcD =
    dP && dQ
      ? makeMinorArc(D.x, D.y, 46, angleFromTo(D, dP), angleFromTo(D, dQ))
      : makeMinorArc(D.x, D.y, 46, angleFromTo(D, A), angleFromTo(D, B));

  /* ===================== Ensure attempt row exists when student opens a question ===================== */
  const touchedRef = useRef(new Set()); // key: `${studentId}:${classId}:${code}`

  const currentCode = currentQ ? EXERCISE_CODE_BY_QID[currentQ.id] : null;

  useEffect(() => {
    if (!currentQ?.id || !currentCode) return;
    if (!effectiveClassId || !effectiveStudentId) return;

    // already have row
    if (attemptByQid?.[currentQ.id]) return;

    const key = `${effectiveStudentId}:${effectiveClassId}:${currentCode}`;
    if (touchedRef.current.has(key)) return;
    touchedRef.current.add(key);

    touchStarted({ studentId: effectiveStudentId, classId: effectiveClassId, exerciseCode: currentCode })
      .then((row) => {
        if (row?.id) {
          setAttemptByQid((prev) => ({ ...(prev || {}), [currentQ.id]: row }));
        }
      })
      .catch((e) => {
        console.warn("[CirclesPOC] touchStarted failed:", e);
      });
  }, [currentQ?.id, currentCode, effectiveClassId, effectiveStudentId, attemptByQid]);

  /* ===================== Submit (one OR all) ===================== */
  const isLastQuestion = useMemo(() => {
    if (!milestones?.length || !currentQ?.id) return false;
    return milestones[milestones.length - 1]?.id === currentQ.id;
  }, [milestones, currentQ?.id]);

  const pendingToSubmit = useMemo(() => {
    if (!effectiveClassId || !effectiveStudentId) return [];
    return (milestones || []).filter((m) => {
      const st = String(m?.status || "").toLowerCase().trim();
      const already = st === "submitted" || st === "approved";
      return m?.ready && !already;
    });
  }, [milestones, effectiveClassId, effectiveStudentId]);

  const canSubmitOne =
    !!effectiveClassId &&
    !!effectiveStudentId &&
    !!currentQ &&
    !!currentCode &&
    !!exerciseMetaByCode?.[currentCode]?.exerciseId &&
    currentQ.ready &&
    !isDoneStatus(currentStatusNorm) &&
    submittingQid !== currentQ.id &&
    submittingQid !== "__ALL__";

  const canSubmitAll =
    pendingToSubmit.length > 0 && submittingQid !== "__ALL__" && !!effectiveClassId && !!effectiveStudentId;

  const submitOneByMilestone = async (m, { batch = false } = {}) => {
    const code = EXERCISE_CODE_BY_QID[m.id];
    if (!m?.id || !code) return;

    setWorkflowErr("");
    if (!batch) setSubmittingQid(m.id);

    try {
      const payload = {
        qid: m.id,
        exercise_code: code,
        answer: answers?.[m.id] ?? null,
        diagram: m.diagram ?? null,

        // ✅ Only attach live telemetry for single-submit (accurate)
        telemetry: batch
          ? null
          : {
              centerDeg: centralDeg,
              inscribedC: inscC,
              inscribedD: inscD,
              angA,
              angB,
              angC,
              angD,
            },

        client_ts: new Date().toISOString(),
      };

      const attempt = await submitAttempt({
        studentId: effectiveStudentId,
        classId: effectiveClassId,
        exerciseCode: code,
        answers: { [m.id]: answers?.[m.id] ?? null },
        payload,
        submittedAnswer: answers?.[m.id] ?? null,
      });

      if (attempt) setAttemptByQid((prev) => ({ ...(prev || {}), [m.id]: attempt }));
    } catch (e) {
      console.error("[CirclesPOC] submitOne error:", e);
      setWorkflowErr(e?.message || String(e));
      throw e;
    } finally {
      if (!batch) setSubmittingQid(null);
    }
  };

  const submitAllPending = async () => {
    setWorkflowErr("");
    setSubmittingQid("__ALL__");

    try {
      for (const m of pendingToSubmit) {
        // eslint-disable-next-line no-await-in-loop
        await submitOneByMilestone(m, { batch: true });
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => setTimeout(r, 80));
      }
    } catch (e) {
      // already set in submitOne
    } finally {
      setSubmittingQid(null);
    }
  };

  const submitFromToolbar = async () => {
    if (!currentQ) return;

    if (isLastQuestion) {
      if (!canSubmitAll) return;
      await submitAllPending();
      return;
    }

    if (!canSubmitOne) return;
    await submitOneByMilestone(currentQ);
  };

  /* ---- Debug exerciseCode for bar ---- */
  const dbgExerciseCode = useMemo(() => {
    const override = dbgParams?.get("exerciseCode");
    if (override) return override;
    if (currentQ?.id) return EXERCISE_CODE_BY_QID[currentQ.id] || "CTR_Q1";
    return "CTR_Q1";
  }, [dbgParams, currentQ?.id, EXERCISE_CODE_BY_QID]);

  const safeSetAnswers = currentIsReadOnly ? () => {} : setAnswers;
  const safeResetAll = currentIsReadOnly ? () => {} : resetAll;

  return (
    <div className="geom-page">
      {/* ───────── Toolbar ───────── */}
      <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div className="tabs-mini">
          {MODE_TABS.map((t) => (
            <button key={t.key} type="button" className={pillMini(mode === t.key)} onClick={() => setMode(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="ms-bar" style={{ width: 120 }}>
          <div className="ms-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <button type="button" className="pill-outline-mini" onClick={() => setShowTasks((s) => !s)}>
          {showTasks ? "Hide tasks" : "Show tasks"}
        </button>

        <button
          type="button"
          className="pill-outline-mini"
          onClick={() => setShowProof(true)}
          disabled={mode !== MODES.SUBTENDED}
          title={mode !== MODES.SUBTENDED ? "Switch to Subtended to see the proof" : "Show proof"}
        >
          Proof
        </button>

        <button
          type="button"
          className="pill-outline-mini"
          onClick={submitFromToolbar}
          disabled={isLastQuestion ? !canSubmitAll : !canSubmitOne}
          title={
            !effectiveClassId || !effectiveStudentId
              ? "Missing classId/studentId (use StudentSwitcher or ?classId=...&studentId=...)"
              : isLastQuestion
              ? pendingToSubmit.length
                ? `Submit ${pendingToSubmit.length} pending answers for teacher review`
                : "Nothing pending to submit"
              : !currentQ
              ? "No question"
              : !currentCode || !exerciseMetaByCode?.[currentCode]?.exerciseId
              ? `Exercise code not found in exercises_poc: ${currentCode || "?"}`
              : !currentQ.ready
              ? "Answer not correct yet"
              : isDoneStatus(currentStatusNorm)
              ? "Already submitted"
              : "Submit this question for teacher review"
          }
        >
          {submittingQid === "__ALL__"
            ? "Submitting all…"
            : submittingQid === currentQ?.id
            ? "Submitting…"
            : isLastQuestion
            ? `Submit all (${pendingToSubmit.length})`
            : "Submit"}
        </button>

        {currentQ?.status ? (
          <span style={{ fontSize: 12, color: "#475569" }}>
            Status: <b>{currentQ.status}</b>
            {currentIsReadOnly ? <span style={{ marginLeft: 8 }}>(read-only)</span> : null}
          </span>
        ) : null}

        {workflowErr ? (
          <span style={{ color: "#b91c1c", fontSize: 12 }}>
            <b>workflow</b>:{" "}
            <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{workflowErr}</span>
          </span>
        ) : null}

        <AssignmentDebugBar enabled={dbgOn} classId={effectiveClassId} studentId={effectiveStudentId} exerciseCode={dbgExerciseCode} />
      </div>

      {/* ───────── Stepper ───────── */}
      {showTasks && (
        <QuestionStepper
          items={milestones}
          answers={answers}
          setAnswers={safeSetAnswers}
          onReset={safeResetAll}
          onDone={() => console.log("All questions submitted/approved!")}
          onActiveChange={setActiveQid}
          activeId={activeQid || preferredQid || null}
        />
      )}

      {/* ───────── Stage ───────── */}
      <div className="stage-panel">
        <div className="stage-viewport">
          <svg
            ref={svgRef}
            className="geom-stage"
            viewBox={`0 0 ${viewW} ${viewH}`}
            preserveAspectRatio="xMidYMid meet"
            style={{ touchAction: "none" }}
            onPointerMove={onMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            role="img"
            aria-label="Circle with center angle AOB and inscribed angles at C and D"
          >
            {/* grid */}
            <defs>
              <pattern id="grid-minor" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="1" />
              </pattern>
              <pattern id="grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />
              </pattern>
            </defs>

            {showLayer.grid && (
              <>
                <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-minor)" />
                <rect x="0" y="0" width={viewW} height={viewH} fill="url(#grid-major)" />
              </>
            )}

            {/* circle */}
            <circle cx={cx} cy={cy} r={R} fill="#fff" stroke="#0f172a" strokeWidth="2" />

            {/* radii OA, OB */}
            <path d={`M ${cx} ${cy} L ${A.x} ${A.y}`} stroke="#64748b" strokeWidth="2" fill="none" />
            <path d={`M ${cx} ${cy} L ${B.x} ${B.y}`} stroke="#64748b" strokeWidth="2" fill="none" />

            {/* central arc + label */}
            {showLayer.centralArc && (
              <>
                <path d={centralArc.d} stroke="#0ea5e9" strokeWidth="3" fill="none" />
                <text x={centralArc.mx} y={centralArc.my} textAnchor="middle" className="geom-label headline">
                  {`∠AOB ≈ ${Math.round(centralDeg)}°`}
                </text>
              </>
            )}

            {/* chord + rays */}
            {showLayer.chordAB && chP && chQ && (
              <path d={`M ${chP.x} ${chP.y} L ${chQ.x} ${chQ.y}`} stroke="#2563eb" strokeWidth="3" fill="none" />
            )}

            {showLayer.raysFromC && cP && cQ && (
              <>
                <path d={`M ${C.x} ${C.y} L ${cP.x} ${cP.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
                <path d={`M ${C.x} ${C.y} L ${cQ.x} ${cQ.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
              </>
            )}

            {showLayer.raysFromD && dP && dQ && (
              <>
                <path d={`M ${D.x} ${D.y} L ${dP.x} ${dP.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
                <path d={`M ${D.x} ${D.y} L ${dQ.x} ${dQ.y}`} stroke="#16a34a" strokeWidth="2" fill="none" />
              </>
            )}

            {/* inscribed arcs + labels */}
            {showLayer.inscribedAtC && (
              <>
                <path d={arcC.d} stroke="#16a34a" strokeWidth="3" fill="none" />
                <text x={arcC.mx} y={arcC.my} textAnchor="middle" className="geom-label">
                  ∠(at C) ≈ {Math.round(inscC)}°
                </text>
              </>
            )}

            {showLayer.inscribedAtD && (
              <>
                <path d={arcD.d} stroke="#f59e0b" strokeWidth="3" fill="none" />
                <text x={arcD.mx} y={arcD.my} textAnchor="middle" className="geom-label">
                  ∠(at D) ≈ {Math.round(inscD)}°
                </text>
              </>
            )}

            {/* center */}
            <circle cx={cx} cy={cy} r="4" fill="#0f172a" />
            <text x={cx + 10} y={cy + 4} className="geom-label">
              O
            </text>

            {/* draggable handles */}
            {!hiddenRef.current.A && (
              <>
                <circle className="geom-handle hit" cx={A.x} cy={A.y} r={18} fill="#1d4ed8" opacity="0.15" onPointerDown={beginDrag("A")} />
                <circle className="geom-handle sm" cx={A.x} cy={A.y} r={7} fill="#1d4ed8" onPointerDown={beginDrag("A")} />
                <text x={A.x + 12} y={A.y - 12} className="geom-label">
                  A
                </text>
              </>
            )}

            {!hiddenRef.current.B && (
              <>
                <circle className="geom-handle hit" cx={B.x} cy={B.y} r={18} fill="#16a34a" opacity="0.15" onPointerDown={beginDrag("B")} />
                <circle className="geom-handle sm" cx={B.x} cy={B.y} r={7} fill="#16a34a" onPointerDown={beginDrag("B")} />
                <text x={B.x + 12} y={B.y - 12} className="geom-label">
                  B
                </text>
              </>
            )}

            {!hiddenRef.current.C && (
              <>
                <circle className="geom-handle hit" cx={C.x} cy={C.y} r={18} fill="#0ea5e9" opacity="0.15" onPointerDown={beginDrag("C")} />
                <circle className="geom-handle sm" cx={C.x} cy={C.y} r={7} fill="#0ea5e9" onPointerDown={beginDrag("C")} />
                <text x={C.x + 12} y={C.y - 12} className="geom-label">
                  C
                </text>
              </>
            )}

            {!hiddenRef.current.D && (
              <>
                <circle className="geom-handle hit" cx={D.x} cy={D.y} r={18} fill="#f59e0b" opacity="0.15" onPointerDown={beginDrag("D")} />
                <circle className="geom-handle sm" cx={D.x} cy={D.y} r={7} fill="#f59e0b" onPointerDown={beginDrag("D")} />
                <text x={D.x + 12} y={D.y - 12} className="geom-label">
                  D
                </text>
              </>
            )}
          </svg>
        </div>
      </div>

      {/* ✅ Approved modal */}
      <ApprovedModal
        open={showApprovedModal}
        onClose={closeApprovedModal}
        onNext={goNextFromApproved}
        hasNext={!!nextQid}
        questionLabel={currentQ?.label}
        attempt={currentAttempt}
        answerValue={answers?.[currentQ?.id] ?? currentAttempt?.submitted_answer ?? null}
      />

      <ProofModal
        open={showProof}
        onClose={() => setShowProof(false)}
        geo={{ viewW, viewH, cx, cy, R, A, B, C, centralDeg, inscC, angA, angB }}
      />
    </div>
  );
}
