// src/poc/StudentSwitcher.jsx
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { getSelectedStudentCode, setSelectedStudentCode } from "./studentSession";
import { useAuth } from "../auth/AuthProvider.jsx"; // adjust path if needed

export default function StudentSwitcher({ onStudentLoaded }) {
  const { isAdmin } = useAuth();

  const [students, setStudents] = useState([]);
  const [selectedCode, setSelectedCode] = useState(getSelectedStudentCode());
  const [ctx, setCtx] = useState(null);

  // Load list for dropdown (admin only)
  useEffect(() => {
    if (!isAdmin) return;

    (async () => {
      const { data, error } = await supabase
        .from("students_poc")
        .select("code, name")
        .order("code", { ascending: true });

      if (!error) setStudents(data || []);
    })();
  }, [isAdmin]);

  // Load selected student's full context (admin only)
  useEffect(() => {
    if (!isAdmin) return;

    if (!selectedCode) {
      setCtx(null);
      onStudentLoaded?.(null);
      return;
    }

    (async () => {
      const { data, error } = await supabase
        .from("students_poc")
        .select(
          `
          id, code, name, school_id, teacher_id,
          teacher:teachers_poc (
            id, code, school_id, class_id,
            school:schools_poc ( id, code, name ),
            class:classes_poc ( id, code, name, grade )
          )
        `
        )
        .eq("code", selectedCode)
        .single();

      if (error) {
        console.error("Failed to load student context:", error);
        setCtx(null);
        onStudentLoaded?.(null);
        return;
      }

      const resolvedClassId = data?.teacher?.class_id || data?.teacher?.class?.id || null;
      const resolvedTeacherId = data?.teacher_id || data?.teacher?.id || null;
      const resolvedSchoolId = data?.school_id || data?.teacher?.school_id || data?.teacher?.school?.id || null;

      const normalized = {
        ...data,
        student_id: data?.id ?? null,
        class_id: resolvedClassId,
        teacher_id: resolvedTeacherId,
        school_id: resolvedSchoolId,

        studentId: data?.id ?? null,
        classId: resolvedClassId,
        teacherId: resolvedTeacherId,
        schoolId: resolvedSchoolId,

        label: `${data.code} — ${data.name}`,
        studentName: data.name,
      };

      setCtx(normalized);
      onStudentLoaded?.(normalized);
    })();
  }, [isAdmin, selectedCode, onStudentLoaded]);

  const info = useMemo(() => {
    if (!ctx) return null;
    const school = ctx.teacher?.school;
    const klass = ctx.teacher?.class;
    const teacher = ctx.teacher;

    return {
      studentLabel: `${ctx.code} — ${ctx.name}`,
      schoolLabel: school ? `${school.code} (${school.name})` : "—",
      classLabel: klass ? `${klass.code} (${klass.name})` : "—",
      teacherLabel: teacher ? `${teacher.code}` : "—",
      schoolId: ctx.school_id,
      classId: ctx.class_id,
    };
  }, [ctx]);

  // ✅ admin-only UI
  if (!isAdmin) return null;

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 10 }}>
      <label style={{ fontSize: 12, opacity: 0.8 }}>Student Mode:</label>

      <select
        value={selectedCode}
        onChange={(e) => {
          const code = e.target.value;
          setSelectedCode(code);
          setSelectedStudentCode(code);
        }}
        style={{ padding: "6px 8px" }}
      >
        <option value="">Select student…</option>
        {students.map((s) => (
          <option key={s.code} value={s.code}>
            {s.code} — {s.name}
          </option>
        ))}
      </select>

      {info ? (
        <div style={{ marginLeft: "auto", fontSize: 12, opacity: 0.9 }}>
          <b>{info.studentLabel}</b>{" "}
          <span style={{ marginLeft: 10 }}>School: {info.schoolLabel}</span>
          <span style={{ marginLeft: 10 }}>Class: {info.classLabel}</span>
          <span style={{ marginLeft: 10 }}>Teacher: {info.teacherLabel}</span>
          <div style={{ fontSize: 11, opacity: 0.75, marginTop: 2 }}>
            school_id: {String(info.schoolId).slice(0, 8)}… &nbsp;|&nbsp; class_id:{" "}
            {String(info.classId).slice(0, 8)}…
          </div>
        </div>
      ) : (
        <div style={{ marginLeft: "auto", fontSize: 12, opacity: 0.7 }}>
          (Select a student to simulate student login)
        </div>
      )}
    </div>
  );
}
