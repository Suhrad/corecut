import { useEffect, useRef } from 'react';
import { X, Download, Upload, Copy, RotateCcw } from 'lucide-react';
import { attachDialogLightDismissFallback, type UserGoals } from '../lib/storage';

interface SettingsModalProps {
  open: boolean;
  goals: UserGoals;
  onUpdateGoals: (next: Partial<UserGoals>) => void;
  onExport: () => void;
  onImportClick: () => void;
  onCopyWatchUrl: () => void;
  onRequestReset: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  goals,
  onUpdateGoals,
  onExport,
  onImportClick,
  onCopyWatchUrl,
  onRequestReset,
  onClose,
}: SettingsModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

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

  const watchUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?steps=8500`
      : 'https://your-app.vercel.app/?steps=8500';

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="settings-title"
      onClose={onClose}
    >
      <div className="dialog-head">
        <h1 id="settings-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
          Targets &amp; Settings
        </h1>
        <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={17} />
        </button>
      </div>
      <div className="dialog-body">
        <div>
          <div className="micro-label" style={{ marginBottom: '0.55rem' }}>
            Daily Targets
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="s-steps">Steps / day</label>
              <input
                id="s-steps"
                className="text-input tabular"
                type="number"
                value={goals.stepsGoal}
                onChange={(e) => onUpdateGoals({ stepsGoal: Math.max(1000, Number(e.target.value) || 0) })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-water">Water (ml)</label>
              <input
                id="s-water"
                className="text-input tabular"
                type="number"
                step={250}
                value={goals.waterMlGoal}
                onChange={(e) => onUpdateGoals({ waterMlGoal: Math.max(500, Number(e.target.value) || 0) })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-cal">Calories (kcal)</label>
              <input
                id="s-cal"
                className="text-input tabular"
                type="number"
                value={goals.caloriesGoal}
                onChange={(e) => onUpdateGoals({ caloriesGoal: Math.max(1200, Number(e.target.value) || 0) })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-pro">Protein (g)</label>
              <input
                id="s-pro"
                className="text-input tabular"
                type="number"
                value={goals.proteinGoal}
                onChange={(e) => onUpdateGoals({ proteinGoal: Math.max(50, Number(e.target.value) || 0) })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-start">Start Weight (kg)</label>
              <input
                id="s-start"
                className="text-input tabular"
                type="number"
                step={0.5}
                value={goals.startWeight}
                onChange={(e) => onUpdateGoals({ startWeight: Math.max(40, Number(e.target.value) || 0) })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-target">Goal Weight (kg)</label>
              <input
                id="s-target"
                className="text-input tabular"
                type="number"
                step={0.5}
                value={goals.targetWeight}
                onChange={(e) => onUpdateGoals({ targetWeight: Math.max(40, Number(e.target.value) || 0) })}
              />
            </div>
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
          <div className="micro-label" style={{ marginBottom: '0.4rem' }}>
            Samsung Watch Shortcut Link
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-soft)', marginBottom: '0.45rem', lineHeight: 1.4 }}>
            Opening this URL with your step count auto-saves directly to today (works with Android HTTP Shortcuts / MacroDroid):
          </p>
          <div className="code-line">{watchUrl}</div>
          <button
            type="button"
            className="btn btn-soft btn-sm btn-full"
            style={{ marginTop: '0.45rem' }}
            onClick={onCopyWatchUrl}
          >
            <Copy size={13} /> Copy Shortcut URL
          </button>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
          <div className="micro-label" style={{ marginBottom: '0.5rem' }}>
            Backup &amp; Reset
          </div>
          <div className="grid-2">
            <button type="button" className="btn btn-soft btn-sm" onClick={onExport}>
              <Download size={14} /> Export JSON
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={onImportClick}>
              <Upload size={14} /> Import JSON
            </button>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm btn-full"
            style={{ marginTop: '0.6rem' }}
            onClick={() => {
              ref.current?.close();
              onRequestReset();
            }}
          >
            <RotateCcw size={14} /> Reset to Day 1 (Jan 1)
          </button>
        </div>
      </div>
    </dialog>
  );
}
