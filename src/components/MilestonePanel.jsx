// src/components/MilestonePanel.jsx
import React, { useEffect, useMemo, useState } from "react";

/**
 * MilestonePanel
 * Props:
 *  - storageKey: string  (e.g. "ms-subtended")
 *  - milestones: Array<{ id, label, hint?, check(telemetry, ctx): boolean }>
 *  - telemetry: any       (latest telemetry from the stage)
 *  - onAchieve?: (id) => void   // called once when a milestone flips to done
 */
export default function MilestonePanel({
  storageKey = "ms",
  milestones = [],
  telemetry,
  onAchieve,
}) {
  // load saved completion set
  const [doneSet, setDoneSet] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });

  // helper to persist
  const persist = (set) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(set)));
    } catch {}
  };

  // recompute which are done whenever telemetry changes
  useEffect(() => {
    if (!telemetry) return;
    let mutated = false;
    const next = new Set(doneSet);
    for (const ms of milestones) {
      if (!next.has(ms.id) && ms.check?.(telemetry, { doneSet })) {
        next.add(ms.id);
        mutated = true;
        onAchieve?.(ms.id);
      }
    }
    if (mutated) {
      setDoneSet(next);
      persist(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telemetry, milestones]);

  // progress
  const total = milestones.length || 0;
  const doneCount = doneSet.size;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div className="ms-panel">
      <div className="ms-progress">
        <div className="ms-progress-bar" style={{ width: `${pct}%` }} />
        <div className="ms-progress-text">{doneCount} / {total}</div>
      </div>

      <ul className="ms-list">
        {milestones.map((ms, i) => {
          const isDone = doneSet.has(ms.id);
          return (
            <li key={ms.id} className={`ms-item ${isDone ? "done" : "todo"}`}>
              <span className="ms-dot" aria-hidden />
              <div className="ms-body">
                <div className="ms-label">
                  {i + 1}. {ms.label}
                  {isDone && <span className="ms-pill">Done</span>}
                </div>
                {ms.hint ? <div className="ms-hint">{ms.hint}</div> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
