// src/auth/AuthProvider.jsx
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabase } from "../lib/supabaseClient";

const AuthCtx = createContext(null);

const STORAGE_KEY = "geoshapes_active_role_v1";

const uniq = (arr) => Array.from(new Set((arr || []).filter(Boolean)));

const pickDefaultRole = ({ roles, isAdmin }) => {
  if (!roles || roles.length === 0) return "";

  if (isAdmin) {
    const saved = localStorage.getItem(STORAGE_KEY) || "";
    if (saved && roles.includes(saved)) return saved;
    if (roles.includes("admin")) return "admin";
    return roles[0];
  }

  // non-admin: hard lock to a real role
  if (roles.includes("teacher")) return "teacher";
  if (roles.includes("student")) return "student";
  return roles[0];
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profiles, setProfiles] = useState([]); // rows from user_profiles_poc
  const [activeRole, setActiveRole] = useState("");
  const [loadingProfiles, setLoadingProfiles] = useState(true);

  // NEW: hydrated role contexts (canonical truth from teachers_poc / students_poc)
  const [teacherCtx, setTeacherCtx] = useState(null);
  const [studentCtx, setStudentCtx] = useState(null);
  const [loadingCtx, setLoadingCtx] = useState(false);

  // 1) keep session in sync
  useEffect(() => {
    let alive = true;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      setSession(data?.session ?? null);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    return () => {
      alive = false;
      sub?.subscription?.unsubscribe?.();
    };
  }, []);

  // 2) load user_profiles_poc for the current user
  useEffect(() => {
    let alive = true;

    (async () => {
      setLoadingProfiles(true);

      try {
        if (!session?.user?.id) {
          if (!alive) return;
          setProfiles([]);
          setActiveRole("");
          setLoadingProfiles(false);
          return;
        }

        const { data, error } = await supabase
          .from("user_profiles_poc")
          .select("role, student_id, teacher_id, school_id, class_id, created_at")
          .eq("user_id", session.user.id)
          .order("created_at", { ascending: false });

        if (!alive) return;

        if (error) {
          console.error("[AuthProvider] user_profiles_poc load failed:", error);
          setProfiles([]);
          setActiveRole("");
          setLoadingProfiles(false);
          return;
        }

        const list = Array.isArray(data) ? data : [];
        setProfiles(list);

        const roles = uniq(list.map((p) => p.role));
        const isAdmin = roles.includes("admin");

        // non-admin must never keep a saved role
        if (!isAdmin) {
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {}
        }

        const nextRole = pickDefaultRole({ roles, isAdmin });

        // Only update if needed (prevents flicker / accidental overrides)
        setActiveRole((prev) => {
          if (!nextRole) return "";
          if (prev && roles.includes(prev)) {
            if (isAdmin) {
              const saved = localStorage.getItem(STORAGE_KEY) || "";
              if (saved && roles.includes(saved) && saved !== prev) return saved;
              return prev;
            }
            if (!isAdmin && prev !== nextRole) return nextRole;
            return prev;
          }
          return nextRole;
        });

        setLoadingProfiles(false);
      } catch (e) {
        console.error("[AuthProvider] load error:", e);
        if (!alive) return;
        setProfiles([]);
        setActiveRole("");
        setLoadingProfiles(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [session?.user?.id]);

  const roles = useMemo(() => uniq(profiles.map((p) => p.role)), [profiles]);
  const isAdmin = useMemo(() => roles.includes("admin"), [roles]);

  const activeProfile = useMemo(() => {
    return profiles.find((p) => p.role === activeRole) || profiles[0] || null;
  }, [profiles, activeRole]);

  // NEW: hydrate canonical teacher/student ctx using auth_user_id mapping
  useEffect(() => {
    let alive = true;

    (async () => {
      // reset on logout or role switch
      if (!session?.user?.id) {
        setTeacherCtx(null);
        setStudentCtx(null);
        setLoadingCtx(false);
        return;
      }

      // Only hydrate for the active role (keeps it fast and deterministic)
      if (activeRole !== "teacher" && activeRole !== "student") {
        setTeacherCtx(null);
        setStudentCtx(null);
        setLoadingCtx(false);
        return;
      }

      setLoadingCtx(true);

      try {
        if (activeRole === "teacher") {
          // Preferred: security definer RPC
          let row = null;

          const { data: rpcData, error: rpcErr } = await supabase.rpc("get_teacher_ctx_poc");
          if (!rpcErr) {
            row = Array.isArray(rpcData) ? (rpcData[0] ?? null) : (rpcData ?? null);
          } else {
            console.warn("[AuthProvider] get_teacher_ctx_poc RPC failed, falling back:", rpcErr);
          }

          // Fallback: direct select (may require RLS policy)
          if (!row) {
            const { data, error } = await supabase
              .from("teachers_poc")
              .select("id, code, name, class_id, school_id, auth_user_id")
              .eq("auth_user_id", session.user.id)
              .maybeSingle();
            if (error) throw error;
            row = data ?? null;
          }

          if (!alive) return;

          // Normalize to the shape your UI expects
          setTeacherCtx(
            row
              ? {
                  id: row.id,
                  teacher_id: row.id,
                  code: row.code,
                  name: row.name,
                  class_id: row.class_id,
                  school_id: row.school_id,
                  auth_user_id: row.auth_user_id,
                }
              : null
          );

          // Clear student ctx when teacher role is active
          setStudentCtx(null);
        }

        if (activeRole === "student") {
          // Optional: only if you also added students_poc.auth_user_id
          // If not added, we just keep studentCtx null and UI can rely on activeProfile.student_id
          let row = null;

          try {
            // If you later add a matching RPC, you can plug it here: get_student_ctx_poc()
            const { data, error } = await supabase
              .from("students_poc")
              .select("id, code, name, class_id, auth_user_id")
              .eq("auth_user_id", session.user.id)
              .maybeSingle();

            if (!error) row = data ?? null;
          } catch {
            // ignore (table may not have auth_user_id yet / RLS)
          }

          if (!alive) return;

          setStudentCtx(
            row
              ? {
                  id: row.id,
                  student_id: row.id,
                  code: row.code,
                  name: row.name,
                  class_id: row.class_id,
                  auth_user_id: row.auth_user_id,
                }
              : null
          );

          setTeacherCtx(null);
        }
      } catch (e) {
        console.error("[AuthProvider] role ctx hydrate error:", e);
        if (!alive) return;
        setTeacherCtx(null);
        setStudentCtx(null);
      } finally {
        if (!alive) return;
        setLoadingCtx(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [session?.user?.id, activeRole]);

  // Admin-only switcher
  const setActiveRoleSafe = useCallback(
    (role) => {
      if (!isAdmin) return;
      if (!role || !roles.includes(role)) return;
      setActiveRole(role);
      try {
        localStorage.setItem(STORAGE_KEY, role);
      } catch {}
    },
    [isAdmin, roles]
  );

  const signOut = useCallback(async () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    await supabase.auth.signOut();
  }, []);

  // Helpful: unified ctx for current role
  const activeCtx = useMemo(() => {
    if (activeRole === "teacher") return teacherCtx || activeProfile;
    if (activeRole === "student") return studentCtx || activeProfile;
    return activeProfile;
  }, [activeRole, teacherCtx, studentCtx, activeProfile]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,

      // IMPORTANT: loading includes ctx hydration now
      loading: loadingProfiles || loadingCtx,

      profiles,
      roles,

      isAdmin,
      activeRole,
      activeProfile,

      // NEW exports
      teacherCtx,
      studentCtx,
      activeCtx,

      setActiveRole: setActiveRoleSafe,
      signOut,
    }),
    [
      session,
      loadingProfiles,
      loadingCtx,
      profiles,
      roles,
      isAdmin,
      activeRole,
      activeProfile,
      teacherCtx,
      studentCtx,
      activeCtx,
      setActiveRoleSafe,
      signOut,
    ]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
