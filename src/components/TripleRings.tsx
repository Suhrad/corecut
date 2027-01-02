interface TripleRingsProps {
  stepsPct: number;
  proteinPct: number;
  workoutPct: number;
}

export function TripleRings({ stepsPct, proteinPct, workoutPct }: TripleRingsProps) {
  const rings = [
    { r: 54, pct: Math.min(100, Math.max(0, stepsPct)), color: '#2f9a57', track: 'rgba(47,154,87,0.2)' },
    { r: 41, pct: Math.min(100, Math.max(0, proteinPct)), color: '#4f8df7', track: 'rgba(79,141,247,0.2)' },
    { r: 28, pct: Math.min(100, Math.max(0, workoutPct)), color: '#ff5a2e', track: 'rgba(255,90,46,0.2)' },
  ];

  return (
    <svg
      width="126"
      height="126"
      viewBox="0 0 132 132"
      aria-label={`Steps ${stepsPct}%, Active time ${proteinPct}%, Burned ${workoutPct}%`}
      style={{ flexShrink: 0 }}
    >
      <defs>
        <filter id="ringGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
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
                style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.2, 0.8, 0.3, 1)' }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
