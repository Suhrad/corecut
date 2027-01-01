import { useEffect, useRef } from 'react';
import { X, Timer, Trophy } from 'lucide-react';
import type { ExerciseDef } from '../data/program';
import { attachDialogLightDismissFallback, type ExercisePR } from '../lib/storage';

interface ExerciseModalProps {
  exercise: ExerciseDef | null;
  pr?: ExercisePR;
  onClose: () => void;
}

export function ExerciseModal({ exercise, pr, onClose }: ExerciseModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const cleanup = attachDialogLightDismissFallback(d);
    if (exercise) {
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
    return cleanup;
  }, [exercise]);

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="ex-modal-title"
      onClose={onClose}
    >
      {exercise && (
        <>
          <div className="dialog-head">
            <div>
              <h1 id="ex-modal-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
                {exercise.name}
              </h1>
              <p style={{ fontSize: '0.74rem', color: 'var(--text-soft)', marginTop: 2 }}>
                {exercise.muscles}
              </p>
            </div>
            <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
              <X size={17} />
            </button>
          </div>
          <div className="dialog-body">
            <img src={exercise.image} alt={exercise.name} className="dialog-img" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              <span className="chip chip-emerald tabular">
                {exercise.sets} × {exercise.repRange}
              </span>
              <span className="chip tabular">
                <Timer size={12} /> {exercise.restSec}s rest
              </span>
              <span className="chip chip-sky">{exercise.equipment}</span>
              {pr && (
                <span className="chip tabular">
                  <Trophy size={12} /> {pr.bestWeight > 0 ? `${pr.bestWeight} kg × ` : ''}
                  {pr.bestReps}
                  {exercise.unit === 'sec' ? 's' : ''}
                </span>
              )}
            </div>
            <div
              style={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: '0.7rem 0.85rem',
                fontSize: '0.82rem',
                color: 'var(--text)',
                lineHeight: 1.45,
              }}
            >
              {exercise.cue}
            </div>
            <div>
              <div className="micro-label" style={{ marginBottom: '0.45rem' }}>
                Form Checklist
              </div>
              <ol className="form-list">
                {exercise.formSteps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>
            <button type="button" className="btn btn-white btn-full" onClick={() => ref.current?.close()}>
              Done
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
