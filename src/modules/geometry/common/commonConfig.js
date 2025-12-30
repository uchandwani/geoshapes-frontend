// apps/frontend/src/modules/geometry/common/commonConfig.js

const categories = {
  /* ======================= CIRCLE THEOREMS ======================= */
  circle: {
    label: "Circle Theorems",
    subtypes: {
      "same-segment": {
        toolKey: "circle-same-segment",
        title: "Quadilateral Theorem",
        description: "In a circle, angles in the same segment are equal.",
        instructions: [
          "Draw a circle and a chord.",
          "Pick a point on the circumference on the same segment as the chord.",
          "Join the point to the chord endpoints to form two angles.",
          "Angles subtended by the same chord on the same segment are equal."
        ],
        inputs: [
          { key: "angle1", label: "Angle 1 (°)", type: "number", min: 0, max: 180, required: true },
          { key: "angle2", label: "Angle 2 (°)", type: "number", min: 0, max: 180, required: true }
        ],
        validators: { equalWithin: { of: ["angle1", "angle2"], tolerance: 0.5 } }
      },

      "alternate-segment": {
        toolKey: "circle-alternate-segment",
        title: "Alternate Segment",
        description: "Angle between the tangent and chord equals the angle in the alternate segment.",
        defaultButtonType: "sin",
        buttonSet: [
          { label: "Figure 1", type: "sin" },
          { label: "Figure 2", type: "cos" },
          { label: "Figure 3", type: "tan" }
        ],
        instructionsByFigure: {
          sin: [
            "Identify the tangent AD and chord AC.",
            "Measure ∠CAD and ∠ABC.",
            "Verify: ∠CAD = ∠ABC."
          ],
          cos: [
            "Identify the tangent AD and chord AC.",
            "Measure ∠CAD and ∠ABC.",
            "Verify: ∠CAD = ∠ABC."
          ],
          tan: [
            "Construct the special case figure.",
            "Measure ∠CAD and ∠ABC.",
            "Verify: both equal 45°."
          ]
        },
        inputs: [
          { key: "angle_cad", label: "∠CAD (°)", type: "number", min: 0, max: 180, required: true, step: 0.1 },
          { key: "angle_abc", label: "∠ABC (°)", type: "number", min: 0, max: 180, required: true, step: 0.1 },
          { key: "studentConclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          {
            type: "equalWithin",
            of: ["angle_cad", "angle_abc"],
            tolerance: 0.5,
            errorKey: "angle_abc",
            message: "∠CAD must equal ∠ABC within ±0.5°"
          },
          { type: "custom", fn: "wordCountBetween", args: { key: "studentConclusion", min: 0, max: 80 } }
        ],
        tanExtraValidators: [
          { type: "equalsConstantWithin", key: "angle_cad", equals: 45, tolerance: 0.5, message: "For Figure 3, ∠CAD must be 45° (±0.5°)" },
          { type: "equalsConstantWithin", key: "angle_abc", equals: 45, tolerance: 0.5, message: "For Figure 3, ∠ABC must be 45° (±0.5°)" }
        ]
      },

      "subtended-angles": {
        toolKey: "circle-subtended-angles",
        title: "Subtended Angles",
        description:
          "Angle at the center is double the angle at the circumference standing on the same arc. Angles on the same arc are equal.",
        defaultButtonType: "sin",
        buttonSet: [
          { label: "Figure 1", type: "sin" },
          { label: "Figure 2", type: "cos" },
          { label: "Figure 3", type: "tan" }
        ],
        inputs: [
          { key: "angle_bac", label: "∠BAC (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "angle_bdc", label: "∠BDC (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "angle_boc", label: "∠BOC (°)", type: "number", min: 0, max: 360, step: 0.1 },
          { key: "angle_bec", label: "∠BEC (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "student_conclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          {
            key: "angle_boc",
            fn: ({ values }) => {
              const a = Number(values.angle_bac);
              const c = Number(values.angle_boc);
              return Number.isFinite(a) && Number.isFinite(c) && Math.abs(c - 2 * a) <= 0.5
                ? null
                : "∠BOC should be twice ∠BAC (±0.5°).";
            }
          },
          {
            key: "angle_bdc",
            fn: ({ values }) => {
              const a = Number(values.angle_bac);
              const d = Number(values.angle_bdc);
              return Number.isFinite(a) && Number.isFinite(d) && Math.abs(d - a) <= 0.5
                ? null
                : "∠BDC should equal ∠BAC (±0.5°).";
            }
          }
        ],
        tanExtraValidators: [
          {
            key: "angle_bac",
            fn: ({ values }) => {
              const a = Number(values.angle_bac);
              return Number.isFinite(a) && Math.abs(a - 90) <= 0.5 ? null : "With a diameter, ∠BAC should be 90° (±0.5°).";
            }
          },
          {
            key: "angle_bec",
            fn: ({ values }) => {
              const e = Number(values.angle_bec);
              if (!Number.isFinite(e)) return null;
              return Math.abs(e - 90) <= 0.5 ? null : "With a diameter, ∠BEC should be 90° (±0.5°) if entered.";
            }
          }
        ]
      },

      "tangent-perp-radius": {
        toolKey: "circle-tangent-perp-radius",
        title: "Radius Perpendicular Tangent",
        description: "The tangent to a circle is perpendicular to the radius at the point of contact.",
        inputs: [
          { key: "angle_lao", label: "∠LAO (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "angle_mbo", label: "∠MBO (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "angle_nco", label: "∠NCO (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "conclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          { key: "angle_lao", type: "number", min: 0, max: 180 },
          { key: "angle_mbo", type: "number", min: 0, max: 180 },
          { key: "angle_nco", type: "number", min: 0, max: 180 },
          { key: "conclusion", type: "string", minLen: 0, maxLen: 500 }
        ]
      },

      "two-tangents": {
        toolKey: "circle-two-tangents",
        title: "Two Tangents",
        description: "Two tangent segments drawn from the same external point to a circle are equal.",
        initialState: { Edeg: -20, Fdeg: 230 },
        inputs: [
          { key: "len_ne", label: "NE (units)", type: "number", min: 0, step: 0.1 },
          { key: "len_nf", label: "NF (units)", type: "number", min: 0, step: 0.1 },
          { key: "studentConclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          { type: "equalWithin", of: ["len_ne", "len_nf"], tolerance: 0.5, errorKey: "len_nf", message: "NE must equal NF (±0.5)." },
          { type: "custom", fn: "wordCountBetween", args: { key: "studentConclusion", min: 0, max: 80 } }
        ]
      }
    }
  },

  /* ======================= PARALLEL LINES ======================= */
  lines: {
    label: "Parallel Lines",
    subtypes: {
      "parallel-corresponding": {
        toolKey: "parallel-lines-corresponding",
        title: "Corresponding Angles",
        description: "Corresponding angles are equal.",
        instructions: [
          "Drag or rotate the transversal.",
          "Measure the pair of corresponding angles.",
          "Verify they are equal."
        ],
        inputs: [
          { key: "angle1", label: "Angle (top) (°)", type: "number", min: 0, max: 180, step: 0.1, required: true },
          { key: "angle2", label: "Angle (middle) (°)", type: "number", min: 0, max: 180, step: 0.1, required: true },
          { key: "conclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          { type: "equalWithin", of: ["angle1", "angle2"], tolerance: 0.5, errorKey: "angle2", message: "Angles should match (±0.5°)." }
        ]
      },

      "parallel-alt-interior": {
        toolKey: "parallel-lines-alt-interior",
        title: "Alternate Interior Angles",
        description: "Alternate interior angles are equal.",
        instructions: [
          "Move the transversal with the handle.",
          "Measure the alternate interior angles.",
          "Verify equality."
        ],
        inputs: [
          { key: "angle1", label: "Interior (left) (°)", type: "number", min: 0, max: 180, step: 0.1, required: true },
          { key: "angle2", label: "Interior (right) (°)", type: "number", min: 0, max: 180, step: 0.1, required: true }
        ],
        validators: [
          { type: "equalWithin", of: ["angle1", "angle2"], tolerance: 0.5, errorKey: "angle2", message: "Angles should match (±0.5°)." }
        ]
      },

      "parallel-co-interior": {
        toolKey: "parallel-lines-co-interior",
        title: "Co-Interior Angles",
        description: "Same-side interior angles are supplementary (sum to 180°).",
        instructions: [
          "Move the transversal handle.",
          "Measure the two same-side interior angles.",
          "Verify they add to 180°."
        ],
        inputs: [
          { key: "angle1", label: "Interior 1 (°)", type: "number", min: 0, max: 180, step: 0.1, required: true },
          { key: "angle2", label: "Interior 2 (°)", type: "number", min: 0, max: 180, step: 0.1, required: true }
        ],
        validators: [
          { type: "sumWithin", of: ["angle1", "angle2"], target: 180, tolerance: 0.5, message: "Angles should sum to 180° (±0.5°)." }
        ]
      },

      "vertically-opposite": {
        toolKey: "lines-vertically-opposite",
        title: "Vertically Opposite Angles",
        description: "When two lines intersect, vertically opposite angles are equal.",
        instructions: [
          "Drag the two line handles to change their directions.",
          "Measure one angle and its vertically opposite angle.",
          "Verify they are equal."
        ],
        inputs: [
          { key: "angle1", label: "Angle (°)", type: "number", min: 0, max: 180, step: 0.1, required: true },
          { key: "angle2", label: "Vertically Opposite (°)", type: "number", min: 0, max: 180, step: 0.1, required: true }
        ],
        validators: [
          { type: "equalWithin", of: ["angle1", "angle2"], tolerance: 0.5, errorKey: "angle2", message: "Angles should match (±0.5°)." }
        ]
      },

      "angle-sum-linear": {
        toolKey: "lines-linear-pair",
        title: "Angle Sum Properties - Linear Pair",
        description: "Adjacent angles on a straight line sum to 180°.",
        instructions: [
          "Rotate the intersecting lines with their handles.",
          "Measure an angle and its adjacent angle.",
          "Verify that the sum is 180°."
        ],
        inputs: [
          { key: "angle1", label: "Angle (°)", type: "number", min: 0, max: 180, step: 0.1, required: true },
          { key: "angle2", label: "Adjacent (°)", type: "number", min: 0, max: 180, step: 0.1, required: true }
        ],
        validators: [
          { type: "sumWithin", of: ["angle1", "angle2"], target: 180, tolerance: 0.5, message: "Must sum to 180° (±0.5°)." }
        ]
      },

      "exterior-angles": {
        toolKey: "lines-exterior-angles",
        title: "Exterior Angle of a Triangle",
        description: "An exterior angle equals the sum of the two opposite interior angles.",
        instructions: [
          "Drag A, B, C to reshape the triangle.",
          "E extends BC beyond C and F extends CB beyond B.",
          "Measure the exterior angles ∠ACE and ∠CBF and verify each equals the sum of its remote interior angles."
        ],
        inputs: [],
        validators: []
      }
    }
  },

  /* ======================= TRIANGLE THEOREMS ======================= */
  triangles: {
    label: "Triangle Theorems",
    subtypes: {
      "midsegment": {
        toolKey: "triangles-midsegment",
        title: "Midsegment",
        description:
          "The segment joining the midpoints of two sides of a triangle is parallel to the third side and half its length.",
        instructions: [
          "Drag A, C, F to shape the triangle.",
          "The engine joins the midpoints.",
          "Observe BD parallel CF and |BD| = |CF| / 2."
        ],
        inputs: [
          { key: "len_bd", label: "Measured |BD|", type: "number", min: 0, max: 2000, step: 0.1 },
          { key: "len_cf_half", label: "1/2 |CF|", type: "number", min: 0, max: 2000, step: 0.1 },
          { key: "studentConclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          { type: "equalWithin", of: ["len_bd", "len_cf_half"], tolerance: 1, errorKey: "len_cf_half", message: "|BD| should equal 1/2 |CF| (±1.0)" }
        ]
      },

      "basic-proportionality": {
        toolKey: "triangles-basic-proportionality",
        title: "Basic Proportionality",
        description: "A line parallel to one side of a triangle divides the other two sides in the same ratio.",
        instructions: [
          "Drag A, C, F to shape the triangle.",
          "Drag B along AC; the engine draws BD parallel CF.",
          "Check the ratios AB/BC and AD/DF."
        ],
        inputs: [
          { key: "ratio_1", label: "AB / BC", type: "number", min: 0, max: 100, step: 0.01 },
          { key: "ratio_2", label: "AD / DF", type: "number", min: 0, max: 100, step: 0.01 },
          { key: "studentConclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          { type: "equalWithin", of: ["ratio_1", "ratio_2"], tolerance: 0.02, errorKey: "ratio_2", message: "Ratios should match (±0.02)." }
        ]
      },

      "angle-bisector-theorem": {
        toolKey: "triangles-angle-bisector",
        title: "Angle Bisector",
        description: "An angle bisector divides the opposite side in the ratio of the adjacent sides.",
        instructions: [
          "Drag A, C, F to shape the triangle.",
          "The engine draws AE that bisects ∠CAF and meets CF at E with CE:EF = AC:AF."
        ],
        inputs: [
          { key: "angle_cae", label: "∠CAE (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "angle_fae", label: "∠FAE (°)", type: "number", min: 0, max: 180, step: 0.1 },
          { key: "ratio_ce_ef", label: "CE / EF", type: "number", min: 0, max: 100, step: 0.01 },
          { key: "ratio_ac_af", label: "AC / AF", type: "number", min: 0, max: 100, step: 0.01 },
          { key: "studentConclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: [
          { type: "equalWithin", of: ["angle_cae", "angle_fae"], tolerance: 0.5, errorKey: "angle_fae", message: "Angles should match (±0.5°)." },
          { type: "equalWithin", of: ["ratio_ce_ef", "ratio_ac_af"], tolerance: 0.02, errorKey: "ratio_ce_ef", message: "Ratios should match (±0.02)." }
        ]
      },

      "triangle-properties": {
        toolKey: "triangles-properties",
        title: "Triangle Properties",
        description: "Explore side lengths and interior angles; classify the triangle.",
        instructions: [
          "Drag A, C, F to form any triangle.",
          "Measure sides and angles and record your observation."
        ],
        inputs: [
          { key: "len_ac", label: "|AC|", type: "number", min: 0, max: 2000, step: 0.1 },
          { key: "len_af", label: "|AF|", type: "number", min: 0, max: 2000, step: 0.1 },
          { key: "len_cf", label: "|CF|", type: "number", min: 0, max: 2000, step: 0.1 },
          { key: "studentConclusion", label: "Student's Conclusion", type: "textarea" }
        ],
        validators: []
      },

      // New tab to invoke triangleInteriorSumEngineFactory (toolKey used in router)
      "angle-sum": {
        toolKey: "triangles-angle-sum",
        title: "Angle Sum of a Triangle",
        description: "Verify that the interior angles of ΔABC add up to 180°.",
        instructions: [
          "Drag A, B, C to reshape the triangle.",
          "Measure ∠BAC, ∠ABC, and ∠ACB.",
          "Confirm their sum is 180°."
        ],
        inputs: [],
        validators: []
      }
    }
  },

  /* ======================= POLYGON BASICS ======================= */
  
};

/* ---- Flatten categories -> tools ---- */
const tools = {};
for (const [catKey, cat] of Object.entries(categories)) {
  const subs = cat.subtypes || {};
  for (const [subKey, sub] of Object.entries(subs)) {
    const key = sub.toolKey || `${catKey}-${subKey}`;
    tools[key] = {
      ...sub,
      title: sub.title || `${cat.label} - ${subKey}`,
      categoryKey: catKey,
      subtypeKey: subKey
    };
  }
}

export const commonConfig = { categories, tools };
