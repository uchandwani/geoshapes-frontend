import React from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import HeaderNav from "./HeaderNav";

export default function App() {
  const nav = useNavigate();
  const loc = useLocation();

  // Which top tab is active?
  const active = loc.pathname.includes("triangles") ? "triangles" : "circles";

  const onChange = (key) => {
    if (key === "circles")   nav("/circles");
    if (key === "triangles") nav("/triangles");
  };

  return (
    <div style={{ minHeight: "100dvh", background: "#F8FAFC" }}>
      <HeaderNav active={active} onChange={onChange} />
      <Outlet />
    </div>
  );
}
