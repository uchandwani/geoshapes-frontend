// src/auth/RequireRole.jsx
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

const roleHome = (role) => {
  if (role === "teacher") return "/teacher";
  if (role === "student") return "/student";
  return "/circles";
};

export default function RequireRole({ allow = [], children }) {
  const { loading, activeRole, isAdmin } = useAuth();
  const loc = useLocation();

  if (loading) return <div style={{ padding: 16 }}>Loading…</div>;

  // admin can do everything
  if (isAdmin) return children;

  if (!allow.includes(activeRole)) {
    return <Navigate to={roleHome(activeRole)} replace state={{ from: loc }} />;
  }

  return children;
}
