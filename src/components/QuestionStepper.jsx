// src/components/QuestionStepper.jsx
import React, { useMemo, useState } from "react";

export default function QuestionStepper({ items, answers, setAnswers, onReset, onDone }) {
  const total = items.length;
  const firstIdx = Math.max(0, items.findIndex(m => !m.done));
  const [idx, setIdx] = useState(firstIdx === -1 ? 0 : firstIdx);

  const cur = items[idx] ?? {};
  const doneCount = items.filter(m => m.done).length;
  const progressPct = (doneCount / Math.max(1,total)) * 100;

  const handleAnswer = (id, val) => setAnswers(a => ({ ...a, [id]: val }));

  const checkAndNext = () => {
    // if current is done (your .done flag), advance; otherwise stay
    const nextIdx = items.findIndex((m, i) => i > idx && !m.done);
    if (nextIdx !== -1) setIdx(nextIdx);
    else if (doneCount === total) onDone?.(); // optional callback
  };

  return (
    <div className="ms-compact">
      {/* header */}
      <div className="ms-top">
        <div className="ms-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressPct)}>
          <div className="ms-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <button type="button" className="btn-xs" onClick={onReset}>Reset</button>
      </div>

      {/* single card */}
      <div className="ms-row">
        <span className={`ms-dot ${cur.done ? "ok" : ""}`} />
        <div className="ms-col">
          <div className="ms-line">
            <span className="ms-label">Q{idx + 1} of {total} — {cur.label}</span>
            {cur.hint && <span className="ms-pill">Hint available</span>}
            {cur.done && <span className="ms-pill">Done</span>}
          </div>

          {cur.question && (
            <div className="ms-qrow">
              <span className="ms-q">{cur.question.prompt}</span>
              <div className="ms-ans">
                {cur.question.type === "mc" ? (
                  <div className="ms-radio-inline">
                    {cur.question.options.map((opt) => (
                      <label key={opt} className="ms-radio">
                        <input
                          type="radio"
                          name={`q-${cur.id}`}
                          value={opt}
                          checked={answers[cur.id] === opt}
                          onChange={(e) => handleAnswer(cur.id, e.target.value)}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    className="ms-input-xs"
                    placeholder="Ans…"
                    value={answers[cur.id] ?? ""}
                    onChange={(e) => handleAnswer(cur.id, e.target.value)}
                    inputMode="numeric"
                  />
                )}
              </div>
            </div>
          )}

          {/* controls */}
          <div className="ms-controls">
            <button
              type="button"
              className="btn-xs"
              onClick={() => setIdx(Math.max(0, idx - 1))}
              disabled={idx === 0}
            >
              Prev
            </button>
            <button
              type="button"
              className="btn-xs"
              onClick={checkAndNext}
              title="Checks completion flag and goes to next"
            >
              Check & Next
            </button>
            <span className="ms-hint">Auto-advance once correct ✓</span>
          </div>
        </div>
      </div>
    </div>
  );
}
