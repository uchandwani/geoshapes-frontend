// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";

import App from "./App.jsx";

// Pages
import CirclesPOC from "./CirclesPOC.jsx";
import TrianglesPOC from "./TrianglesPOC.jsx";

// i18n
import { I18nProvider } from "./i18n/I18nProvider";

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />, // your shell with <HeaderNav /> + <Outlet />
    children: [
      { index: true, element: <Navigate to="/circles" replace /> },
      { path: "circles", element: <CirclesPOC /> },
      { path: "triangles", element: <TrianglesPOC /> },
    ],
  },
  { path: "*", element: <Navigate to="/circles" replace /> },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <I18nProvider defaultLang="en">{/* set "hi" to default to Hindi */}
      <RouterProvider router={router} />
    </I18nProvider>
  </React.StrictMode>
);
