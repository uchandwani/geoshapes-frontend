import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchExercise } from '../../services/api';
import { useSubmission } from '../../shared/useSubmission';
import GeoCanvasHost from './GeoCanvasHost';
import GeoWorkPanel from './GeoWorkPanel';
import { stubEngineFactory } from './stubEngineFactory';

const TOL = 0.5; // degrees

export default function GeoCircleSameSegment() {
  const { code = 'Circle_01' } = useParams();
  const user = JSON.parse(localStorage.getItem('user') || '{"username":"Student1"}');
  const studentId = user.username || 'Student1';
  const { load, save } = useSubmission(code, studentId);

  const [loading, setLoading] = useState(true);
  const [exercise, setExercise] = useState(null);

  const [angles, setAngles] = useState({ angle1: "", angle2: "" });
  const [result, setResult] = useState(null);
  const workInputs = useMemo(() => ({ angles, result }), [angles, result]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const ex = await fetchExercise(code);
        setExercise(ex);
      } catch { /* ignore for now */ }
      // load draft
      const saved = await load();
      if (saved?.workInputs?.angles) setAngles(saved.workInputs.angles);
      setLoading(false);
    })();
  }, [code]);

  // recompute equality whenever angles change
  useEffect(() => {
    const a1 = +angles.angle1;
    const a2 = +angles.angle2;
    if (Number.isFinite(a1) && Number.isFinite(a2)) {
      setResult(Math.abs(a1 - a2) <= TOL);
    } else {
      setResult(null);
    }
  }, [angles]);

  const handleEngineChange = (state) => {
    if (state?.angles) setAngles(prev => ({ ...prev, ...state.angles }));
  };

  const onSave = async (isFinal) => {
    setSaving(true);
    try {
      await save({ isFinal, analysisText: '', workInputs });
      alert(isFinal ? '✅ Saved final!' : '💾 Draft saved!');
    } catch (e) {
      alert('Save failed: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-4">Loading…</div>;

  return (
    <div className="p-4 grid grid-cols-3 gap-4">
      <div className="col-span-2">
        <GeoCanvasHost
          engineFactory={stubEngineFactory}   // swap with real factory when ready
          initialState={{ angles }}
          onChange={handleEngineChange}
        />
      </div>
      <div className="col-span-1">
        <h2 className="font-semibold mb-2">{exercise?.title || 'Circle Theorem — Same Segment'}</h2>
        <p className="text-sm mb-3" style={{ whiteSpace: 'pre-line' }}>
          {exercise?.problemDescription || 'Angles in the same segment of a circle are equal.'}
        </p>
        <GeoWorkPanel angles={angles} setAngles={setAngles} result={result} onSave={onSave} saving={saving} />
      </div>
    </div>
  );
}
