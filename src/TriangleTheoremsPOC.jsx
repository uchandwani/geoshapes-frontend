// src/TrianglesPOC.jsx
import React, { useEffect, useRef, useState } from "react";
import { triangleTheoremsEngineFactory } from "./modules/geometry/triangleTheoremsEngineFactory";

const pill = (on) => ({
  padding: "6px 10px",
  borderRadius: 999,
  fontSize: 13,
  cursor: "pointer",
  border: on ? 0 : "1px solid #CBD5E1",
  background: on ? "#2563EB" : "#fff",
  color: on ? "#fff" : "#0F172A",
});
const ProgressDots = ({ count, active }) => (
  <div style={{ display: "flex", gap: 6 }}>
    {Array.from({ length: count }).map((_, i) => (
      <span key={i} style={{
        width: 8, height: 8, borderRadius: 999,
        background: i <= active ? "#2563EB" : "#CBD5E1"
      }}/>
    ))}
  </div>
);

export default function TrianglesPOC() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const roRef = useRef(null);
  const engineRef = useRef(null);

  const [mode, setMode] = useState("midsegment");
  const [preset, setPreset] = useState("acute");
  const [hud, setHud] = useState("");

  // --- Questions for exercises ---
  const QUESTIONS = [
    {
      id: 1,
      prompt: "Drag B along AC. The red BD is drawn ∥ CF. What ratio seems to match?",
      placeholder: "e.g., AB/BC equals AD/DF",
      rubric: (ans) =>
        ans.includes("ab/bc") && ans.includes("ad/df")
          ? { ok: true, text: "Correct — AB/BC = AD/DF." }
          : { ok: false, text: "Look at the two ratios AB/BC and AD/DF." },
    },
    {
      id: 2,
      prompt: "Try moving A. Does the ratio AB/BC remain equal to AD/DF?",
      placeholder: "yes / no",
      rubric: (ans) =>
        ans.includes("yes")
          ? { ok: true, text: "Yes — the proportionality holds regardless of A’s position." }
          : { ok: false, text: "Check again — it should still hold." },
    },
  ];
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);

  function onSubmit() {
    const q = QUESTIONS[step];
    const fb = q.rubric(answer.toLowerCase());
    setFeedback(fb);
    setTimeout(() => {
      setStep((s) => Math.min(s + 1, QUESTIONS.length - 1));
      setAnswer("");
      setTimeout(() => setFeedback(null), 1200);
    }, 500);
  }

  // --- init engine ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = triangleTheoremsEngineFactory({ mode });
    engineRef.current = engine;

    engine.init({
      canvasEl: canvas,
      onChange: ({ measures }) => {
        if (!measures) return;
        if (mode === "midsegment") {
          setHud(`|BD|=${measures.len.BD.toFixed(1)} |CF|=${measures.len.CF.toFixed(1)} (BD ≈ CF/2)`);
        } else if (mode === "basic-prop") {
          const r1 = measures.len.AB / (measures.len.BC || 1);
          const r2 = measures.len.AD / (measures.len.DF || 1);
          setHud(`AB/BC=${r1.toFixed(2)} AD/DF=${r2.toFixed(2)}`);
        } else {
          setHud(`∠CAE=${measures.ang.CAE.toFixed(1)} ∠FAE=${measures.ang.FAE.toFixed(1)} CE:EF ≈ AC:AF`);
        }
      },
    });

    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      const host = wrapRef.current;
      if (!host) return;
      const { width, height } = host.getBoundingClientRect();
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      engine.render();
    };
    roRef.current = new ResizeObserver(resize);
    roRef.current.observe(wrapRef.current);
    resize();

    engine.setTriangleType(preset);

    return () => {
      roRef.current?.disconnect();
      engine.destroy();
    };
  }, [mode]);

  useEffect(() => { engineRef.current?.setTriangleType(preset); }, [preset]);

  return (
    <div style={{ minHeight: "100dvh", background: "#F8FAFC", display: "grid", gridTemplateRows: "auto auto 1fr auto" }}>
      {/* Top bar */}
      <div style={{
        height: 52, display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 12px", background: "#fff", boxShadow: "0 1px 6px rgba(0,0,0,.06)"
      }}>
        <div style={{ fontWeight: 700 }}>Triangles — {
          mode === "midsegment" ? "Midsegment" :
          mode === "basic-prop" ? "Basic Proportionality" : "Angle Bisector"
        }</div>
        <ProgressDots count={QUESTIONS.length} active={step} />
      </div>

      {/* Toolbar */}
      <div style={{ display: "flex", gap: 8, padding: "10px 12px", flexWrap: "wrap" }}>
        <button style={pill(mode === "midsegment")} onClick={() => setMode("midsegment")}>Midsegment</button>
        <button style={pill(mode === "basic-prop")} onClick={() => setMode("basic-prop")}>Basic Prop.</button>
        <button style={pill(mode === "angle-bisector")} onClick={() => setMode("angle-bisector")}>Angle Bisector</button>
        <button style={pill(preset === "acute")} onClick={() => setPreset("acute")}>Acute</button>
        <button style={pill(preset === "right")} onClick={() => setPreset("right")}>Right</button>
        <button style={pill(preset === "obtuse")} onClick={() => setPreset("obtuse")}>Obtuse</button>
      </div>

      {/* Canvas */}
      <div style={{ padding: "0 10px 12px", display: "grid", placeItems: "center" }}>
        <div
          ref={wrapRef}
          style={{
            width: "100%", maxWidth: 460,
            aspectRatio: "3 / 2",
            background: "#fff", borderRadius: 14,
            boxShadow: "0 4px 12px rgba(0,0,0,.06)",
            position: "relative", overflow: "hidden"
          }}
        >
          <div style={{
            position: "absolute", left: 8, top: 8, fontSize: 12, color: "#0F172A",
            background: "rgba(255,255,255,.85)", padding: "2px 6px", borderRadius: 6, zIndex: 1
          }}>{hud}</div>
          <canvas
            ref={canvasRef}
            style={{ display: "block", width: "100%", height: "100%", touchAction: "none", userSelect: "none" }}
          />
        </div>
      </div>

      {/* Q&A */}
      <div style={{ background: "#fff", borderTop: "1px solid #E2E8F0", padding: "12px 16px" }}>
        <div style={{ fontSize: 12, color: "#64748B", marginBottom: 6 }}>
          Question {step + 1} of {QUESTIONS.length}
        </div>
        <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
          {QUESTIONS[step].prompt}
        </div>
        <input
          type="text"
          value={answer}
          placeholder={QUESTIONS[step].placeholder}
          onChange={(e) => setAnswer(e.target.value)}
          style={{ width: "100%", padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 8, marginBottom: 10 }}
        />
        <button
          onClick={onSubmit}
          style={{ background: "#2563EB", color: "#fff", border: 0, padding: "8px 12px", borderRadius: 8 }}
        >
          Submit
        </button>
        {feedback && (
          <div style={{ marginTop: 8, fontSize: 14, color: feedback.ok ? "#16A34A" : "#0F172A" }}>
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
