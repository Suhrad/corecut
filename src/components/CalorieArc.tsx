interface CalorieArcProps {
  eaten: number;
  goal: number;
}

export function CalorieArc({ eaten, goal }: CalorieArcProps) {
  const safeGoal = Math.max(goal, 1);
  const ratio = Math.min(1, eaten / safeGoal);
  const over = eaten > goal;
  const remaining = goal - eaten;
  const r = 68;
  const cx = 86;
  const cy = 84;
  // 240-degree gauge arc from 150° to 390°
  const startAngle = 150;
  const sweep = 240;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const arcPath = (pct: number) => {
    const end = startAngle + sweep * pct;
    const x1 = cx + r * Math.cos(toRad(startAngle));
    const y1 = cy + r * Math.sin(toRad(startAngle));
    const x2 = cx + r * Math.cos(toRad(end));
    const y2 = cy + r * Math.sin(toRad(end));
    const large = sweep * pct > 180 ? 1 : 0;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  return (
    <div style={{ position: 'relative', inlineSize: 172, blockSize: 126, marginInline: 'auto' }}>
      <svg width="172" height="126" viewBox="0 0 172 132" aria-label={`${eaten} of ${goal} calories`}>
        <path
          d={arcPath(1)}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {ratio > 0 && (
          <path
            d={arcPath(ratio)}
            fill="none"
            stroke={over ? '#fb7185' : '#34d399'}
            strokeWidth="12"
            strokeLinecap="round"
            style={{ transition: 'd 0.35s ease' }}
          />
        )}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 18,
          textAlign: 'center',
        }}
      >
        <div
          className="tabular"
          style={{
            fontSize: '1.75rem',
            fontWeight: 700,
            letterSpacing: '-0.04em',
            lineHeight: 1,
            color: over ? 'var(--rose)' : 'var(--text)',
          }}
        >
          {Math.abs(remaining).toLocaleString('en-IN')}
        </div>
        <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-soft)', marginTop: 5 }}>
          {over ? 'kcal over' : 'kcal left'}
        </div>
      </div>
    </div>
  );
}
