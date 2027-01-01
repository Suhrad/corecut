import { useEffect, useRef, useState } from 'react';
import { Watch, X, Plus } from 'lucide-react';
import { attachDialogLightDismissFallback } from '../lib/storage';

interface ActivityModalProps {
  open: boolean;
  steps: number;
  distanceKmOverride?: number;
  activeMinOverride?: number;
  caloriesBurnedOverride?: number;
  stepsGoal: number;
  onSave: (payload: {
    steps: number;
    distanceKmOverride?: number;
    activeMinOverride?: number;
    caloriesBurnedOverride?: number;
  }) => void;
  onClose: () => void;
}

export function ActivityModal({
  open,
  steps,
  distanceKmOverride,
  activeMinOverride,
  caloriesBurnedOverride,
  stepsGoal,
  onSave,
  onClose,
}: ActivityModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [sVal, setSVal] = useState(String(steps));
  const [dVal, setDVal] = useState(distanceKmOverride ? String(distanceKmOverride) : '');
  const [mVal, setMVal] = useState(activeMinOverride ? String(activeMinOverride) : '');
  const [cVal, setCVal] = useState(caloriesBurnedOverride ? String(caloriesBurnedOverride) : '');

  useEffect(() => {
    if (open) {
      setSVal(String(steps));
      setDVal(distanceKmOverride ? String(distanceKmOverride) : '');
      setMVal(activeMinOverride ? String(activeMinOverride) : '');
      setCVal(caloriesBurnedOverride ? String(caloriesBurnedOverride) : '');
    }
  }, [open, steps, distanceKmOverride, activeMinOverride, caloriesBurnedOverride]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const cleanup = attachDialogLightDismissFallback(d);
    if (open) {
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
    return cleanup;
  }, [open]);

  const parsedSteps = Math.max(0, Math.min(100000, Math.round(Number(sVal.replace(/,/g, '')) || 0)));
  const autoKm = ((parsedSteps * 0.76) / 1000).toFixed(2);

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="activity-title"
      onClose={onClose}
    >
      <div className="dialog-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Watch size={18} color="#34d399" aria-hidden="true" />
          <h1 id="activity-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
            Log Watch Activity
          </h1>
        </div>
        <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={17} />
        </button>
      </div>
      <form
        className="dialog-body"
        onSubmit={(e) => {
          e.preventDefault();
          const dist = Number(dVal);
          const mins = Number(mVal);
          const kcal = Number(cVal);
          onSave({
            steps: parsedSteps,
            distanceKmOverride: dist > 0 ? Math.round(dist * 100) / 100 : undefined,
            activeMinOverride: mins > 0 ? Math.round(mins) : undefined,
            caloriesBurnedOverride: kcal > 0 ? Math.round(kcal) : undefined,
          });
          ref.current?.close();
        }}
      >
        <div className="field">
          <label htmlFor="watch-steps-input">Samsung Watch Steps</label>
          <input
            id="watch-steps-input"
            className="text-input tabular"
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            value={sVal}
            onChange={(e) => setSVal(e.target.value)}
            autoFocus
            style={{ fontSize: '1.6rem', fontWeight: 700, textAlign: 'center', paddingBlock: '0.75rem' }}
          />
          <div style={{ fontSize: '0.74rem', color: 'var(--text-soft)', textAlign: 'center' }} className="tabular">
            {parsedSteps >= stepsGoal
              ? `Goal crushed (+${(parsedSteps - stepsGoal).toLocaleString('en-IN')})`
              : `${(stepsGoal - parsedSteps).toLocaleString('en-IN')} left · Est. ${autoKm} km`}
          </div>
        </div>

        <div className="grid-3">
          {[500, 1000, 2500].map((inc) => (
            <button
              key={inc}
              type="button"
              className="btn btn-soft btn-sm tabular"
              onClick={() => setSVal(String(parsedSteps + inc))}
            >
              <Plus size={13} /> {inc.toLocaleString('en-IN')}
            </button>
          ))}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
          <div className="micro-label" style={{ marginBottom: '0.5rem' }}>
            Optional Watch Overrides (Leave blank = Auto)
          </div>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="act-dist">Dist (km)</label>
              <input
                id="act-dist"
                className="text-input tabular"
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder={autoKm}
                value={dVal}
                onChange={(e) => setDVal(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="act-min">Active (m)</label>
              <input
                id="act-min"
                className="text-input tabular"
                type="number"
                inputMode="numeric"
                placeholder="Auto"
                value={mVal}
                onChange={(e) => setMVal(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="act-kcal">Burn (kcal)</label>
              <input
                id="act-kcal"
                className="text-input tabular"
                type="number"
                inputMode="numeric"
                placeholder="Auto"
                value={cVal}
                onChange={(e) => setCVal(e.target.value)}
              />
            </div>
          </div>
        </div>

        <button type="submit" className="btn btn-white btn-full">
          Save Activity
        </button>
      </form>
    </dialog>
  );
}
