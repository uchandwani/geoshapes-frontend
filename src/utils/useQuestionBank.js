import { useMemo, useRef, useState, useCallback } from "react";

/**
 * Ensures a stable, per-mode sequence.
 * - Pass an array of questions for the current mode.
 * - Keeps index across rerenders; when mode changes, resets to 0 unless you pass keepIndex.
 */
export default function useQuestionBank(questions, { keepIndex = false } = {}) {
  const bankRef = useRef(questions);
  const [idx, setIdx] = useState(0);

  // When the input list changes (e.g., switching modes), reset unless keeping index.
  useMemo(() => {
    if (bankRef.current !== questions) {
      bankRef.current = questions;
      if (!keepIndex) setIdx(0);
      else setIdx((i) => Math.min(i, Math.max(0, questions.length - 1)));
    }
  }, [questions, keepIndex]);

  const next = useCallback(() => {
    setIdx((i) => (i + 1) % (bankRef.current.length || 1));
  }, []);

  const prev = useCallback(() => {
    setIdx((i) => (i - 1 + (bankRef.current.length || 1)) % (bankRef.current.length || 1));
  }, []);

  return {
    current: bankRef.current[idx],
    index: idx,
    count: bankRef.current.length,
    next,
    prev,
    setIndex: setIdx,
  };
}
