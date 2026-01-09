// src/student/StudentContext.jsx
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const StudentContext = createContext(null);

const STORAGE_KEY = "geoshapes.selectedStudent";

export function StudentProvider({ children }) {
  const [studentCtx, setStudentCtx] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (studentCtx) localStorage.setItem(STORAGE_KEY, JSON.stringify(studentCtx));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, [studentCtx]);

  const value = useMemo(
    () => ({
      studentCtx,
      setStudentCtx,
      clearStudent: () => setStudentCtx(null),
    }),
    [studentCtx]
  );

  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent must be used inside <StudentProvider />");
  return ctx;
}
