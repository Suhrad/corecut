import { useEffect, useRef } from 'react';
import { X, Timer, Trophy, ArrowLeftRight } from 'lucide-react';
import type { ExerciseDef } from '../data/program';
import { EXERCISE_META, EXERCISE_SWAPS, MUSCLE_MAP } from '../data/muscles';
import { attachDialogLightDismissFallback, type ExercisePR } from '../lib/storage';
import { EffortBars } from './EffortBars';

interface ExerciseModalProps {
  exercise: ExerciseDef | null;
  pr?: ExercisePR;
  activeSwapName?: string;
  onSelectSwap?: (swapName: string | null) => void;
  onClose: () => void;
}

export function ExerciseModal({
  exercise,
  pr,
  activeSwapName,
  onSelectSwap,
  onClose,
}: ExerciseModalProps) {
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

  const meta = exercise ? EXERCISE_META[exercise.id] : undefined;
  const swaps = exercise ? EXERCISE_SWAPS[exercise.id] ?? [] : [];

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
            <div style={{ minInlineSize: 0 }}>
              <h1 id="ex-modal-title" className="display-sm">
                {activeSwapName || exercise.name}
              </h1>
              <p style={{ fontSize: '0.76rem', color: 'var(--dim)', marginTop: 3 }}>
                {exercise.muscles}
              </p>
            </div>
            <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
              <X size={17} />
            </button>
          </div>
          <div className="dialog-body">
            <img src={exercise.image} alt={exercise.name} className="dialog-img" />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              {meta && <EffortBars level={meta.effort} />}
              <span className="chip chip-hot tabular">
                {exercise.sets} × {exercise.repRange}
              </span>
              {exercise.restSec > 0 && (
                <span className="chip tabular">
                  <Timer size={12} /> {exercise.restSec}s rest
                </span>
              )}
              {pr && (
                <span className="chip chip-g tabular">
                  <Trophy size={12} /> {pr.bestWeight > 0 ? `${pr.bestWeight} kg × ` : ''}
                  {pr.bestReps}
                  {exercise.unit === 'sec' ? 's' : ''}
                </span>
              )}
            </div>

            {meta && (meta.primary.length > 0 || meta.secondary.length > 0) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
                {meta.primary.map((m) => (
                  <span key={m} className="chip chip-hot">
                    {MUSCLE_MAP[m].label}
                  </span>
                ))}
                {meta.secondary.map((m) => (
                  <span key={m} className="chip">
                    {MUSCLE_MAP[m].label}
                  </span>
                ))}
              </div>
            )}

            <div className="cue-box">{exercise.cue}</div>

            <div>
              <div className="micro-label" style={{ marginBottom: '0.5rem' }}>
                Form Steps
              </div>
              <ol className="form-list-num">
                {exercise.formSteps.map((s, i) => (
                  <li key={i}>
                    <span className="step-num">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>

            {swaps.length > 0 && onSelectSwap && (
              <div>
                <div className="micro-label" style={{ marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ArrowLeftRight size={12} /> Quick Gym Swaps
                </div>
                <div className="stack-sm">
                  <button
                    type="button"
                    className={`swap-option ${!activeSwapName ? 'active' : ''}`}
                    onClick={() => {
                      onSelectSwap(null);
                      ref.current?.close();
                    }}
                  >
                    <strong>{exercise.name}</strong>
                    <span>{exercise.equipment} · Default</span>
                  </button>
                  {swaps.map((sw) => (
                    <button
                      key={sw.name}
                      type="button"
                      className={`swap-option ${activeSwapName === sw.name ? 'active' : ''}`}
                      onClick={() => {
                        onSelectSwap(sw.name);
                        ref.current?.close();
                      }}
                    >
                      <strong>{sw.name}</strong>
                      <span>
                        {sw.equipment} · {sw.cue}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button type="button" className="btn btn-hot btn-full" onClick={() => ref.current?.close()}>
              Got it
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
