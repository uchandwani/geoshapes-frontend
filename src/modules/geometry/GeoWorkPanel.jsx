export default function GeoWorkPanel({ angles, setAngles, result, onSave, saving }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">Measurements</h3>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">∠ACB
          <input
            type="number" step="0.1"
            value={angles.angle1 ?? ""}
            onChange={e => setAngles(v => ({ ...v, angle1: e.target.value === "" ? "" : +e.target.value }))}
            className="w-full border rounded px-2 py-1"
          />
        </label>
        <label className="text-sm">∠ADB
          <input
            type="number" step="0.1"
            value={angles.angle2 ?? ""}
            onChange={e => setAngles(v => ({ ...v, angle2: e.target.value === "" ? "" : +e.target.value }))}
            className="w-full border rounded px-2 py-1"
          />
        </label>
      </div>

      <div className="text-sm">
        Equal? {result === true ? "✅ Yes" : result === false ? "❌ No" : "—"}
      </div>

      <div className="flex gap-2">
        <button onClick={() => onSave(false)} disabled={saving} className="px-3 py-1 bg-blue-300 text-white rounded">💾 Save Draft</button>
        <button onClick={() => onSave(true)}  disabled={saving} className="px-3 py-1 bg-blue-500 text-white rounded">✅ Submit Final</button>
      </div>
    </div>
  );
}
