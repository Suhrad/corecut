import { useEffect } from 'react';
import { Pause, Play } from 'lucide-react';

interface RestTimerProps {
  secondsLeft: number;
  totalSeconds: number;
  running: boolean;
  label: string;
  onToggle: () => void;
  onAdd30: () => void;
  onClose: () => void;
}

export function RestTimer({
  secondsLeft,
  totalSeconds,
  running,
  label,
  onToggle,
  onAdd30,
  onClose,
}: RestTimerProps) {
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;

  useEffect(() => {
    const prev = document.title;
    if (running && secondsLeft > 0) {
      document.title = `${mins}:${secs} rest · CoreCut`;
    } else if (secondsLeft === 0) {
      document.title = `Go! · CoreCut`;
    }
    return () => {
      document.title = prev || 'CoreCut';
    };
  }, [mins, secs, running, secondsLeft]);

  return (
    <div className="rest-bar" role="region" aria-label="Rest timer">
      <div className="rest-left">
        <b className="tabular">{mins}:{secs}</b>
        <div className="rest-meta">
          <span className="rest-title">{secondsLeft === 0 ? 'Go!' : 'Rest'}</span>
          <span className="rest-sub">{secondsLeft === 0 ? 'Next set ready' : label}</span>
        </div>
      </div>
      <div className="rest-actions">
        <button
          type="button"
          className="rest-btn"
          aria-label={running ? 'Pause timer' : 'Resume timer'}
          onClick={onToggle}
        >
          {running ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button type="button" className="rest-btn" onClick={onAdd30}>
          +30 s
        </button>
        <button type="button" className="rest-btn skip" onClick={onClose}>
          Skip
        </button>
      </div>
      <i className="rest-progress" style={{ transform: `scaleX(${pct})` }} aria-hidden="true" />
    </div>
  );
}
