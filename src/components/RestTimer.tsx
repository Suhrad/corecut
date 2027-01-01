import { Pause, Play, Plus, X, Timer } from 'lucide-react';

interface RestTimerProps {
  secondsLeft: number;
  running: boolean;
  label: string;
  onToggle: () => void;
  onAdd15: () => void;
  onClose: () => void;
}

export function RestTimer({
  secondsLeft,
  running,
  label,
  onToggle,
  onAdd15,
  onClose,
}: RestTimerProps) {
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="rest-bar" role="region" aria-label="Rest timer">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minInlineSize: 0 }}>
        <Timer size={17} color="#34d399" aria-hidden="true" />
        <div style={{ minInlineSize: 0 }}>
          <div className="tabular" style={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.1 }}>
            {mins}:{secs}
          </div>
          <div
            style={{
              fontSize: '0.68rem',
              color: 'var(--text-soft)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {secondsLeft === 0 ? 'Next set ready' : label}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <button type="button" className="btn btn-soft btn-sm" onClick={onAdd15}>
          <Plus size={13} /> 15s
        </button>
        <button
          type="button"
          className="btn btn-white btn-sm"
          aria-label={running ? 'Pause timer' : 'Resume timer'}
          onClick={onToggle}
        >
          {running ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Close timer" onClick={onClose}>
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
