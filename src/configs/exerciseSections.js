// src/configs/exerciseSections.js
// Single source of truth for UI tabs + DB mapping

export const UI_SECTION = Object.freeze({
  SUBTENDED: "subtended",
  CYCLIC: "cyclic",
  CYCLIC_PROOF: "cyclic_proof", // UI-only tab (optional)
  EXT_ANGLE: "ext_angle",
  TANGENT: "tangent",
});

/**
 * IMPORTANT:
 * DB topics: centre, cyclic, ext_angle, tangent
 * UI sections: subtended, cyclic, cyclic_proof, ext_angle, tangent
 *
 * Therefore:
 * subtended => DB topic "centre" + code prefix "CTR"
 */
export const SECTION_META = Object.freeze({
  [UI_SECTION.SUBTENDED]: {
    key: UI_SECTION.SUBTENDED,
    label: "Subtended",
    dbTopic: "centre",
    codePrefix: "CTR",
  },
  [UI_SECTION.CYCLIC]: {
    key: UI_SECTION.CYCLIC,
    label: "Cyclic",
    dbTopic: "cyclic",
    codePrefix: "CYC",
  },
  // UI-only tab (if you keep it as a separate tab)
  [UI_SECTION.CYCLIC_PROOF]: {
    key: UI_SECTION.CYCLIC_PROOF,
    label: "Cyclic Proof",
    dbTopic: "cyclic",     // if needed, treat it as cyclic
    codePrefix: "CYC",
    uiOnly: true,
  },
  [UI_SECTION.EXT_ANGLE]: {
    key: UI_SECTION.EXT_ANGLE,
    label: "Ext angle",
    dbTopic: "ext_angle",
    codePrefix: "EXT",
  },
  [UI_SECTION.TANGENT]: {
    key: UI_SECTION.TANGENT,
    label: "Tangent",
    dbTopic: "tangent",
    codePrefix: "TAN",
  },
});

// Tabs for *CirclesPOC* (you can choose to include/exclude CYCLIC_PROOF here)
export const SECTION_TABS_CIRCLES = Object.freeze([
  SECTION_META[UI_SECTION.SUBTENDED],
  SECTION_META[UI_SECTION.CYCLIC],
  SECTION_META[UI_SECTION.CYCLIC_PROOF], // remove this line if you don’t want a separate tab
  SECTION_META[UI_SECTION.EXT_ANGLE],
  // SECTION_META[UI_SECTION.TANGENT], // include if/when you add tangent UI in CirclesPOC
]);

/* -------------------- normalization helpers -------------------- */

function normalizeKey(k) {
  const s = String(k || "").trim();
  if (!s) return null;

  // normalize common variants
  const lower = s.toLowerCase();
  if (lower === "cyclicproof") return UI_SECTION.CYCLIC_PROOF;
  if (lower === "cyclic_proof") return UI_SECTION.CYCLIC_PROOF;

  if (lower === "ext") return UI_SECTION.EXT_ANGLE;
  if (lower === "ext_angle") return UI_SECTION.EXT_ANGLE;

  if (lower === "subtended") return UI_SECTION.SUBTENDED;
  if (lower === "cyclic") return UI_SECTION.CYCLIC;
  if (lower === "tangent") return UI_SECTION.TANGENT;

  return lower;
}

export function getSectionMeta(uiKey) {
  const k = normalizeKey(uiKey);
  return SECTION_META[k] || null;
}

export function uiSectionToDbTopic(uiKey) {
  return getSectionMeta(uiKey)?.dbTopic ?? null;
}

export function uiSectionToCodePrefix(uiKey) {
  return getSectionMeta(uiKey)?.codePrefix ?? null;
}

export function isExerciseInUiSection(ex, uiKey) {
  const meta = getSectionMeta(uiKey);
  if (!meta || !ex) return false;

  const code = String(ex.code || "").toUpperCase();
  const topic = String(ex.topic || "").toLowerCase();

  return (
    topic === String(meta.dbTopic || "").toLowerCase() &&
    code.startsWith(String(meta.codePrefix || "").toUpperCase() + "_")
  );
}

/**
 * Bridge: your CirclesPOC currently uses mode values like:
 * "subtended" | "cyclic" | "cyclicProof" | "ext"
 *
 * Convert them into stable UI section keys.
 */
export function circlesModeToUiSection(mode) {
  // normalizeKey already handles cyclicProof/ext
  return normalizeKey(mode);
}
