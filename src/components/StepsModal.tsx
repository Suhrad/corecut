import { useEffect, useRef, useState } from 'react';
import { Watch, X, Plus } from 'lucide-react';
import { attachDialogLightDismissFallback } from '../lib/storage';

interface StepsModalProps {
  open: boolean;
  currentSteps: number;
  goal: number;
  onSave: (steps: number) => void;
  onClose: () => void;
}

export function StepsModal({ open, currentSteps, goal, onSave, onClose }: StepsModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [val, setVal] = useState(String(currentSteps));

  useEffect(() => {
    setVal(String(currentSteps));
  }, [currentSteps, open]);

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

  const parsed = Math.max(0, Math.min(100000, Math.round(Number(val.replace(/,/g, '')) || 0)));

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="steps-title"
      onClose={onClose}
    >
      <div className="dialog-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Watch size={18} color="#34d399" aria-hidden="true" />
          <h1 id="steps-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
            Log Watch Steps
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
          onSave(parsed);
          ref.current?.close();
        }}
      >
        <div className="field">
          <label htmlFor="watch-steps-input">Total steps from your Samsung Watch</label>
          <input
            id="watch-steps-input"
            className="text-input tabular"
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            autoFocus
            style={{ fontSize: '1.65rem', fontWeight: 700, textAlign: 'center', paddingBlock: '0.85rem' }}
          />
          <div style={{ fontSize: '0.76rem', color: 'var(--text-soft)', textAlign: 'center' }}>
            {parsed >= goal
              ? `${(parsed - goal).toLocaleString('en-IN')} over daily target`
              : `${(goal - parsed).toLocaleString('en-IN')} remaining to ${goal.toLocaleString('en-IN')}`}
          </div>
        </div>
        <div className="grid-3">
          {[500, 1000, 2500].map((inc) => (
            <button
              key={inc}
              type="button"
              className="btn btn-soft btn-sm tabular"
              onClick={() => setVal(String(parsed + inc))}
            >
              <Plus size={13} /> {inc.toLocaleString('en-IN')}
            </button>
          ))}
        </div>
        <button type="submit" className="btn btn-white btn-full">
          Save {parsed.toLocaleString('en-IN')} Steps
        </button>
      </form>
    </dialog>
  );
}
