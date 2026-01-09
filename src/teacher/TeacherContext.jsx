import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

const TeacherContext = createContext(null);

export function TeacherProvider({ children }) {
  const [teacherCtx, setTeacherCtx] = useState(null);

  const clearTeacher = useCallback(() => {
    setTeacherCtx(null);
  }, []);

  const value = useMemo(
    () => ({ teacherCtx, setTeacherCtx, clearTeacher }),
    [teacherCtx, clearTeacher]
  );

  return <TeacherContext.Provider value={value}>{children}</TeacherContext.Provider>;
}

export function useTeacher() {
  const ctx = useContext(TeacherContext);
  if (!ctx) throw new Error("useTeacher must be used within TeacherProvider");
  return ctx;
}
