// src/lib/submissionsPOC.js
import { supabase } from "./supabaseClient";

/**
 * Canonical submissions API (POC)
 * Single source of truth: student_submissions_poc
 * Uses RPC functions for atomic "started" + "submitted" transitions.
 */

export async function touchStarted({ studentId, classId, exerciseCode, rubricKey = null }) {
  if (!studentId || !classId || !exerciseCode) {
    throw new Error("touchStarted missing studentId/classId/exerciseCode");
  }

  const { data, error } = await supabase.rpc("touch_student_submission_started", {
    p_student_id: studentId,
    p_class_id: classId,
    p_exercise_code: String(exerciseCode),
    p_rubric_key: rubricKey != null ? String(rubricKey) : null,
  });

  if (error) throw error;
  return data;
}

export async function markSubmitted({
  studentId,
  classId,
  exerciseCode,
  rubricKey = null,
  answerText = null,
  answerNumber = null,
  isCorrect = false,
}) {
  if (!studentId || !classId || !exerciseCode) {
    throw new Error("markSubmitted missing studentId/classId/exerciseCode");
  }

  const { data, error } = await supabase.rpc("mark_student_submission_submitted", {
    p_student_id: studentId,
    p_class_id: classId,
    p_exercise_code: String(exerciseCode),
    p_rubric_key: rubricKey != null ? String(rubricKey) : null,
    p_answer_text: answerText != null ? String(answerText) : null,
    p_answer_number: answerNumber != null ? Number(answerNumber) : null,
    p_is_correct: !!isCorrect,
  });

  if (error) throw error;
  return data;
}
