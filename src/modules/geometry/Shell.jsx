// React Pilot – Geometry Theorem Shell
// Layout: Left (instructions) / Middle (canvas) / Right (inputs + validate + save/submit)
// Tech: React + Tailwind (no external deps). Single-file demo you can paste into a Vite/CRA project.
// Notes:
// 1) CommonConfig holds theorem/subtype content.
// 2) commonEventHandlers is a thin middle-layer between UI and canvas logic.
// 3) Canvas here is a stub that shows how you'd plug real drawing code later.
// 4) Replace TODOs with your actual geometry drawing + validation.

import React, { createContext, useContext, useMemo, useReducer, useRef, useEffect } from "react";
import { CommonConfig } from "./common/CommonConfig";
import { commonEventHandlers } from "./common/commonEventHandlers";



/*************************************
 * App State (Reducer + Context)
 *************************************/
const AppContext = createContext(null);
const useApp = () => useContext(AppContext);

const initialState = {
  theoremKey: "parallelLines",
  subtypeKey: CommonConfig.theorems.parallelLines.defaultSubtype,
  formValues: {},
  formErrors: {},
  canvasNeedsRender: false,
};

function reducer(state, action) {
  switch (action.type) {
    case "SET_THEOREM": {
      const theoremKey = action.theoremKey;
      const defaultSubtype = CommonConfig.theorems[theoremKey].defaultSubtype;
      return { ...state, theoremKey, subtypeKey: defaultSubtype, formValues: {}, formErrors: {} };
    }
    case "SET_SUBTYPE":
      return { ...state, subtypeKey: action.subtypeKey, formValues: {}, formErrors: {} };
    case "SET_VALUE": {
      const formValues = { ...state.formValues, [action.key]: action.value };
      return { ...state, formValues };
    }
    case "SET_ERRORS":
      return { ...state, formErrors: action.errors };
    case "CANVAS_REQUEST_RENDER":
      return { ...state, canvasNeedsRender: true };
    case "CANVAS_RENDERED":
      return { ...state, canvasNeedsRender: false };
    default:
      return state;
  }
}

function selectCurrentTheoremConfig(state) {
  return CommonConfig.theorems[state.theoremKey];
}
function selectCurrentSubtypeConfig(state) {
  const th = selectCurrentTheoremConfig(state);
  return th.subtypes[state.subtypeKey];
}

/*************************************
 * UI – Top Nav
 *************************************/
