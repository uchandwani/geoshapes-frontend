// src/common/commonEventHandlers.js
export const commonEventHandlers = {
  // Call from UI when fields change; also push to engine if provided
  updateFromInputs({ values, engine }) {
    engine?.updateFromInputs?.(values);
  },

  // Generic validator driven by CommonConfig
  validate({ cfg, values }) {
    const errors = {};

    // required / min / max
    for (const input of cfg.inputs || []) {
      const raw = values[input.key];
      const empty = raw === "" || raw === undefined || raw === null;

      if (input.required && empty) {
        errors[input.key] = "Required";
        continue;
      }

      if (!empty && input.type === "number") {
        const v = Number(raw);
        if (!Number.isFinite(v)) {
          errors[input.key] = "Invalid number";
          continue;
        }
        if (input.min !== undefined && v < input.min) errors[input.key] = `Min ${input.min}`;
        if (input.max !== undefined && v > input.max) errors[input.key] = `Max ${input.max}`;
      }
    }

    // equalWithin (if present)
    if (cfg.validators?.equalWithin) {
      const [k1, k2] = cfg.validators.equalWithin.of;
      const t = cfg.validators.equalWithin.tolerance ?? 0.5;
      const a = Number(values[k1]);
      const b = Number(values[k2]);
      const okA = Number.isFinite(a);
      const okB = Number.isFinite(b);
      if (okA && okB && Math.abs(a - b) > t) {
        errors[k2] = `Must equal ${cfg.inputs.find(i => i.key === k1)?.label ?? k1} (±${t}°)`;
      }
    }

    return { valid: Object.keys(errors).length === 0, errors };
  },
};
