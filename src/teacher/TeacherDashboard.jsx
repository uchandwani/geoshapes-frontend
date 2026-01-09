// src/teacher/TeacherDashboard.jsx
import React from "react";
import { NavLink, Outlet, Navigate, useLocation } from "react-router-dom";

const linkStyle = ({ isActive }) => ({
  padding: "6px 10px",
  borderRadius: 10,
  border: "1px solid #CBD5E1",
  background: isActive ? "#0f172a" : "#fff",
  color: isActive ? "#fff" : "#0f172a",
  textDecoration: "none",
  fontSize: 12,
});

export default function TeacherDashboard() {
  const loc = useLocation();

  // If someone hits /teacher directly (no child), do a safe redirect.
  // (In your router we already do index -> approvals, but this keeps it robust.)
  if (loc.pathname === "/teacher" || loc.pathname === "/teacher/") {
    return <Navigate to="approvals" replace />;
  }

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        {/* IMPORTANT: these must match your router paths */}
        <NavLink to="approvals" style={linkStyle}>
          Pending approvals
        </NavLink>

        <NavLink to="history" style={linkStyle}>
          History
        </NavLink>

        <NavLink to="students" style={linkStyle}>
          Students
        </NavLink>
      </div>

      <Outlet />
    </div>
  );
}

/** Optional index route component (only if you want to use it in router) */
export function TeacherDashboardIndex() {
  return <Navigate to="approvals" replace />;
}
