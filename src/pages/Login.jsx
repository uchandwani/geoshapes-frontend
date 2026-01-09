// src/pages/Login.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function Login() {
  const nav = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const routeByProfile = async () => {
    // 1) If no session, do nothing
    const { data: sessData, error: sessErr } = await supabase.auth.getSession();
    if (sessErr || !sessData?.session) return false;

    const userId = sessData.session.user?.id;
    if (!userId) return false;

    // 2) Pull role mapping (you already populated this table)
    const { data: profile, error: profErr } = await supabase
      .from("user_profiles_poc")
      .select("role, student_id, teacher_id, school_id, class_id")
      .eq("user_id", userId)
      .single();

    if (profErr || !profile?.role) {
      console.warn("[Login] No profile found for user_id", userId, profErr);
      // Fallback: let them into app, but you can also nav("/circles")
      nav("/circles", { replace: true });
      return true;
    }

    // 3) Persist minimal LS keys so existing pages keep working (POC compatibility)
    try {
      // Global “mode”
      window.localStorage.setItem("poc_mode", profile.role);

      // Shared class/school
      if (profile.school_id) {
        window.localStorage.setItem("poc_school_id", profile.school_id);
        window.localStorage.setItem("poc_schoolId", profile.school_id);
      } else {
        window.localStorage.removeItem("poc_school_id");
        window.localStorage.removeItem("poc_schoolId");
      }

      if (profile.class_id) {
        window.localStorage.setItem("poc_class_id", profile.class_id);
        window.localStorage.setItem("poc_classId", profile.class_id);
      } else {
        window.localStorage.removeItem("poc_class_id");
        window.localStorage.removeItem("poc_classId");
      }

      // Student keys
      if (profile.student_id) {
        window.localStorage.setItem("poc_student_id", profile.student_id);
        window.localStorage.setItem("poc_studentId", profile.student_id);
      } else {
        window.localStorage.removeItem("poc_student_id");
        window.localStorage.removeItem("poc_studentId");
      }

      // Teacher keys (compat + teacher-mode namespace)
      if (profile.teacher_id) {
        window.localStorage.setItem("poc_teacher_id", profile.teacher_id);
        window.localStorage.setItem("poc_teacherId", profile.teacher_id);

        window.localStorage.setItem("poc_teacher_mode_teacher_id", profile.teacher_id);
        window.localStorage.setItem("poc_teacher_mode_school_id", profile.school_id || "");
        window.localStorage.setItem("poc_teacher_mode_class_id", profile.class_id || "");
      } else {
        window.localStorage.removeItem("poc_teacher_id");
        window.localStorage.removeItem("poc_teacherId");

        window.localStorage.removeItem("poc_teacher_mode_teacher_id");
        window.localStorage.removeItem("poc_teacher_mode_school_id");
        window.localStorage.removeItem("poc_teacher_mode_class_id");
      }
    } catch (e) {
      console.warn("[Login] localStorage write failed", e);
    }

    // 4) Route
    if (profile.role === "teacher") {
      // default page for teacher dashboard
      nav("/teacher/approvals", { replace: true });
      return true;
    }

    if (profile.role === "student") {
      nav("/student", { replace: true });
      return true;
    }

    // admin fallback
    nav("/circles", { replace: true });
    return true;
  };

  // If already signed in, redirect AFTER render (no RouterProvider warning)
  useEffect(() => {
    let alive = true;

    (async () => {
      const ok = await routeByProfile();
      if (!alive) return;
      // ok already navigated; if not ok, stay on login
    })();

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav]);

  const signIn = async (e) => {
    e.preventDefault();
    setMsg("");
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;

      await routeByProfile();
    } catch (err) {
      setMsg(err?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const signUp = async () => {
    setMsg("");
    setLoading(true);

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) throw error;

      // If email confirmation is OFF, user is signed in immediately.
      // Even if confirmation is ON, we can show a message.
      const { data } = await supabase.auth.getSession();
      if (data?.session) {
        await routeByProfile();
      } else {
        setMsg("Sign up successful. Check your email to confirm (if enabled).");
      }
    } catch (err) {
      setMsg(err?.message || "Sign up failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 420, margin: "60px auto", padding: 16 }}>
      <h2 style={{ textAlign: "center", marginBottom: 16 }}>Login</h2>

      <form onSubmit={signIn}>
        <label style={{ display: "block", marginBottom: 6 }}>Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          autoComplete="email"
          required
          style={{ width: "100%", padding: 10, marginBottom: 12 }}
        />

        <label style={{ display: "block", marginBottom: 6 }}>Password</label>
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          autoComplete="current-password"
          required
          style={{ width: "100%", padding: 10, marginBottom: 12 }}
        />

        {msg ? (
          <div
            style={{
              background: "#FEE2E2",
              border: "1px solid #FCA5A5",
              padding: 10,
              borderRadius: 6,
              marginBottom: 12,
            }}
          >
            {msg}
          </div>
        ) : null}

        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" disabled={loading} style={{ padding: "8px 12px" }}>
            {loading ? "..." : "Sign In"}
          </button>

          <button
            type="button"
            onClick={signUp}
            disabled={loading}
            style={{ padding: "8px 12px" }}
          >
            {loading ? "..." : "Sign Up"}
          </button>
        </div>
      </form>

      <p style={{ marginTop: 12, fontSize: 12, opacity: 0.8 }}>
        (If email confirmation is OFF, Sign Up will log you in immediately.)
      </p>

      <p style={{ marginTop: 8, fontSize: 12, opacity: 0.8 }}>
        Tip: teachers land on <b>/teacher/approvals</b>, students land on <b>/student</b> (based on <code>user_profiles_poc</code>).
      </p>
    </div>
  );
}
