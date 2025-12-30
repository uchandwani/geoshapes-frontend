// apps/frontend/src/modules/geometry/GeometryExercise.js
import { useEffect, useMemo, useState, useRef, useCallback, Fragment } from "react";
import { useParams } from "react-router-dom";
import { fetchExercise } from "../../services/api";
import GeoCanvasHost from "./GeoCanvasHost";

import { circleSameSegmentEngineFactory } from "./circleSameSegmentEngineFactory";
import { circleAlternateSegmentEngineFactory } from "./circleAlternateSegmentEngineFactory";
import { circleSubtendedEngineFactory } from "./circleSubtendedEngineFactory";
import { circleTangentRadiusEngineFactory } from "./circleTangentRadiusEngineFactory";
import { circleTwoTangentsEngineFactory } from "./circleTwoTangentsEngineFactory";
import { triangleTheoremsEngineFactory } from "./triangleTheoremsEngineFactory";

import { parallelLinesEngineFactory } from "./parallelLinesEngineFactory";
import { intersectingLinesEngineFactory } from "./intersectingLinesEngineFactory";
import { triangleExteriorAngleEngineFactory } from "./triangleExteriorAngleEngineFactory";
import { triangleInteriorSumEngineFactory } from "./triangleInteriorSumEngineFactory";

import { stubEngineFactory } from "./stubEngineFactory";
import { commonConfig } from "./common/commonConfig.js";
import { commonEventHandlers } from "./common/commonEventHandlers.js";

/* ------------------------------------------------------------------ */
/* Tool router                                                         */
/* ------------------------------------------------------------------ */
const TOOL_MAP = {
  "circle-same-segment":            (cfg) => circleSameSegmentEngineFactory(cfg),
  "circle-alternate-segment":       (cfg) => circleAlternateSegmentEngineFactory(cfg),
  "circle-subtended-angles":        (cfg) => circleSubtendedEngineFactory(cfg),
  "circle-tangent-perp-radius":     (cfg) => circleTangentRadiusEngineFactory(cfg),
  "circle-two-tangents":            (cfg) => circleTwoTangentsEngineFactory(cfg),

  "triangles-midsegment":           (cfg) => triangleTheoremsEngineFactory({ ...cfg, mode: "midsegment" }),
  "triangles-basic-proportionality":(cfg) => triangleTheoremsEngineFactory({ ...cfg, mode: "basic-prop" }),
  "triangles-angle-bisector":       (cfg) => triangleTheoremsEngineFactory({ ...cfg, mode: "angle-bisector" }),
  "triangles-properties":           (cfg) => triangleTheoremsEngineFactory({ ...cfg, mode: "properties" }),

  "parallel-lines-corresponding":   ()   => parallelLinesEngineFactory({ mode: "corresponding" }),
  "parallel-lines-alt-interior":    ()   => parallelLinesEngineFactory({ mode: "alternate" }),
  "parallel-lines-co-interior":     ()   => parallelLinesEngineFactory({ mode: "cointerior" }),

  "lines-vertically-opposite":      ()   => parallelLinesEngineFactory({ mode: "vert-opposite" }),
  "lines-linear-pair":              ()   => intersectingLinesEngineFactory({ mode: "linear-pair" }),

  // Exterior angle of triangle (supports 2 sets)
  "lines-exterior-angles":          (cfg) => triangleExteriorAngleEngineFactory(cfg),

  // Triangle interior sum
  "triangles-angle-sum":            ()   => triangleInteriorSumEngineFactory(),
};

function findCatSubFromTool(toolKey) {
  const t = commonConfig.tools[toolKey];
  if (t) return { categoryKey: t.categoryKey, subtypeKey: t.subtypeKey };
  const firstCat = Object.keys(commonConfig.categories)[0];
  const firstSub = Object.keys(commonConfig.categories[firstCat].subtypes)[0];
  return { categoryKey: firstCat, subtypeKey: firstSub };
}

/* ---------------- Helpers: simple, no-tailwind table widgets -------------- */
const SectionHead = ({ children }) => (
  <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>{children}</div>
);

const tableWrap = { border: "1px solid #d0d7de", borderRadius: 6, overflow: "hidden", marginBottom: 12 };
const head = { background: "#f8fafc", padding: "8px 10px", fontWeight: 600, fontSize: 13, borderBottom: "1px solid #e5e7eb" };
const gridBase = {
  display: "grid",
  gridTemplateColumns: "1.2fr 1fr 1fr",
  columnGap: 8,
  rowGap: 6,
  padding: 10,
  alignItems: "center",
  fontSize: 13,
};
const gridBasePairs = {
  display: "grid",
  gridTemplateColumns: "1.2fr 84px 1.2fr 84px 64px",
  columnGap: 8,
  rowGap: 6,
  padding: 10,
  alignItems: "center",
  fontSize: 13,
};
const smallInput = { width: 72, padding: "3px 6px", border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 };
const hdrCell = { fontWeight: 600, color: "#475569" };

const near = (x, y, eps = 1) => Number.isFinite(+x) && Number.isFinite(+y) && Math.abs(+x - +y) <= eps;
const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : "");

