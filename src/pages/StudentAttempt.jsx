// src/pages/StudentAttempt.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

const isUuid = (v) =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

export default function StudentAttempt() {
  const nav = useNavigate();
  const { attemptId } = useParams();

  const safeAttemptId = useMemo(() => (isUuid(attemptId) ? attemptId : null), [attemptId]);

  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(null);
  const [exercise, setExercise] = useState(null);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    let alive = true;

    (async () => {
      setLoading(true);
      setErrMsg("");

      if (!safeAttemptId) {
        setLoading(false);
        setErrMsg("Missing/invalid attempt id in URL. Returning to dashboard…");
        setTimeout(() => nav("/student", { replace: true }), 300);
        return;
      }

      try {
        // 1) Load attempt
        const { data: a, error: aErr } = await supabase
          .from("exercise_attempts_poc")
          .select("id, exercise_id, attempt_no, status, answers, score, started_at, submitted_at, feedback")
          .eq("id", safeAttemptId)
          .maybeSingle();

        if (aErr) throw aErr;
        if (!a) throw new Error("Attempt not found");

        // 2) Load exercise
        const { data: ex, error: exErr } = await supabase
          .from("exercises_poc")
          .select("id, code, title, module, topic, difficulty")
          .eq("id", a.exercise_id)
          .maybeSingle();

        if (exErr) throw exErr;

        if (!alive) return;
        setAttempt(a);
        setExercise(ex || null);
      } catch (e) {
        console.error("[StudentAttempt] load error:", e);
        if (!alive) return;
        setErrMsg(e?.message || "Failed to load attempt");
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [safeAttemptId, nav]);

  if (loading) return <div style={{ padding: 16 }}>Loading attempt…</div>;

  if (errMsg) {
    return (
      <div style={{ padding: 16 }}>
        <div
          style={{
            background: "#FEE2E2",
            border: "1px solid #FCA5A5",
            padding: 10,
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          {errMsg}
        </div>
        <button onClick={() => nav("/student", { replace: true })}>Back to Student Dashboard</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={() => nav("/student")}>← Back</button>
        <h2 style={{ margin: 0 }}>
          {exercise?.code || "Exercise"} — {exercise?.title || ""}
        </h2>
      </div>

      <div style={{ marginTop: 10, fontSize: 13, opacity: 0.85 }}>
        <div><b>Attempt:</b> {attempt.id}</div>
        <div><b>Status:</b> {attempt.status}</div>
        <div><b>Attempt No:</b> {attempt.attempt_no}</div>
      </div>

      {/* TODO: render your actual solving UI here using attempt.answers etc */}
      <div style={{ marginTop: 16 }}>
        <pre style={{ background: "#f6f6f6", padding: 12, borderRadius: 8 }}>
          {JSON.stringify({ attempt, exercise }, null, 2)}
        </pre>
      </div>
    </div>
  );
}
