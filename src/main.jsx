// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider, Navigate, Outlet } from "react-router-dom";

import App from "./App.jsx";

// Pages
import CirclesPOC from "./CirclesPOC.jsx";
import TrianglesPOC from "./TrianglesPOC.jsx";

import { I18nProvider } from "./i18n/I18nProvider";

import Login from "./pages/Login.jsx";
import RequireAuth from "./auth/RequireAuth.jsx";
import RequireRole from "./auth/RequireRole.jsx";
import { AuthProvider, useAuth } from "./auth/AuthProvider.jsx";

import StudentDashboard from "./pages/StudentDashboard.jsx";
import StudentAttempt from "./pages/StudentAttempt.jsx";

// Teacher pages
import TeacherDashboard from "./teacher/TeacherDashboard.jsx";
import TeacherPendingApprovals from "./teacher/TeacherPendingApprovals.jsx";

/** Student-only layout so /student can have its own index redirect */
function StudentLayout() {
  return <Outlet />;
}

/** Teacher-only layout so /teacher can have nested pages */
function TeacherLayout() {
  return <Outlet />;
}

/**
 * ✅ Root fix:
 * Ensure teacher approvals receives teacherCtx from AuthProvider (single source of truth).
 * This is the missing wiring that caused: "teacherCtx.class_id missing"
 */
function TeacherApprovalsPage() {
  const { teacherCtx } = useAuth();
  return <TeacherPendingApprovals teacherCtx={teacherCtx} />;
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      // Root
      { index: true, element: <Navigate to="/circles" replace /> },
      { path: "login", element: <Login /> },

      // Authenticated (all roles) pages
      {
        path: "circles",
        element: (
          <RequireAuth>
            <CirclesPOC />
          </RequireAuth>
        ),
      },
      {
        path: "triangles",
        element: (
          <RequireAuth>
            <TrianglesPOC />
          </RequireAuth>
        ),
      },

      // Student-only area (✅ /student now redirects to /student/circles by default)
      {
        path: "student",
        element: (
          <RequireAuth>
            <RequireRole allow={["student"]}>
              <StudentLayout />
            </RequireRole>
          </RequireAuth>
        ),
        children: [
          // ✅ Default landing for students
          { index: true, element: <Navigate to="circles" replace /> },

          // Optional: dashboard still available
          { path: "dashboard", element: <StudentDashboard /> },

          // Student exercise pages
          { path: "circles", element: <CirclesPOC /> },
          { path: "triangles", element: <TrianglesPOC /> },

          // Attempt details
          { path: "attempt/:attemptId", element: <StudentAttempt /> },
        ],
      },

      // Teacher-only area
      {
        path: "teacher",
        element: (
          <RequireAuth>
            <RequireRole allow={["teacher"]}>
              <TeacherLayout />
            </RequireRole>
          </RequireAuth>
        ),
        children: [
          { index: true, element: <Navigate to="approvals" replace /> },
          { path: "approvals", element: <TeacherApprovalsPage /> },

          // keep dashboard route if you want it explicitly
          // { path: "dashboard", element: <TeacherDashboard /> },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/circles" replace /> },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <I18nProvider defaultLang="en">
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </I18nProvider>
  </React.StrictMode>
);