/* ---------------- Vertically Opposite tables ------------------------------ */
const VOPP_TABLES = [
  { title: "Table 1", rows: [
    { labelA: "∠AGT", keyA: "t1_agt", labelB: "∠EGU", keyB: "t1_egu" },
    { labelA: "∠AGE", keyA: "t1_age", labelB: "∠TGU", keyB: "t1_tgu" },
  ]},
  { title: "Table 2", rows: [
    { labelA: "∠ABP", keyA: "t2_abp", labelB: "∠QBW", keyB: "t2_qbw" },
    { labelA: "∠ABQ", keyA: "t2_abq", labelB: "∠PBW", keyB: "t2_pbw" },
  ]},
  { title: "Table 3", rows: [
    { labelA: "∠AEG", keyA: "t3_aeg", labelB: "∠SEV", keyB: "t3_sev" },
    { labelA: "∠AES", keyA: "t3_aes", labelB: "∠TEV", keyB: "t3_tev" },
  ]},
];

function VertOppTable({ values, onInput, truth }) {
  return (
    <div>
      {VOPP_TABLES.map((t) => (
        <div key={t.title} style={tableWrap}>
          <div style={head}>{t.title}</div>
          <div style={gridBasePairs}>
            <div style={hdrCell}>Angle Measure</div><div />
            <div style={hdrCell}>Vertically Opposite</div><div />
            <div style={{...hdrCell, textAlign:"center"}}>Equal?</div>

            {t.rows.map((r) => {
              const a = values[r.keyA], b = values[r.keyB];
              const ok = near(a, b);
              return (
                <Fragment key={r.keyA}>
                  <div>{r.labelA}</div>
                  <input
                    inputMode="decimal"
                    placeholder={fmt(truth?.[r.keyA]) || "°"}
                    title={truth?.[r.keyA] != null ? `${fmt(truth[r.keyA])}° (diagram)` : ""}
                    style={smallInput}
                    value={values[r.keyA] ?? ""}
                    onChange={(e) => onInput(r.keyA, e.target.value)}
                  />
                  <div>{r.labelB}</div>
                  <input
                    inputMode="decimal"
                    placeholder={fmt(truth?.[r.keyB]) || "°"}
                    title={truth?.[r.keyB] != null ? `${fmt(truth[r.keyB])}° (diagram)` : ""}
                    style={smallInput}
                    value={values[r.keyB] ?? ""}
                    onChange={(e) => onInput(r.keyB, e.target.value)}
                  />
                  <div style={{ textAlign: "center", fontWeight: 600, color: ok ? "#166534" : "#b91c1c" }}>
                    {ok ? "Yes" : "No"}
                  </div>
                </Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Corresponding Angles tables ----------------------------- */
const CORR_TABLES = [
  { title: "Table 1 (Right transversal — middle vs bottom)",
    rows: [
      { labelA: "∠AFQ", keyA: "corr_t1_afq", labelB: "∠AGT", keyB: "corr_t1_agt" },
      { labelA: "∠AFD", keyA: "corr_t1_afd", labelB: "∠AGE", keyB: "corr_t1_age" },
    ],
  },
  { title: "Table 2 (Vertical transversal — middle vs bottom)",
    rows: [
      { labelA: "∠ADF", keyA: "corr_t2_adf", labelB: "∠AEG", keyB: "corr_t2_aeg" },
      { labelA: "∠PDV", keyA: "corr_t2_pdv", labelB: "∠SEV", keyB: "corr_t2_sev" },
    ],
  },
  { title: "Table 3 (Left transversal — top vs middle)",
    rows: [
      { labelA: "∠NAB", keyA: "corr_t3_nab", labelB: "∠QBC", keyB: "corr_t3_qbc" },
      { labelA: "∠MAB", keyA: "corr_t3_mab", labelB: "∠PBC", keyB: "corr_t3_pbc" },
    ],
  },
];

function CorrTable({ values, onInput, truth }) {
  return (
    <div>
      {CORR_TABLES.map((t) => (
        <div key={t.title} style={tableWrap}>
          <div style={head}>{t.title}</div>
          <div style={gridBasePairs}>
            <div style={hdrCell}>Angle Measure</div><div />
            <div style={hdrCell}>Corresponding Angle</div><div />
            <div style={{...hdrCell, textAlign:"center"}}>Equal?</div>

            {t.rows.map((r) => {
              const a = values[r.keyA], b = values[r.keyB];
              const ok = near(a, b);
              return (
                <Fragment key={r.keyA}>
                  <div>{r.labelA}</div>
                  <input
                    inputMode="decimal"
                    placeholder={fmt(truth?.[r.keyA]) || "°"}
                    title={truth?.[r.keyA] != null ? `${fmt(truth[r.keyA])}° (diagram)` : ""}
                    style={smallInput}
                    value={values[r.keyA] ?? ""}
                    onChange={(e) => onInput(r.keyA, e.target.value)}
                  />
                  <div>{r.labelB}</div>
                  <input
                    inputMode="decimal"
                    placeholder={fmt(truth?.[r.keyB]) || "°"}
                    title={truth?.[r.keyB] != null ? `${fmt(truth[r.keyB])}° (diagram)` : ""}
                    style={smallInput}
                    value={values[r.keyB] ?? ""}
                    onChange={(e) => onInput(r.keyB, e.target.value)}
                  />
                  <div style={{ textAlign: "center", fontWeight: 600, color: ok ? "#166534" : "#b91c1c" }}>
                    {ok ? "Yes" : "No"}
                  </div>
                </Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Alternate Interior Angles tables ------------------------ */
const ALT_TABLES = [
  { title: "Table 1 (Right transversal — middle vs bottom)",
    rows: [
      { labelA: "∠QFG", keyA: "alt_t1_qfg", labelB: "∠FGE", keyB: "alt_t1_fge" },
      { labelA: "∠DFG", keyA: "alt_t1_dfg", labelB: "∠FGT", keyB: "alt_t1_fgt" },
    ],
  },
  { title: "Table 2 (Vertical transversal — middle vs bottom)",
    rows: [
      { labelA: "∠PDE", keyA: "alt_t2_pde", labelB: "∠DEG", keyB: "alt_t2_deg" },
      { labelA: "∠FDE", keyA: "alt_t2_fde", labelB: "∠DES", keyB: "alt_t2_des" },
    ],
  },
  { title: "Table 3 (Left transversal — top vs middle)",
    rows: [
      { labelA: "∠NAB", keyA: "alt_t3_nab", labelB: "∠ABP", keyB: "alt_t3_abp" },
      { labelA: "∠MAB", keyA: "alt_t3_mab", labelB: "∠ABF", keyB: "alt_t3_abf" },
    ],
  },
];

function AltTable({ values, onInput, truth }) {
  return (
    <div>
      {ALT_TABLES.map((t) => (
        <div key={t.title} style={tableWrap}>
          <div style={head}>{t.title}</div>
          <div style={gridBasePairs}>
            <div style={hdrCell}>Angle Measure</div><div />
            <div style={hdrCell}>Alternate (equal)</div><div />
            <div style={{...hdrCell, textAlign:"center"}}>Equal?</div>

            {t.rows.map((r) => {
              const a = values[r.keyA], b = values[r.keyB];
              const ok = near(a, b);
              return (
                <Fragment key={r.keyA}>
                  <div>{r.labelA}</div>
                  <input
                    inputMode="decimal"
                    placeholder={fmt(truth?.[r.keyA]) || "°"}
                    title={truth?.[r.keyA] != null ? `${fmt(truth[r.keyA])}° (diagram)` : ""}
                    style={smallInput}
                    value={values[r.keyA] ?? ""}
                    onChange={(e) => onInput(r.keyA, e.target.value)}
                  />
                  <div>{r.labelB}</div>
                  <input
                    inputMode="decimal"
                    placeholder={fmt(truth?.[r.keyB]) || "°"}
                    title={truth?.[r.keyB] != null ? `${fmt(truth[r.keyB])}° (diagram)` : ""}
                    style={smallInput}
                    value={values[r.keyB] ?? ""}
                    onChange={(e) => onInput(r.keyB, e.target.value)}
                  />
                  <div style={{ textAlign: "center", fontWeight: 600, color: ok ? "#166534" : "#b91c1c" }}>
                    {ok ? "Yes" : "No"}
                  </div>
                </Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Exterior Angle (two sets: at C and at B) --------------- */
function ExteriorTable({ values, onInput, truth }) {
  const sum1 = Number.isFinite(+values.int_c_a) && Number.isFinite(+values.int_c_b)
    ? (+values.int_c_a) + (+values.int_c_b) : null; // for exterior at C: A+B
  const sum2 = Number.isFinite(+values.int_b_a) && Number.isFinite(+values.int_b_c)
    ? (+values.int_b_a) + (+values.int_b_c) : null; // for exterior at B: A+C

  const ok1 = Number.isFinite(+values.ext_c) && Number.isFinite(sum1) && near(+values.ext_c, sum1);
  const ok2 = Number.isFinite(+values.ext_b) && Number.isFinite(sum2) && near(+values.ext_b, sum2);

  return (
    <div style={tableWrap}>
      <div style={head}>Verification — Exterior Angles</div>
      <div style={gridBase}>
        <div style={hdrCell}>Angle Name</div>
        <div style={{...hdrCell, textAlign:"center"}}>Measure 1</div>
        <div style={{...hdrCell, textAlign:"center"}}>Measure 2</div>

        <div>Exterior Angle<br/><span style={{opacity:.7}}>(∠ACE , ∠CBF)</span></div>
        <div style={{display:"flex",justifyContent:"center"}}>
          <input
            inputMode="decimal"
            style={smallInput}
            placeholder={fmt(truth?.ext_c) || "∠ACE"}
            title={truth?.ext_c != null ? `${fmt(truth.ext_c)}° (diagram)` : ""}
            value={values.ext_c ?? ""}
            onChange={(e) => onInput("ext_c", e.target.value)}
          />
        </div>
        <div style={{display:"flex",justifyContent:"center"}}>
          <input
            inputMode="decimal"
            style={smallInput}
            placeholder={fmt(truth?.ext_b) || "∠CBF"}
            title={truth?.ext_b != null ? `${fmt(truth.ext_b)}° (diagram)` : ""}
            value={values.ext_b ?? ""}
            onChange={(e) => onInput("ext_b", e.target.value)}
          />
        </div>

        <div>Opposite Interior 1<br/><span style={{opacity:.7}}>(∠BAC , ∠BAC)</span></div>
        <div style={{display:"flex",justifyContent:"center"}}>
          <input
            inputMode="decimal"
            style={smallInput}
            placeholder={fmt(truth?.tri_a) || "∠BAC"}
            title={truth?.tri_a != null ? `${fmt(truth.tri_a)}° (diagram)` : ""}
            value={values.int_c_a ?? ""}
            onChange={(e) => onInput("int_c_a", e.target.value)}
          />
        </div>
        <div style={{display:"flex",justifyContent:"center"}}>
          <input
            inputMode="decimal"
            style={smallInput}
            placeholder={fmt(truth?.tri_a) || "∠BAC"}
            title={truth?.tri_a != null ? `${fmt(truth.tri_a)}° (diagram)` : ""}
            value={values.int_b_a ?? ""}
            onChange={(e) => onInput("int_b_a", e.target.value)}
          />
        </div>

        <div>Opposite Interior 2<br/><span style={{opacity:.7}}>(∠ABC , ∠ACB)</span></div>
        <div style={{display:"flex",justifyContent:"center"}}>
          <input
            inputMode="decimal"
            style={smallInput}
            placeholder={fmt(truth?.tri_b) || "∠ABC"}
            title={truth?.tri_b != null ? `${fmt(truth.tri_b)}° (diagram)` : ""}
            value={values.int_c_b ?? ""}
            onChange={(e) => onInput("int_c_b", e.target.value)}
          />
        </div>
        <div style={{display:"flex",justifyContent:"center"}}>
          <input
            inputMode="decimal"
            style={smallInput}
            placeholder={fmt(truth?.tri_c) || "∠ACB"}
            title={truth?.tri_c != null ? `${fmt(truth.tri_c)}° (diagram)` : ""}
            value={values.int_b_c ?? ""}
            onChange={(e) => onInput("int_b_c", e.target.value)}
          />
        </div>

        <div>Sum of Opposite Interior Angles</div>
        <div style={{textAlign:"center", fontWeight:600}}>{sum1 != null ? fmt(sum1) : "—"}</div>
        <div style={{textAlign:"center", fontWeight:600}}>{sum2 != null ? fmt(sum2) : "—"}</div>

        <div />
        <div style={{textAlign:"center", color: ok1 ? "#166534" : "#b91c1c", fontWeight:600}}>
          {ok1 ? "✓ Equals exterior" : "—"}
        </div>
        <div style={{textAlign:"center", color: ok2 ? "#166534" : "#b91c1c", fontWeight:600}}>
          {ok2 ? "✓ Equals exterior" : "—"}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Triangle — Interior Sum (180°) -------------------------- */
function TriSumTable({ values, onInput, truth }) {
  // Prefer trisum_* if present; fall back to generic tri_*.
  const truthA = truth?.trisum_bac ?? truth?.tri_a;
  const truthB = truth?.trisum_abc ?? truth?.tri_b;
  const truthC = truth?.trisum_acb ?? truth?.tri_c;

  const a = values?.trisum_bac ?? values?.tri_a ?? "";
  const b = values?.trisum_abc ?? values?.tri_b ?? "";
  const c = values?.trisum_acb ?? values?.tri_c ?? "";

  const n = (x) => (Number.isFinite(+x) ? +x : NaN);
  const sum = [n(a), n(b), n(c)].reduce((s, v) => (Number.isFinite(v) ? s + v : s), 0);
  const hasAll = [a, b, c].every((v) => v !== "");
  const ok = hasAll && Math.abs(sum - 180) <= 1;

  return (
    <div style={tableWrap}>
      <div style={head}>Verification — Interior Angles of ΔABC</div>
      <div style={{ ...gridBase, gridTemplateColumns: "1.6fr 84px 1.6fr 140px" }}>
        <div style={hdrCell}>Angle</div><div style={hdrCell}>Measure</div>
        <div style={hdrCell}>Check</div><div style={{ ...hdrCell, textAlign: "center" }}>Result</div>

        <div>∠ABC (at B)</div>
        <input
          inputMode="decimal"
          style={smallInput}
          placeholder={fmt(truthB)}
          title={truthB != null ? `${fmt(truthB)}° (diagram)` : ""}
          value={values.trisum_abc ?? ""}
          onChange={(e) => onInput("trisum_abc", e.target.value)}
        />
        <div>Sum of ∠A + ∠B + ∠C</div>
        <div style={{ textAlign: "center" }}>{hasAll ? sum.toFixed(1) : "—"}</div>

        <div>∠BAC (at A)</div>
        <input
          inputMode="decimal"
          style={smallInput}
          placeholder={fmt(truthA)}
          title={truthA != null ? `${fmt(truthA)}° (diagram)` : ""}
          value={values.trisum_bac ?? ""}
          onChange={(e) => onInput("trisum_bac", e.target.value)}
        />
        <div>Target</div>
        <div style={{ textAlign: "center" }}>180°</div>

        <div>∠ACB (at C)</div>
        <input
          inputMode="decimal"
          style={smallInput}
          placeholder={fmt(truthC)}
          title={truthC != null ? `${fmt(truthC)}° (diagram)` : ""}
          value={values.trisum_acb ?? ""}
          onChange={(e) => onInput("trisum_acb", e.target.value)}
        />
        <div />
        <div style={{ textAlign: "center", fontWeight: 700, color: ok ? "#166534" : "#b91c1c" }}>
          {ok ? "✓ Sum = 180°" : "—"}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export default function GeometryExercise() {
  const { code = "Circle_01" } = useParams();
  const storageKey = `exercise:${code}`;

  const [exercise, setExercise] = useState(null);
  const [loading, setLoading] = useState(true);

  const [toolOverride, setToolOverride] = useState(null);
  const engineRef = useRef(null);

  const [formValues, setFormValues] = useState({});
  const [errors, setErrors] = useState({});
  const [validStatus, setValidStatus] = useState(null);

  const [namedAngles, setNamedAngles] = useState({}); // truth from engine

  // fetch exercise
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ex = await fetchExercise(code);
        if (alive) setExercise(ex);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [code]);

  // tool selection
  const toolKey = toolOverride || exercise?.geoSpec?.tool || "circle-alternate-segment";
  const cfg = commonConfig.tools[toolKey];

  const isVO     = toolKey === "lines-vertically-opposite";
  const isCorr   = toolKey === "parallel-lines-corresponding";
  const isAlt    = toolKey === "parallel-lines-alt-interior" || /parallel-lines-.*(alt|alternate).*interior/i.test(toolKey);
  const isExt    = toolKey === "lines-exterior-angles";
  const isTriSum = toolKey === "triangles-angle-sum";
  const wantsTrianglePresets = isTriSum || isExt;

  // per-tab default triangle types
  const TRI_DEFAULT = {
    "triangles-angle-sum": "acute",
    "lines-exterior-angles": "right",
  };

  // category/subtype nav
  const [{ categoryKey }, setNav] = useState(() => findCatSubFromTool(toolKey));
  useEffect(() => { setNav(findCatSubFromTool(toolKey)); }, [toolKey]);

  // figure selector (for circle tools)
  const [figure, setFigure] = useState(cfg?.defaultButtonType || "sin");
  useEffect(() => { setFigure(cfg?.defaultButtonType || "sin"); }, [cfg]);

  // engine factory
  const engineFactoryMemo = useMemo(() => {
    const make = TOOL_MAP[toolKey] || (() => stubEngineFactory);
    // For engines that accept config, we pass through cfg; initialType can be read in engine if supported
    const withInitialType = (opts) => ({ ...opts, initialType: TRI_DEFAULT[toolKey] });
    return () => make(withInitialType(cfg));
  }, [toolKey, cfg]);

  // seed/reset form
  useEffect(() => {
    const perToolKey = `${storageKey}:tool:${toolKey}`;
    let next = null;
    try {
      const saved = localStorage.getItem(perToolKey);
      if (saved) next = JSON.parse(saved);
    } catch {}
    if (!next) {
      const init = exercise?.geoSpec?.initialState || {};
      next = Object.fromEntries((cfg?.inputs || []).map(i => [i.key, init[i.key] ?? ""]));
    }
    setFormValues(next);
    setErrors({});
    setValidStatus(null);
    engineRef.current?.updateFromInputs?.(next);
  }, [toolKey, exercise?.geoSpec?.initialState, storageKey, cfg]);

  const initialState = useMemo(
    () => ({ ...(exercise?.geoSpec?.initialState || {}), figure }),
    [exercise, figure]
  );

  // validators
  const effectiveValidators = useMemo(() => {
    const base = Array.isArray(cfg?.validators) ? cfg.validators : [];
    if (toolKey === "circle-alternate-segment" && figure === "tan") {
      return [...base, ...(cfg?.tanExtraValidators || [])];
    }
    return base;
  }, [cfg, figure, toolKey]);

  // validate whole form (custom additions for pair/exterior/triangle-sum)
  const validate = useCallback(() => {
    const localCfg = { ...cfg, validators: effectiveValidators };
    const { valid, errors } = commonEventHandlers.validate({ cfg: localCfg, values: formValues });

    let nextErrors = { ...errors };
    const pairTables = isVO ? VOPP_TABLES : isCorr ? CORR_TABLES : isAlt ? ALT_TABLES : null;

    if (pairTables) {
      pairTables.forEach((t) => t.rows.forEach((r) => {
        const a = formValues[r.keyA], b = formValues[r.keyB];
        if (a !== "" && b !== "" && !near(a, b, 1)) {
          nextErrors[r.keyA] = nextErrors[r.keyA] || "Should be equal to its paired angle.";
          nextErrors[r.keyB] = nextErrors[r.keyB] || "Should be equal to its paired angle.";
        }
      }));
    }

    if (isExt) {
      const sum1 = Number(formValues.int_c_a) + Number(formValues.int_c_b);
      const sum2 = Number(formValues.int_b_a) + Number(formValues.int_b_c);

      if ([formValues.ext_c, formValues.int_c_a, formValues.int_c_b].every((v) => v !== "") &&
          !near(Number(formValues.ext_c), sum1, 1)) {
        nextErrors.ext_c = "Should equal sum of opposite interiors.";
        nextErrors.int_c_a = nextErrors.int_c_a || "Check the sum for the exterior at C.";
        nextErrors.int_c_b = nextErrors.int_c_b || "Check the sum for the exterior at C.";
      }
      if ([formValues.ext_b, formValues.int_b_a, formValues.int_b_c].every((v) => v !== "") &&
          !near(Number(formValues.ext_b), sum2, 1)) {
        nextErrors.ext_b = "Should equal sum of opposite interiors.";
        nextErrors.int_b_a = nextErrors.int_b_a || "Check the sum for the exterior at B.";
        nextErrors.int_b_c = nextErrors.int_b_c || "Check the sum for the exterior at B.";
      }
    }

    if (isTriSum) {
      const A = Number(formValues.trisum_bac);
      const B = Number(formValues.trisum_abc);
      const C = Number(formValues.trisum_acb);
      if ([A, B, C].every(Number.isFinite) && !near(A + B + C, 180, 1)) {
        const msg = "∠A + ∠B + ∠C should be 180° (±1°).";
        nextErrors.trisum_bac = nextErrors.trisum_bac || msg;
        nextErrors.trisum_abc = nextErrors.trisum_abc || msg;
        nextErrors.trisum_acb = nextErrors.trisum_acb || msg;
      }
    }

    const ok = Object.keys(nextErrors).length === 0 && valid;
    setErrors(nextErrors);
    setValidStatus(ok);
    return ok;
  }, [cfg, effectiveValidators, formValues, isVO, isCorr, isAlt, isExt, isTriSum]);

  // field validate
  const validateFieldLocal = (key) => {
    const localCfg = { ...cfg, validators: effectiveValidators };
    const { errors: fieldErrors } = commonEventHandlers.validateField({ cfg: localCfg, values: formValues, key });
    setErrors((prev) => ({ ...prev, [key]: fieldErrors[key] }));
  };

  // soft numeric input
  const onInput = (key, raw) => {
    const defType = cfg?.inputs?.find?.((i) => i.key === key)?.type;
    const isNumeric = defType === "number"
      || /^angle_/i.test(key)
      || key.startsWith("t")
      || key.startsWith("corr_")
      || key.startsWith("alt_")
      || key.startsWith("ext_")
      || key.startsWith("int_")
      || key.startsWith("trisum_");

    let v = raw;
    if (isNumeric) {
      const partials = ["", "-", ".", "-."];
      if (!partials.includes(raw)) {
        const n = Number(raw);
        if (Number.isFinite(n)) v = n;
      }
    }
    setFormValues((prev) => {
      const next = { ...prev, [key]: v };
      setValidStatus(null);
      engineRef.current?.updateFromInputs?.(next);
      return next;
    });
  };

  // Save / Submit
  const onSave = () => {
    if (!validate()) return;
    try {
      const perToolKey = `${storageKey}:tool:${toolKey}`;
      localStorage.setItem(perToolKey, JSON.stringify(formValues));
      alert("Draft saved (local)");
    } catch { alert("Save failed (localStorage)"); }
  };
  const onSubmit = () => {
    if (!validate()) { alert("Please fix validation errors"); return; }
    alert("Submitted (console)");
    // eslint-disable-next-line no-console
    console.log("[submit]", { code, toolKey, figure, formValues });
  };

  // Fill from diagram
  const fillFromDiagram = () => {
    const pairTables = isVO ? VOPP_TABLES : isCorr ? CORR_TABLES : isAlt ? ALT_TABLES : null;

    if (pairTables) {
      setFormValues((prev) => {
        const next = { ...prev };
        pairTables.forEach((t) => t.rows.forEach((r) => {
          if (Number.isFinite(namedAngles[r.keyA])) next[r.keyA] = +namedAngles[r.keyA].toFixed(1);
          if (Number.isFinite(namedAngles[r.keyB])) next[r.keyB] = +namedAngles[r.keyB].toFixed(1);
        }));
        return next;
      });
      return;
    }

    if (isExt) {
      setFormValues((prev) => ({
        ...prev,
        ext_c:  Number.isFinite(namedAngles.ext_c) ? +namedAngles.ext_c.toFixed(1) : prev.ext_c,
        ext_b:  Number.isFinite(namedAngles.ext_b) ? +namedAngles.ext_b.toFixed(1) : prev.ext_b,
        int_c_a: Number.isFinite(namedAngles.tri_a) ? +namedAngles.tri_a.toFixed(1) : prev.int_c_a,
        int_c_b: Number.isFinite(namedAngles.tri_b) ? +namedAngles.tri_b.toFixed(1) : prev.int_c_b,
        int_b_a: Number.isFinite(namedAngles.tri_a) ? +namedAngles.tri_a.toFixed(1) : prev.int_b_a,
        int_b_c: Number.isFinite(namedAngles.tri_c) ? +namedAngles.tri_c.toFixed(1) : prev.int_b_c,
      }));
      return;
    }

    if (isTriSum) {
      setFormValues((prev) => ({
        ...prev,
        trisum_bac: Number.isFinite(namedAngles.trisum_bac ?? namedAngles.tri_a)
          ? +((namedAngles.trisum_bac ?? namedAngles.tri_a).toFixed(1)) : prev.trisum_bac,
        trisum_abc: Number.isFinite(namedAngles.trisum_abc ?? namedAngles.tri_b)
          ? +((namedAngles.trisum_abc ?? namedAngles.tri_b).toFixed(1)) : prev.trisum_abc,
        trisum_acb: Number.isFinite(namedAngles.trisum_acb ?? namedAngles.tri_c)
          ? +((namedAngles.trisum_acb ?? namedAngles.tri_c).toFixed(1)) : prev.trisum_acb,
      }));
    }
  };

  // --- Quick triangle presets (Acute / Right / Obtuse) ---
  const setTrianglePreset = (type) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (typeof eng.setTriangleType === "function") { eng.setTriangleType(type); return; }
    if (typeof eng.setFigure === "function")       { eng.setFigure(type);       return; }
  };

  // Apply per-tab default when tool changes (once engine is present)
  useEffect(() => {
    const def = TRI_DEFAULT[toolKey];
    if (!def) return;
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.setTriangleType) eng.setTriangleType(def);
    else if (eng.setFigure)  eng.setFigure(def);
  }, [toolKey]);


  const subtypes = commonConfig.categories[categoryKey]?.subtypes || {};
  const subtypeEntries = Object.entries(subtypes);

  const toggleProtractor = () => engineRef.current?.toggleProtractor?.();

  const currentInstructions = cfg?.instructionsByFigure?.[figure] || cfg?.instructions || ["No instructions configured."];

 return (
  <div className="p-4 space-y-4 w-full">
    {/* Top Navigation Bar */}
    {/* Top Navigation Bar */}
<div className="w-full p-3 bg-white border rounded sticky top-0 z-10">
  {/* one row: [left grows | right sticks right] */}
  <div
    className="grid items-center gap-3"
    style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}
  >
    {/* LEFT — categories (scroll if overflow) */}
    <div className="min-w-0 overflow-x-auto">
      <div className="inline-flex items-center gap-2 whitespace-nowrap">
        {Object.entries(commonConfig.categories).map(([ck, cat]) => {
          const active = ck === categoryKey;
          const firstSub = Object.keys(cat.subtypes || {})[0];
          const firstToolKey = firstSub
            ? (cat.subtypes[firstSub].toolKey || `${ck}-${firstSub}`)
            : null;

          return (
            <button
              key={ck}
              className={`px-3 py-1.5 rounded border text-sm ${
                active
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-gray-50 border-gray-300 hover:bg-gray-100"
              }`}
              onClick={() => {
                if (!firstToolKey) return;
                setToolOverride(firstToolKey);
                setNav({ categoryKey: ck, subtypeKey: firstSub });
              }}
              title={cat.label}
            >
              {cat.label}
            </button>
          );
        })}
      </div>
    </div>

    {/* RIGHT — numbered subtypes + Protractor (stays on same line) */}
    <div className="justify-self-end flex items-center gap-3 whitespace-nowrap">
      <div className="flex items-center gap-1.5">
        {Object.entries(commonConfig.categories[categoryKey]?.subtypes || {}).map(
          ([k, v], idx) => {
            const nextKey = v.toolKey || `${categoryKey}-${k}`;
            const active = toolKey === nextKey;
            const tooltip = v.title || v.label || k;

            return (
              <button
                key={k}
                title={tooltip}
                aria-label={tooltip}
                className={[
                  "h-8 w-8 rounded-full border text-xs font-semibold",
                  "flex items-center justify-center select-none",
                  active
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-gray-50 text-gray-800 border-gray-300 hover:bg-gray-100",
                ].join(" ")}
                onClick={() => {
                  setToolOverride(nextKey);
                  setNav({ categoryKey, subtypeKey: k });
                }}
              >
                {idx + 1}
              </button>
            );
          }
        )}
      </div>

      <button className="px-2 py-1 text-xs rounded border" onClick={toggleProtractor}>
        Protractor
      </button>
      {loading && <span className="text-xs text-gray-500">Loading…</span>}
    </div>
  </div>
</div>


    {/* Three-column layout */}
    <div className="mx-auto max-w-[1400px]">
      <div
        className="w-full"
        style={{
          display: "grid",
          gridTemplateColumns: "260px minmax(0, 1fr) 520px",
          gap: 20,
          alignItems: "start",
        }}
      >
        {/* LEFT: instructions */}
        <aside className="border-2 border-emerald-400 rounded bg-white overflow-auto p-4">
          {(() => {
            const defText =
              cfg?.theoremDefinition ??
              cfg?.definition ??
              cfg?.shortDescription ??
              cfg?.description ??
              "";
            if (!defText) return null;
            return (
              <div className="mb-4 rounded-md border-l-4 border-blue-600 bg-blue-50 p-3">
                <p className="text-sm text-blue-900 whitespace-pre-line">{defText}</p>
              </div>
            );
          })()}
          <h2 className="text-lg font-semibold mb-2">
            {cfg?.instructionsTitle ?? "Instructions"}
          </h2>
          <ol className="list-decimal list-inside space-y-1 text-sm">
            {currentInstructions.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
        </aside>

        {/* MIDDLE: canvas */}
        <section className="border-2 border-sky-400 rounded bg-white p-4 min-w-0">
          <SectionHead>
            Angles:{" "}
            <span style={{ opacity: 0.7, fontWeight: 400 }}>
              move the slider on the canvas
            </span>
          </SectionHead>

          {/* Quick presets toolbar (Acute / Right / Obtuse) */}
          {wantsTrianglePresets && (
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs text-gray-600">Quick triangle:</span>
              <button
                className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                onClick={() => setTrianglePreset("acute")}
              >
                Acute
              </button>
              <button
                className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                onClick={() => setTrianglePreset("right")}
              >
                Right
              </button>
              <button
                className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                onClick={() => setTrianglePreset("obtuse")}
              >
                Obtuse
              </button>
            </div>
          )}

          <div className="relative w-full min-w-0 h-[min(78vh,900px)]">
            <div className="absolute inset-0">
              <GeoCanvasHost
                key={toolKey}
                engineFactory={engineFactoryMemo}
                initialState={initialState}
                onChange={(payload) => {
                  // accept both {measured:{named}} and {measures:{named}} shapes
                  const named =
                    payload?.measured?.named ??
                    payload?.measures?.named ??
                    payload?.named ??
                    {};
                  setNamedAngles(named);
                }}
                onEngineReady={(eng) => {
                  engineRef.current = eng;
                  eng.setFigure?.(figure);
                  // Apply tab default shape immediately (if engine supports it)
                  const def = TRI_DEFAULT[toolKey];
                  if (def) {
                    if (eng.setTriangleType) eng.setTriangleType(def);
                    else if (eng.setFigure) eng.setFigure(def);
                  }
                  eng.updateFromInputs?.(formValues);
                }}
              />
            </div>
          </div>
        </section>

        {/* RIGHT: inputs / actions */}
        <aside className="border-2 border-amber-400 rounded bg-white p-4">
          <h2 className="font-semibold mb-3">{cfg?.title}</h2>
          <p className="text-sm whitespace-pre-line mb-3">{cfg?.description}</p>

          {/* VO / Corr / Alt / Ext / Tri-sum blocks */}
          {/* -- Vertically Opposite -- */}
          {toolKey === "lines-vertically-opposite" && (
            <div>
              <div style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  onClick={fillFromDiagram}
                  className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                >
                  Fill from diagram
                </button>
              </div>
              <VertOppTable
                values={formValues}
                onInput={onInput}
                truth={namedAngles}
              />
              <div style={{ marginTop: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Student&apos;s Conclusion (50 words)
                </label>
                <textarea
                  rows={3}
                  style={{
                    marginTop: 6,
                    width: "100%",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    padding: 8,
                    fontSize: 13,
                  }}
                  value={formValues.student_conclusion ?? ""}
                  onChange={(e) => onInput("student_conclusion", e.target.value)}
                />
              </div>
            </div>
          )}

          {/* -- Corresponding -- */}
          {toolKey === "parallel-lines-corresponding" && (
            <div>
              <div style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  onClick={fillFromDiagram}
                  className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                >
                  Fill from diagram
                </button>
              </div>
              <CorrTable
                values={formValues}
                onInput={onInput}
                truth={namedAngles}
              />
              <div style={{ marginTop: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Student&apos;s Conclusion (50 words)
                </label>
                <textarea
                  rows={3}
                  style={{
                    marginTop: 6,
                    width: "100%",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    padding: 8,
                    fontSize: 13,
                  }}
                  value={formValues.student_conclusion ?? ""}
                  onChange={(e) => onInput("student_conclusion", e.target.value)}
                />
              </div>
            </div>
          )}

          {/* -- Alternate Interior -- */}
          {(toolKey === "parallel-lines-alt-interior" ||
            /parallel-lines-.*(alt|alternate).*interior/i.test(toolKey)) && (
            <div>
              <div style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  onClick={fillFromDiagram}
                  className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                >
                  Fill from diagram
                </button>
              </div>
              <AltTable
                values={formValues}
                onInput={onInput}
                truth={namedAngles}
              />
              <div style={{ marginTop: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Student&apos;s Conclusion (50 words)
                </label>
                <textarea
                  rows={3}
                  style={{
                    marginTop: 6,
                    width: "100%",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    padding: 8,
                    fontSize: 13,
                  }}
                  value={formValues.student_conclusion ?? ""}
                  onChange={(e) => onInput("student_conclusion", e.target.value)}
                />
              </div>
            </div>
          )}

          {/* -- Exterior Angle -- */}
          {toolKey === "lines-exterior-angles" && (
            <div>
              <div style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  onClick={fillFromDiagram}
                  className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                >
                  Fill from diagram
                </button>
              </div>
              <ExteriorTable
                values={formValues}
                onInput={onInput}
                truth={namedAngles}
              />
              <div style={{ marginTop: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Student&apos;s Conclusion (50 words)
                </label>
                <textarea
                  rows={3}
                  style={{
                    marginTop: 6,
                    width: "100%",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    padding: 8,
                    fontSize: 13,
                  }}
                  value={formValues.student_conclusion ?? ""}
                  onChange={(e) => onInput("student_conclusion", e.target.value)}
                />
              </div>
            </div>
          )}

          {/* -- Triangle Sum (180°) -- */}
          {toolKey === "triangles-angle-sum" && (
            <div>
              <div style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  onClick={fillFromDiagram}
                  className="px-2 py-1 text-xs rounded border bg-gray-50 hover:bg-gray-100"
                >
                  Fill from diagram
                </button>
              </div>
              <TriSumTable
                values={formValues}
                onInput={onInput}
                truth={namedAngles}
              />
              <div style={{ marginTop: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Student&apos;s Conclusion (50 words)
                </label>
                <textarea
                  rows={3}
                  style={{
                    marginTop: 6,
                    width: "100%",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    padding: 8,
                    fontSize: 13,
                  }}
                  value={formValues.student_conclusion ?? ""}
                  onChange={(e) => onInput("student_conclusion", e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Fallback: original inputs for other tools */}
          {!isVO && !isCorr && !isAlt && !isExt && !isTriSum && (
            <div className="mt-2" style={{ display: "grid", rowGap: 12 }}>
              {(cfg?.inputs || []).map((inp) => (
                <div key={inp.key}>
                  <label className="text-sm font-medium">{inp.label}</label>
                  {inp.type === "textarea" ? (
                    <textarea
                      rows={4}
                      className={`block w-full border rounded px-2 py-1 text-sm ${
                        errors[inp.key] ? "border-red-500" : ""
                      }`}
                      value={formValues[inp.key] ?? ""}
                      onChange={(e) => onInput(inp.key, e.target.value)}
                      onBlur={() => validateFieldLocal(inp.key)}
                    />
                  ) : (
                    <input
                      type={inp.type}
                      min={inp.min}
                      max={inp.max}
                      step={inp.step}
                      placeholder={inp.placeholder}
                      className={`block w-full border rounded px-2 py-1 text-sm ${
                        errors[inp.key] ? "border-red-500" : ""
                      }`}
                      value={formValues[inp.key] ?? ""}
                      onChange={(e) => onInput(inp.key, e.target.value)}
                      onBlur={() => validateFieldLocal(inp.key)}
                    />
                  )}
                  {errors[inp.key] && (
                    <div className="text-xs text-red-600">{errors[inp.key]}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="mt-3" style={{ display: "flex", gap: 8 }}>
            <button
              className="px-3 py-2 text-sm rounded bg-gray-800 text-white"
              onClick={validate}
            >
              Validate
            </button>
            <button
              className="px-3 py-2 text-sm rounded bg-blue-600 text-white"
              onClick={onSave}
            >
              Save
            </button>
            <button
              className="px-3 py-2 text-sm rounded bg-green-600 text-white"
              onClick={onSubmit}
            >
              Submit
            </button>
          </div>

          {validStatus !== null && (
            <div
              className={`text-sm ${
                validStatus ? "text-green-700" : "text-red-700"
              } mt-2`}
            >
              {validStatus
                ? "✓ Inputs pass validation"
                : "✗ Inputs fail validation"}
            </div>
          )}
        </aside>
      </div>
    </div>
  </div>
);

  
}
