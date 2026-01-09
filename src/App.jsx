// src/App.jsx

import { Outlet, useLocation, useNavigate } from "react-router-dom";
import HeaderNav from "./HeaderNav";
import { useAuth } from "./auth/AuthProvider";

import StudentSwitcher from "./poc/StudentSwitcher";
import TeacherSwitcher from "./poc/TeacherSwitcher";

import { StudentProvider, useStudent } from "./student/StudentContext";
import { TeacherProvider, useTeacher } from "./teacher/TeacherContext";
import LanguageToggle from "./components/LanguageToggle";
import { useI18n } from "./i18n/I18nProvider";
import React, { useMemo, useEffect, useState, useCallback, useRef, useLayoutEffect } from "react";


function pickFirst(obj, keys) {
  if (!obj) return null;
  for (const k of keys) {
    const v = obj?.[k];
    if (v != null && String(v).trim() !== "") return v;
  }
  return null;
}

function safeSetLS(key, val) {
  try {
    if (val == null || String(val).trim() === "") window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(val));
  } catch {}
}

function safeDelLS(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {}
}

const readLS = (k) => {
  try {
    const v = window.localStorage.getItem(k);
    return v && String(v).trim() !== "" ? String(v).trim() : null;
  } catch {
    return null;
  }
};

const writeLS = (k, v) => {
  try {
    if (v == null || String(v).trim() === "") window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, String(v));
  } catch {}
};

const LS_KEYS_ALL = [
  "poc_mode",
  "poc_student_id",
  "poc_studentId",
  "poc_teacher_id",
  "poc_teacherId",
  "poc_class_id",
  "poc_classId",
  "poc_school_id",
  "poc_schoolId",
];

function ctxKeyFromStudent(ctx) {
  const studentId = pickFirst(ctx, ["student_id", "studentId", "id"]);
  const classId = pickFirst(ctx, ["class_id", "classId"]);
  const schoolId = pickFirst(ctx, ["school_id", "schoolId"]);
  const teacherId = pickFirst(ctx, ["teacher_id", "teacherId"]);
  return ["student", studentId, classId, schoolId, teacherId].join("|");
}

function ctxKeyFromTeacher(ctx) {
  const teacherId = pickFirst(ctx, ["teacher_id", "teacherId", "id"]);
  const classId = pickFirst(ctx, ["class_id", "classId"]);
  const schoolId = pickFirst(ctx, ["school_id", "schoolId"]);
  return ["teacher", teacherId, classId, schoolId].join("|");
}

