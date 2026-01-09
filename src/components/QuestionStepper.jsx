// src/components/QuestionStepper.jsx
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";

export default function QuestionStepper({
  items = [],
  answers = {},
  setAnswers,
  onReset,
  onDone,
  onActiveChange,
  activeId = null,
}) {
  const total = items?.length ?? 0;

  const firstIncompleteIdx = useMemo(() => {
    if (!total) return 0;
    const i = items.findIndex((m) => !m?.done);
    return i === -1 ? 0 : i;
  }, [items, total]);

  const idToIdx = useMemo(() => {
    const map = new Map();
    (items || []).forEach((m, i) => {
      if (m?.id) map.set(m.id, i);
    });
    return map;
  }, [items]);

  const isControlled = activeId != null;

  const [idxState, setIdxState] = useState(() => {
    if (!total) return 0;
    if (activeId && idToIdx.has(activeId)) return idToIdx.get(activeId);
    return firstIncompleteIdx;
  });

  useEffect(() => {
    if (isControlled) return;
    setIdxState((prev) => {
      if (!total) return 0;
      const clamped = Math.min(total - 1, Math.max(0, prev));
      return clamped === prev ? prev : clamped;
    });
  }, [isControlled, total]);

  const idx = useMemo(() => {
    if (!total) return 0;

    if (isControlled) {
      const mapped = activeId && idToIdx.has(activeId) ? idToIdx.get(activeId) : null;
      if (typeof mapped === "number" && mapped >= 0 && mapped < total) return mapped;
      return firstIncompleteIdx;
    }

    return Math.min(total - 1, Math.max(0, idxState));
  }, [total, isControlled, activeId, idToIdx, firstIncompleteIdx, idxState]);

  const [hintOpen, setHintOpen] = useState(false);

  useEffect(() => {
    setHintOpen(false);
  }, [idx]);

  const cur = items[idx] ?? {};
  const doneCount = useMemo(() => (items || []).filter((m) => !!m?.done).length, [items]);
  const progressPct = (doneCount / Math.max(1, total)) * 100;

  const curStatus = String(cur?.status || "").toLowerCase().trim();
  const isLocked = curStatus === "submitted" || curStatus === "approved";

  const statusPills = useMemo(() => {
    const pills = [];
    if (cur.ready && !cur.done) pills.push({ text: "Correct" });

    if (curStatus === "submitted") pills.push({ text: "Submitted" });
    if (curStatus === "approved") pills.push({ text: "Approved" });
    if (curStatus === "rejected") pills.push({ text: "Rejected" });

    if (cur.done) pills.push({ text: "Done" });
    return pills;
  }, [cur.ready, cur.done, curStatus]);

  const handleAnswer = useCallback(
    (id, val) => setAnswers?.((a) => ({ ...(a || {}), [id]: val })),
    [setAnswers]
  );

  const gotoIndex = useCallback(
    (nextIdx) => {
      if (!total) return;
      const clamped = Math.min(total - 1, Math.max(0, nextIdx));
      const nextItem = items?.[clamped];
      const nextId = nextItem?.id ?? null;

      if (isControlled) {
        if (nextId && nextId !== activeId) onActiveChange?.(nextId);
        return;
      }

      setIdxState((prev) => (prev === clamped ? prev : clamped));
      if (nextId) onActiveChange?.(nextId);
    },
    [total, items, isControlled, onActiveChange, activeId]
  );

  const goNextUndone = useCallback(() => {
    if (!total) return;

    const nextIdx = items.findIndex((m, i) => i > idx && !m?.done);
    if (nextIdx !== -1) {
      gotoIndex(nextIdx);
      return;
    }

    if (doneCount === total) onDone?.();
    else gotoIndex(Math.min(total - 1, idx + 1));
  }, [total, items, idx, doneCount, onDone, gotoIndex]);

  const seenDoneRef = useRef(new Map());
  useEffect(() => {
    if (!cur?.id) return;

    const prevDone = seenDoneRef.current.get(cur.id);
    seenDoneRef.current.set(cur.id, !!cur.done);

    if (prevDone === undefined) return;
    if (prevDone === false && cur.done === true) {
      const nextIdx = items.findIndex((m, i) => i > idx && !m?.done);
      if (nextIdx !== -1) gotoIndex(nextIdx);
      else if (doneCount === total) onDone?.();
    }
  }, [cur?.id, cur?.done, items, idx, doneCount, total, onDone, gotoIndex]);

  if (!total) return null;

  return (
    <div className="ms-compact">
      <div className="ms-top">
        <div
          className="ms-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPct)}
        >
          <div className="ms-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <button
          type="button"
          className="btn-xs"
          onClick={() => {
            onReset?.();
            gotoIndex(firstIncompleteIdx);
          }}
        >
          Reset
        </button>
      </div>

      <div className="ms-row">
        <span className={`ms-dot ${cur.done ? "ok" : ""}`} />
        <div className="ms-col">
          <div className="ms-line">
            <span className="ms-label">
              Q{idx + 1} of {total} — {cur.label}
            </span>

            {cur.hint && (
              <button
                type="button"
                className="ms-pill"
                onClick={() => setHintOpen((o) => !o)}
                aria-expanded={hintOpen}
              >
                {hintOpen ? "Hide hint" : "Show hint"}
              </button>
            )}

            {statusPills.map((p, i) => (
              <span key={`${p.text}-${i}`} className="ms-pill">
                {p.text}
              </span>
            ))}
          </div>

          {hintOpen && cur.hint && (
            <div className="ms-hintbox" style={{ marginTop: 8 }}>
              {cur.hint}
            </div>
          )}

          {cur.question && (
            <div className="ms-qrow">
              <span className="ms-q">{cur.question.prompt}</span>

              <div className="ms-ans">
                {cur.question.type === "mc" ? (
                  <div className="ms-radio-inline">
                    {(cur.question.options || []).map((opt) => (
                      <label key={opt} className="ms-radio">
                        <input
                          type="radio"
                          name={`q-${cur.id}`}
                          value={opt}
                          checked={answers?.[cur.id] === opt}
                          onChange={(e) => handleAnswer(cur.id, e.target.value)}
                          disabled={!!cur.done || isLocked}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    className="ms-input-xs"
                    placeholder="Ans…"
                    value={answers?.[cur.id] ?? ""}
                    onChange={(e) => handleAnswer(cur.id, e.target.value)}
                    disabled={!!cur.done || isLocked}
                  />
                )}
              </div>
            </div>
          )}

          <div className="ms-controls">
            <button type="button" className="btn-xs" onClick={() => gotoIndex(idx - 1)} disabled={idx === 0}>
              Prev
            </button>

            <button type="button" className="btn-xs" onClick={goNextUndone}>
              Next
            </button>

            <span className="ms-hint">Auto-advance once done ✓</span>
          </div>
        </div>
      </div>
    </div>
  );
}
