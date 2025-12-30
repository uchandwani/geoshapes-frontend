// configs/circleSameSegment.config.js
export default {
  code: "Circle_01",
  title: "Circle Theorem — Same Segment",
  instructions: [
    "Construct a circle and choose chord AB.",
    "Pick two points C and D on the same arc AB.",
    "Measure ∠ACB and ∠ADB. They should be equal."
  ],
  form: [
    { id: "angle1", label: "∠ACB (deg)", type: "number", step: 0.1 },
    { id: "angle2", label: "∠ADB (deg)", type: "number", step: 0.1 }
  ],
  validation: {
    rule: ({angle1, angle2}) => {
      const a = Number(angle1), b = Number(angle2);
      return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 0.5;
    },
    passText: "Equal within tolerance",
    failText: "Not equal"
  }
};
