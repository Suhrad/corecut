interface TripleRingsProps {
  stepsPct: number;
  proteinPct: number;
  workoutPct: number;
}

export function TripleRings({ stepsPct, proteinPct, workoutPct }: TripleRingsProps) {
  const rings = [
    { r: 54, pct: Math.min(100, Math.max(0, stepsPct)), color: '#34d399', track: 'rgba(52,211,153,0.16)' },
    { r: 41, pct: Math.min(100, Math.max(0, proteinPct)), color: '#38bdf8', track: 'rgba(56,189,248,0.16)' },
    { r: 28, pct: Math.min(100, Math.max(0, workoutPct)), color: '#fb923c', track: 'rgba(251,146,60,0.16)' },
  ];

  return (
    <svg
      width="132"
      height="132"
      viewBox="0 0 132 132"
      aria-label={`Steps ${stepsPct}%, Protein ${proteinPct}%, Workout ${workoutPct}%`}
      style={{ flexShrink: 0 }}
    >
      <defs>
        <filter id="ringGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {rings.map((ring) => {
        const c = 2 * Math.PI * ring.r;
        const off = c * (1 - ring.pct / 100);
        return (
          <g key={ring.r}>
            <circle
              cx="66"
              cy="66"
              r={ring.r}
              fill="none"
              stroke={ring.track}
              strokeWidth="10"
            />
            {ring.pct > 0 && (
              <circle
                cx="66"
                cy="66"
                r={ring.r}
                fill="none"
                stroke={ring.color}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={off}
                transform="rotate(-90 66 66)"
                filter="url(#ringGlow)"
                style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
