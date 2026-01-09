// src/poc/TeacherSwitcher.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../auth/AuthProvider.jsx"; // adjust path if needed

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

function isMissingRpcError(err) {
  const msg = String(err?.message || "");
  const code = String(err?.code || "");
  return code === "PGRST202" || msg.includes("PGRST202") || msg.toLowerCase().includes("not found");
}

function uniq(arr) {
  return Array.from(new Set((arr || []).filter(Boolean)));
}

export default function TeacherSwitcher({ onTeacherLoaded }) {
  const { isAdmin } = useAuth();

  // ✅ IMPORTANT: hooks must be declared BEFORE any conditional return
  const [schoolId, setSchoolId] = useState(() => {
    return readLS("poc_teacher_mode_school_id") || readLS("poc_school_id") || readLS("poc_schoolId") || "";
  });

  const [teachers, setTeachers] = useState([]);
  const [classMap, setClassMap] = useState({}); // { [class_id]: {id, code, name, grade} }
  const [loading, setLoading] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");

  useEffect(() => {
    // if not admin, don't persist/change teacher-mode keys
    if (!isAdmin) return;
    writeLS("poc_teacher_mode_school_id", schoolId || null);
  }, [isAdmin, schoolId]);

  const loadTeachers = useCallback(async () => {
    if (!isAdmin) return;

    const sid = (schoolId || "").trim();
    if (!sid) {
      setTeachers([]);
      setClassMap({});
      return;
    }

    setLoading(true);
    try {
      // 1) Prefer RPC
      const rpc = await supabase.rpc("get_teachers_for_school_poc", { p_school_id: sid });
      let rows = [];

      if (!rpc.error) {
        rows = Array.isArray(rpc.data) ? rpc.data : [];
      } else if (isMissingRpcError(rpc.error)) {
        // 2) Fallback to direct query
        const q = await supabase
          .from("teachers_poc")
          .select("id, code, name, school_id, class_id, created_at")
          .eq("school_id", sid)
          .order("code", { ascending: true });

        if (q.error) throw q.error;
        rows = Array.isArray(q.data) ? q.data : [];
      } else {
        throw rpc.error;
      }

      setTeachers(rows);

      // 3) Fetch referenced classes
      const classIds = uniq(rows.map((t) => t.class_id));
      if (classIds.length === 0) {
        setClassMap({});
        return;
      }

      const cq = await supabase.from("classes_poc").select("id, code, name, grade").in("id", classIds);
      if (cq.error) throw cq.error;

      const map = {};
      for (const c of cq.data || []) map[c.id] = c;
      setClassMap(map);
    } catch (e) {
      console.error("[TeacherSwitcher] loadTeachers failed:", e);
      setTeachers([]);
      setClassMap({});
    } finally {
      setLoading(false);
    }
  }, [isAdmin, schoolId]);

  useEffect(() => {
    if (!isAdmin) return;
    loadTeachers();
  }, [isAdmin, loadTeachers]);

  const options = useMemo(() => {
    return (teachers || []).map((t) => {
      const cls = t.class_id ? classMap[t.class_id] : null;

      const classBits = [];
      if (cls?.code) classBits.push(cls.code);
      if (cls?.name) classBits.push(cls.name);
      const gradePart = cls?.grade ? `Grade ${cls.grade}` : null;

      const classLabelCore = classBits.filter(Boolean).join(" — ");
      const classLabel =
        cls && (classLabelCore || gradePart)
          ? `Class: ${[classLabelCore, gradePart].filter(Boolean).join(" — ")}`
          : t.class_id
          ? "Class: (unknown class_id)"
          : "Class: —";

      const label = `${t.code} — ${t.name} • ${classLabel}`;

      return { id: t.id, label, raw: t, cls: cls || null };
    });
  }, [teachers, classMap]);

  const onPickTeacher = (teacherId) => {
    if (!isAdmin) return;

    setSelectedTeacherId(teacherId);

    if (!teacherId) {
      onTeacherLoaded?.(null);
      return;
    }

    const picked = options.find((o) => o.id === teacherId) || null;
    if (!picked) return;

    const t = picked.raw;
    const cls = picked.cls;

    const ctx = {
      teacher_id: t.id,
      id: t.id,
      code: t.code,
      name: t.name,
      school_id: t.school_id,
      class_id: t.class_id ?? null,
      class_code: cls?.code ?? null,
      class_name: cls?.name ?? null,
      class_grade: cls?.grade ?? null,
    };

    onTeacherLoaded?.(ctx);
  };

  // ✅ Now safe to hide UI without breaking hook order
  if (!isAdmin) return null;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <input
        value={schoolId}
        onChange={(e) => {
          setSchoolId(e.target.value);
          setSelectedTeacherId("");
          onTeacherLoaded?.(null);
        }}
        placeholder="School ID (uuid)"
        style={{
          width: 260,
          padding: "6px 10px",
          borderRadius: 10,
          border: "1px solid #CBD5E1",
          fontSize: 12,
        }}
      />

      <select
        value={selectedTeacherId}
        onChange={(e) => onPickTeacher(e.target.value)}
        disabled={!schoolId || loading}
        style={{
          padding: "6px 10px",
          borderRadius: 10,
          border: "1px solid #CBD5E1",
          background: "#fff",
          fontSize: 12,
          minWidth: 360,
        }}
        title={!schoolId ? "Enter School ID first" : "Select Teacher"}
      >
        <option value="">Normal Admin (no teacher)</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={loadTeachers}
        disabled={!schoolId || loading}
        style={{
          padding: "6px 10px",
          borderRadius: 10,
          border: "1px solid #CBD5E1",
          background: "#fff",
          cursor: !schoolId || loading ? "not-allowed" : "pointer",
          fontSize: 12,
        }}
      >
        {loading ? "Loading..." : "Refresh"}
      </button>
    </div>
  );
}
