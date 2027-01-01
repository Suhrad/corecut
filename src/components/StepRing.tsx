interface StepRingProps {
  steps: number;
  goal: number;
}

export function StepRing({ steps, goal }: StepRingProps) {
  const safeGoal = Math.max(goal, 1);
  const pct = Math.min(100, Math.round((steps / safeGoal) * 100));
  const r = 48;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct / 100);

  return (
    <div className="ring-wrap" aria-label={`${steps.toLocaleString('en-IN')} of ${goal.toLocaleString('en-IN')} steps`}>
      <svg width="116" height="116" viewBox="0 0 116 116" aria-hidden="true">
        <circle cx="58" cy="58" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
        <circle
          cx="58"
          cy="58"
          r={r}
          fill="none"
          stroke={pct >= 100 ? '#38bdf8' : '#34d399'}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 58 58)"
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <div className="ring-center">
        <span className="ring-num tabular">{steps.toLocaleString('en-IN')}</span>
        <span className="ring-sub tabular">{pct}%</span>
      </div>
    </div>
  );
}