function TopNav() {
  const { state, dispatch } = useApp();
  const theorems = Object.entries(CommonConfig.theorems);
  const thCfg = selectCurrentTheoremConfig(state);
  const subtypes = Object.entries(thCfg.subtypes);

  return (
    <div className="w-full flex flex-wrap items-center gap-3 p-3 bg-gray-50 border-b">
      <div className="flex items-center gap-2">
        <span className="font-semibold">Theorem:</span>
        <select
          className="border rounded px-2 py-1"
          value={state.theoremKey}
          onChange={(e) => dispatch({ type: "SET_THEOREM", theoremKey: e.target.value })}
        >
          {theorems.map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-semibold">Subtype:</span>
        <select
          className="border rounded px-2 py-1"
          value={state.subtypeKey}
          onChange={(e) => dispatch({ type: "SET_SUBTYPE", subtypeKey: e.target.value })}
        >
          {subtypes.map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

/*************************************
 * UI – Left / Middle / Right Panels
 *************************************/
function LeftPanel() {
  const { state } = useApp();
  const cfg = selectCurrentSubtypeConfig(state);
  return (
    <aside className="w-72 shrink-0 p-4 border-r bg-white overflow-auto">
      <h2 className="text-lg font-semibold mb-2">Instructions</h2>
      <ol className="list-decimal list-inside space-y-1 text-sm">
        {cfg.instructions.map((t, i) => (<li key={i}>{t}</li>))}
      </ol>
    </aside>
  );
}

function CanvasPanel() {
  const { state, dispatch } = useApp();
  const canvasRef = useRef(null);

  // Init + re-render when requested
  useEffect(() => {
    commonEventHandlers.initCanvas({ canvasEl: canvasRef.current, state, dispatch });
    dispatch({ type: "CANVAS_RENDERED" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.theoremKey, state.subtypeKey]);

  useEffect(() => {
  if (state.canvasNeedsRender) {
    commonEventHandlers.initCanvas({ canvasEl: canvasRef.current, state, dispatch });
    dispatch({ type: "CANVAS_RENDERED" });
  }
}, [state.canvasNeedsRender]); // only depend on the flag


  return (
    <main className="flex-1 grid place-items-center bg-gray-50">
      <div className="p-4">
        <canvas ref={canvasRef} width={400} height={240} className="border rounded shadow-sm bg-white" />
        <p className="text-xs text-gray-500 mt-2">(Canvas placeholder – plug your real geometry renderer here)</p>
      </div>
    </main>
  );
}

function RightPanel() {
  const { state, dispatch } = useApp();
  const cfg = selectCurrentSubtypeConfig(state);

  const onChange = (key, raw) => {
  const def = cfg.inputs.find((i) => i.key === key);
  let v = raw;

  if (def?.type === "number") {
    // keep empty string as-is so “required” works correctly
    v = raw === "" ? "" : Number(raw);
  }

  const nextFormValues = { ...state.formValues, [key]: v };
  dispatch({ type: "SET_VALUE", key, value: v });
  commonEventHandlers.updateFromInputs({
    state: { ...state, formValues: nextFormValues },
    dispatch,
  });
};


  const onValidate = () => {
    const { valid, errors } = commonEventHandlers.validate({ state });
    dispatch({ type: "SET_ERRORS", errors });
    return valid;
  };

  const onSave = () => {
    if (onValidate()) {
      const ok = commonEventHandlers.saveDraft({ state });
      alert(ok ? "Draft saved (console)" : "Save failed");
    } else {
      alert("Please fix validation errors");
    }
  };
  const onSubmit = () => {
    const ok = commonEventHandlers.submit({ state });
    alert(ok ? "Submitted (console)" : "Submit blocked: validation failed");
  };

  return (
    <aside className="w-80 shrink-0 p-4 border-l bg-white overflow-auto">
      <h2 className="text-lg font-semibold mb-3">Inputs</h2>
      <div className="space-y-3">
        {cfg.inputs.map((inp) => (
          <div key={inp.key} className="flex flex-col gap-1">
            <label className="text-sm font-medium" htmlFor={inp.key}>{inp.label}</label>
            <input
              id={inp.key}
              type={inp.type}
              min={inp.min}
              max={inp.max}
              className={`border rounded px-2 py-1 text-sm ${state.formErrors[inp.key] ? "border-red-500" : ""}`}
              value={state.formValues[inp.key] ?? ""}
              onChange={(e) => onChange(inp.key, e.target.value)}
            />
            {state.formErrors[inp.key] && (
              <span className="text-xs text-red-600">{state.formErrors[inp.key]}</span>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-4">
        <button className="px-3 py-2 text-sm rounded bg-gray-800 text-white" onClick={onValidate}>Validate</button>
        <button className="px-3 py-2 text-sm rounded bg-blue-600 text-white" onClick={onSave}>Save</button>
        <button className="px-3 py-2 text-sm rounded bg-green-600 text-white" onClick={onSubmit}>Submit</button>
      </div>
    </aside>
  );
}

/*************************************
 * Root Layout
 *************************************/
export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const ctx = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <AppContext.Provider value={ctx}>
      <div className="flex flex-col h-screen">
        <TopNav />
        <div className="flex flex-1 min-h-0">
          <LeftPanel />
          <CanvasPanel />
          <RightPanel />
        </div>
      </div>
    </AppContext.Provider>
  );
}
