
import React, { useState, useEffect } from "react";

export default function QASection({ questions }) {
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);

  useEffect(() => { setStep(0); setAnswer(""); setFeedback(null); }, [questions]);

  function onSubmit() {
    const q = questions[step];
    const fb = q.rubric(answer.trim().toLowerCase());
    setFeedback(fb);
    setTimeout(() => {
      setStep((s) => Math.min(s + 1, questions.length - 1));
      setAnswer("");
      setTimeout(() => setFeedback(null), 1200);
    }, 350);
  }

  if (!questions?.length) return null;

  return (
    <div style={{
      background: "#fff", padding: "12px 16px 16px",
      borderTop: "1px solid #E2E8F0", boxShadow: "0 -4px 12px rgba(0,0,0,.06)"
    }}>
      <div style={{ fontSize: 12, color: "#64748B", marginBottom: 6 }}>
        Question {step + 1} of {questions.length}
      </div>
      <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
        {questions[step].prompt}
      </div>
      <input
        type="text"
        value={answer}
        placeholder={questions[step].placeholder}
        onChange={(e) => setAnswer(e.target.value)}
        style={{
          width: "100%", padding: "10px 12px", fontSize: 15,
          border: "1px solid #CBD5E1", borderRadius: 10, marginBottom: 10
        }}
      />
      <button
        onClick={onSubmit}
        style={{ background:"#2563EB", color:"#fff", border:0, padding:"10px 14px",
                 fontSize:16, borderRadius:10, width:"100%", cursor:"pointer" }}
      >
        Submit
      </button>

      {feedback && (
        <div style={{ marginTop: 10, fontSize: 14, color: feedback.ok ? "#16A34A" : "#0F172A" }}>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* tiny helpers you can also export if you like */
export const includesAny = (s, words) => words.some((w) => s.includes(w));
export const ok = (text) => ({ ok: true, text });
export const hint = (text) => ({ ok: false, text });