function AppLayout() {
  const nav = useNavigate();
  const loc = useLocation();

  const { user, signOut, isAdmin, activeRole, activeProfile, loading: authLoading } = useAuth();

  const { studentCtx, setStudentCtx, clearStudent } = useStudent();
  const { teacherCtx, setTeacherCtx, clearTeacher } = useTeacher();

  const [dbgOn, setDbgOn] = useState(() => {
    try {
      return window.localStorage.getItem("poc_dbg") === "1";
    } catch {
      return false;
    }
  });

  const active = useMemo(() => {
    return loc.pathname.includes("triangles") ? "triangles" : "circles";
  }, [loc.pathname]);

  const onChange = (key) => {
    if (key === "circles") nav("/circles");
    if (key === "triangles") nav("/triangles");
  };

  // ---- header sub-tabs (Triangle) ----
  // ---- header sub-tabs (Triangle) ----
const TRI_TABS = [
  { key: "sum", label: "Angle Sum" },
  { key: "isosceles", label: "Isosceles" },
  { key: "exterior", label: "Exterior Angle" },
  { key: "mid", label: "Mid-Segment" },
  { key: "proportionality", label: "Proportionality" },
  { key: "bisector", label: "Angle Bisector" },
];

const normalizeTriMode = (v) => {
  const s = String(v || "").trim();
  // support legacy keys you used earlier
  if (s === "angleSum") return "sum";
  if (s === "exteriorAngle") return "exterior";
  if (s === "midSegment") return "mid";
  if (s === "angleBisector") return "bisector";
  return s || "sum";
};

// read current triMode from URL
const triMode = useMemo(() => {
  const qs = new URLSearchParams(loc.search);
  return normalizeTriMode(qs.get("triMode"));
}, [loc.search]);

// IMPORTANT: do NOT hardcode "/triangles" (you have /student/circles etc)
// Always navigate on current pathname.
const setTriMode = useCallback(
  (nextMode) => {
    const qs = new URLSearchParams(loc.search);
    qs.set("triMode", normalizeTriMode(nextMode));

    // Recommended: reset question pointer when switching theorem subtype
    qs.delete("triQid");
    qs.delete("triQId"); // if you used different casing anywhere

    nav(`${loc.pathname}?${qs.toString()}`);
  },
  [loc.pathname, loc.search, nav]
);

const lang = useMemo(() => {
    const qs = new URLSearchParams(loc.search);
    const v = (qs.get("lang") || "en").trim(); // "en" | "hi"
    return v === "hi" ? "hi" : "en";
  }, [loc.search]);

  
  const setLang = useCallback(
    (nextLang) => {
      const qs = new URLSearchParams(loc.search);
      qs.set("lang", nextLang);
      nav(`${loc.pathname}?${qs.toString()}`, { replace: true });
    },
    [loc.pathname, loc.search, nav]
  );

const i18n = useI18n();

// ✅ Keep I18nProvider synced with the URL lang param
useEffect(() => {
  try {
    window.localStorage.setItem("poc_lang", lang);
  } catch {}

  try {
    if (typeof i18n?.setLang === "function") i18n.setLang(lang);
    else if (typeof i18n?.setLocale === "function") i18n.setLocale(lang);
    else if (typeof i18n?.setLanguage === "function") i18n.setLanguage(lang);
  } catch (e) {
    console.warn("[App] i18n lang sync failed:", e);
  }
}, [lang, i18n]);



  

  const lastStudentKeyRef = useRef("");
  const lastTeacherKeyRef = useRef("");

  const onClearStudent = useCallback(() => {
    clearStudent();
    setStudentCtx(null);
    lastStudentKeyRef.current = "";
  }, [clearStudent, setStudentCtx]);

  const onClearTeacher = useCallback(() => {
    clearTeacher();
    setTeacherCtx(null);
    lastTeacherKeyRef.current = "";
  }, [clearTeacher, setTeacherCtx]);

  // ✅ IMPORTANT: avoid unstable function deps in effects by calling through refs
  const clearStudentRef = useRef(clearStudent);
  const clearTeacherRef = useRef(clearTeacher);
  useEffect(() => {
    clearStudentRef.current = clearStudent;
  }, [clearStudent]);
  useEffect(() => {
    clearTeacherRef.current = clearTeacher;
  }, [clearTeacher]);


  const headerRef = useRef(null);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const apply = () => {
      const h = Math.ceil(el.getBoundingClientRect().height || 56);
      document.documentElement.style.setProperty("--app-header-h", `${h}px`);
    };

    apply();

    const ro = new ResizeObserver(apply);
    ro.observe(el);
    window.addEventListener("resize", apply);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, []);


  // -------- STUDENT LOADED (admin impersonation only; clears teacher mode) --------
  const handleStudentLoaded = useCallback(
    (ctx) => {
      if (teacherCtx) {
        clearTeacherRef.current?.();
        setTeacherCtx(null);
      }

      if (!ctx) {
        setStudentCtx(null);
        lastStudentKeyRef.current = "";
        return;
      }

      const studentId = pickFirst(ctx, ["student_id", "studentId", "id"]);
      const classIdFromCtx = pickFirst(ctx, ["class_id", "classId"]);
      const teacherId = pickFirst(ctx, ["teacher_id", "teacherId"]);
      const schoolId = pickFirst(ctx, ["school_id", "schoolId"]);
      const name = pickFirst(ctx, ["name", "label", "studentName"]);

      const classIdFromLS = readLS("poc_class_id") || readLS("poc_classId");
      let classId = classIdFromCtx || classIdFromLS || null;

      if (classId && studentId && classId === studentId) {
        console.warn("[App] classId equals studentId — clearing poc_class_id from localStorage", {
          classId,
          studentId,
          ctx,
        });
        writeLS("poc_class_id", null);
        writeLS("poc_classId", null);
        classId = null;
      }

      const normalized = {
        ...ctx,
        student_id: studentId ?? ctx?.student_id ?? null,
        class_id: classId ?? ctx?.class_id ?? null,
        teacher_id: teacherId ?? ctx?.teacher_id ?? null,
        school_id: schoolId ?? ctx?.school_id ?? null,
        name: name ?? ctx?.name ?? null,
      };

      const key = [
        normalized.student_id,
        normalized.class_id,
        normalized.teacher_id,
        normalized.school_id,
        normalized.name,
      ].join("|");

      if (key && key === lastStudentKeyRef.current) return;
      lastStudentKeyRef.current = key;

      setStudentCtx((prev) => {
        const prevKey = ctxKeyFromStudent(prev);
        const nextKey = ctxKeyFromStudent(normalized);
        if (prevKey === nextKey) return prev;
        return normalized;
      });
    },
    [teacherCtx, setTeacherCtx, setStudentCtx]
  );

  // -------- TEACHER LOADED (admin impersonation only; clears student mode) --------
  const handleTeacherLoaded = useCallback(
    (ctx) => {
      if (studentCtx) {
        clearStudentRef.current?.();
        setStudentCtx(null);
      }

      if (!ctx) {
        setTeacherCtx(null);
        lastTeacherKeyRef.current = "";
        return;
      }

      const teacherId = pickFirst(ctx, ["teacher_id", "teacherId", "id"]);
      const classId = pickFirst(ctx, ["class_id", "classId"]);
      const schoolId = pickFirst(ctx, ["school_id", "schoolId"]);
      const name = pickFirst(ctx, ["name", "label", "teacherName"]);

      const normalized = {
        ...ctx,
        teacher_id: teacherId ?? ctx?.teacher_id ?? null,
        class_id: classId ?? ctx?.class_id ?? null,
        school_id: schoolId ?? ctx?.school_id ?? null,
        name: name ?? ctx?.name ?? null,
      };

      const key = [normalized.teacher_id, normalized.class_id, normalized.school_id, normalized.name].join("|");
      if (key && key === lastTeacherKeyRef.current) return;
      lastTeacherKeyRef.current = key;

      setTeacherCtx((prev) => {
        const prevKey = ctxKeyFromTeacher(prev);
        const nextKey = ctxKeyFromTeacher(normalized);
        if (prevKey === nextKey) return prev;
        return normalized;
      });
    },
    [studentCtx, setStudentCtx, setTeacherCtx]
  );

  // ✅ Clear contexts and POC LS when user logs out
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      onClearStudent();
      onClearTeacher();
      LS_KEYS_ALL.forEach(safeDelLS);
    }
  }, [authLoading, user, onClearStudent, onClearTeacher]);

  // ✅ NON-ADMIN: apply context from auth profile ONCE per identity change (prevents loops)
  const appliedAuthCtxKeyRef = useRef("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;

    if (isAdmin) {
      appliedAuthCtxKeyRef.current = ""; // admin can impersonate; don't lock
      return;
    }

    const role = activeRole || "";
    if (!role) return;

    if (role === "teacher") {
      const desired = {
        teacher_id: activeProfile?.teacher_id ?? null,
        class_id: activeProfile?.class_id ?? null,
        school_id: activeProfile?.school_id ?? null,
        name: "Teacher",
        label: "Teacher",
      };

      const desiredKey = ctxKeyFromTeacher(desired);
      if (desiredKey === appliedAuthCtxKeyRef.current) return;

      const currentTeacherKey = ctxKeyFromTeacher(teacherCtx);
      const currentStudentKey = ctxKeyFromStudent(studentCtx);

      if (currentStudentKey !== "student||||") {
        clearStudentRef.current?.();
        setStudentCtx(null);
      }

      if (currentTeacherKey !== desiredKey) {
        setTeacherCtx((prev) => {
          const prevKey = ctxKeyFromTeacher(prev);
          if (prevKey === desiredKey) return prev;
          return desired;
        });
      }

      appliedAuthCtxKeyRef.current = desiredKey;
      return;
    }

    if (role === "student") {
      const desired = {
        student_id: activeProfile?.student_id ?? null,
        class_id: activeProfile?.class_id ?? null,
        school_id: activeProfile?.school_id ?? null,
        teacher_id: activeProfile?.teacher_id ?? null,
        name: "Student",
        label: "Student",
        studentName: "Student",
      };

      const desiredKey = ctxKeyFromStudent(desired);
      if (desiredKey === appliedAuthCtxKeyRef.current) return;

      const currentTeacherKey = ctxKeyFromTeacher(teacherCtx);
      const currentStudentKey = ctxKeyFromStudent(studentCtx);

      if (currentTeacherKey !== "teacher|||") {
        clearTeacherRef.current?.();
        setTeacherCtx(null);
      }

      if (currentStudentKey !== desiredKey) {
        setStudentCtx((prev) => {
          const prevKey = ctxKeyFromStudent(prev);
          if (prevKey === desiredKey) return prev;
          return desired;
        });
      }

      appliedAuthCtxKeyRef.current = desiredKey;
      return;
    }

    if (appliedAuthCtxKeyRef.current !== "cleared") {
      clearStudentRef.current?.();
      clearTeacherRef.current?.();
      setStudentCtx(null);
      setTeacherCtx(null);
      appliedAuthCtxKeyRef.current = "cleared";
    }
  }, [
    authLoading,
    user,
    isAdmin,
    activeRole,
    activeProfile?.student_id,
    activeProfile?.teacher_id,
    activeProfile?.class_id,
    activeProfile?.school_id,
    studentCtx,
    teacherCtx,
    setStudentCtx,
    setTeacherCtx,
  ]);

  // ✅ Route guard: student should not access teacher pages; teacher should not access student pages
  useEffect(() => {
    if (authLoading) return;
    if (!user) return;
    if (isAdmin) return;

    if (activeRole === "student" && loc.pathname.startsWith("/teacher")) {
      nav("/circles", { replace: true });
    }
    if (activeRole === "teacher" && loc.pathname.startsWith("/student")) {
      nav("/teacher/approvals", { replace: true });
    }
  }, [authLoading, user, isAdmin, activeRole, loc.pathname, nav]);

  // ✅ SINGLE SOURCE OF TRUTH -> localStorage (no setState here, safe)
  useEffect(() => {
    const mode = studentCtx ? "student" : teacherCtx ? "teacher" : null;

    if (!mode) {
      LS_KEYS_ALL.forEach(safeDelLS);
      return;
    }

    safeSetLS("poc_mode", mode);

    if (mode === "student") {
      const studentId = pickFirst(studentCtx, ["student_id", "studentId", "id"]);
      const classId = pickFirst(studentCtx, ["class_id", "classId"]);
      const teacherId = pickFirst(studentCtx, ["teacher_id", "teacherId"]);
      const schoolId = pickFirst(studentCtx, ["school_id", "schoolId"]);

      safeSetLS("poc_student_id", studentId);
      safeSetLS("poc_studentId", studentId);

      safeSetLS("poc_class_id", classId);
      safeSetLS("poc_classId", classId);

      safeSetLS("poc_teacher_id", teacherId);
      safeSetLS("poc_teacherId", teacherId);

      safeSetLS("poc_school_id", schoolId);
      safeSetLS("poc_schoolId", schoolId);
      return;
    }

    const teacherId = pickFirst(teacherCtx, ["teacher_id", "teacherId", "id"]);
    const classId = pickFirst(teacherCtx, ["class_id", "classId"]);
    const schoolId = pickFirst(teacherCtx, ["school_id", "schoolId"]);

    safeSetLS("poc_teacher_id", teacherId);
    safeSetLS("poc_teacherId", teacherId);

    safeSetLS("poc_class_id", classId);
    safeSetLS("poc_classId", classId);

    safeSetLS("poc_school_id", schoolId);
    safeSetLS("poc_schoolId", schoolId);

    safeDelLS("poc_student_id");
    safeDelLS("poc_studentId");
  }, [studentCtx, teacherCtx]);

  const toggleDbg = () => {
    const next = !dbgOn;
    setDbgOn(next);
    try {
      window.localStorage.setItem("poc_dbg", next ? "1" : "0");
    } catch {}
  };

  const showImpersonation = isAdmin && !authLoading;

  const canSeeStudentDashboard = isAdmin || activeRole === "student";
  const canSeeTeacherDashboard = isAdmin || activeRole === "teacher";

  const headerDisplayName = useMemo(() => {
    if (!user) return "Not signed in";
    if (activeRole === "teacher") return teacherCtx?.name || "Teacher";
    if (activeRole === "student") return studentCtx?.name || "Student";
    return "User";
  }, [user, activeRole, teacherCtx?.name, studentCtx?.name]);

  const headerEmail = user?.email || "";

  return (
    <div style={{ minHeight: "100dvh", background: "#F8FAFC" }}>
      {/* ✅ ONE merged sticky header row */}
      <div ref={headerRef} style={{ position: "sticky", top: 0, zIndex: 50, background: "#fff" }}>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "8px 12px",
            borderBottom: "1px solid #E2E8F0",
          }}
        >
          {/* LEFT: Title + Circles/Triangles toggle */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "0 0 auto" }}>
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: "#0f172a",
                whiteSpace: "nowrap",
              }}
            >
              {active === "triangles" ? "Triangle Theorems" : "Circle Theorems"}
            </div>

            <div className="tabs-mini" style={{ flexWrap: "nowrap" }}>
              <button
                type="button"
                className={`pill-mini ${active === "circles" ? "on" : ""}`}
                onClick={() => onChange("circles")}
              >
                Circles
              </button>
              <button
                type="button"
                className={`pill-mini ${active === "triangles" ? "on" : ""}`}
                onClick={() => onChange("triangles")}
              >
                Triangles
              </button>
            </div>
          </div>

          {/* MIDDLE: User chip + tools (single row; horizontal scroll if tight) */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flex: "1 1 auto",
              minWidth: 0,
              overflowX: "auto",
              WebkitOverflowScrolling: "touch",
              paddingBottom: 2,
              whiteSpace: "nowrap",
            }}
          >
            {/* User chip (email hidden; shows on hover via title/data-email) */}
            <div className="user-chip" style={{ flex: "0 0 auto" }}>
              <span
                className="user-avatar"
                data-email={headerEmail || ""}
                title={headerEmail || ""}
                aria-label={headerEmail || "User"}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M12 12a4 4 0 1 0-4-4a4 4 0 0 0 4 4Zm0 2c-4.42 0-8 2-8 4.5V20h16v-1.5C20 16 16.42 14 12 14Z"
                  />
                </svg>
              </span>

              <div className="user-meta">
                <div className="user-name">{headerDisplayName}</div>
                <div className="user-sub">
                  Role: <b>{activeRole || "—"}</b>
                  {isAdmin ? <span style={{ color: "#64748b" }}> • Admin</span> : null}
                </div>
              </div>
            </div>

            {/* Admin impersonation tools only */}
            {showImpersonation ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "0 0 auto" }}>
                <TeacherSwitcher onTeacherLoaded={handleTeacherLoaded} />
                <StudentSwitcher onStudentLoaded={handleStudentLoaded} />
              </div>
            ) : null}

            {/* Debug button (optional; keep if you still want it visible) */}
            <button
              type="button"
              onClick={toggleDbg}
              style={{
                padding: "6px 10px",
                borderRadius: 10,
                border: "1px solid #CBD5E1",
                background: dbgOn ? "#0f172a" : "#fff",
                color: dbgOn ? "#fff" : "#0f172a",
                cursor: "pointer",
                fontSize: 12,
                whiteSpace: "nowrap",
                flex: "0 0 auto",
              }}
              title="POC debug: show overlay"
            >
              Debug: {dbgOn ? "ON" : "OFF"}
            </button>

            {canSeeStudentDashboard ? (
              <button
                type="button"
                onClick={() => nav("/student")}
                style={{
                  padding: "6px 10px",
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  background: "#fff",
                  cursor: "pointer",
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  flex: "0 0 auto",
                }}
              >
                Student Dashboard
              </button>
            ) : null}

            {canSeeTeacherDashboard ? (
              <button
                type="button"
                onClick={() => nav("/teacher/approvals")}
                style={{
                  padding: "6px 10px",
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  background: "#fff",
                  cursor: "pointer",
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  flex: "0 0 auto",
                }}
              >
                Teacher Dashboard
              </button>
            ) : null}
          </div>

          {/* RIGHT: triangle tabs + language + login/logout */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "0 0 auto" }}>
            {/* ✅ Triangle sub-type tabs (only when on triangles) */}
            {active === "triangles" ? (
              <div className="tabs-mini" style={{ flexWrap: "nowrap", flex: "0 0 auto" }}>
                {TRI_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`pill-mini ${triMode === t.key ? "on" : ""}`}
                    onClick={() => setTriMode(t.key)}
                    style={{ whiteSpace: "nowrap" }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : null}

            {/* ✅ Language toggle (only when on triangles) */}
                {active === "triangles" ? (  <LanguageToggle value={lang} onChange={setLang} /> ): null}


            {!user ? (
              <button
                type="button"
                onClick={() => nav("/login")}
                style={{
                  padding: "6px 10px",
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  background: "#fff",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                Login
              </button>
            ) : (
              <button
                type="button"
                onClick={() => signOut()}
                style={{
                  padding: "6px 10px",
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  background: "#fff",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                Logout
              </button>
            )}
          </div>
        </div>
      </div>

      <Outlet />
    </div>
  );
}

export default function App() {
  return (
    <StudentProvider>
      <TeacherProvider>
        <AppLayout />
      </TeacherProvider>
    </StudentProvider>
  );
}
