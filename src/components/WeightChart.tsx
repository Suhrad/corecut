import { formatShortDate, type WeightEntry } from '../lib/storage';

interface WeightChartProps {
  entries: WeightEntry[];
  targetWeight: number;
}

export function WeightChart({ entries, targetWeight }: WeightChartProps) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) {
    return (
      <div className="empty-note">
        Day 1 recorded at <strong style={{ color: 'var(--text)' }}>{sorted[0]?.kg ?? 93} kg</strong>.
        Log tomorrow morning’s weigh-in to start your live trend curve.
      </div>
    );
  }

  const W = 340;
  const H = 148;
  const padX = 22;
  const padY = 20;
  const vals = sorted.map((e) => e.kg);
  const minVal = Math.min(...vals, targetWeight) - 1;
  const maxVal = Math.max(...vals) + 1;
  const span = Math.max(maxVal - minVal, 2);

  const toX = (i: number) => padX + (i / (sorted.length - 1)) * (W - padX * 2);
  const toY = (v: number) => H - padY - ((v - minVal) / span) * (H - padY * 2);

  const line = sorted
    .map((e, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(e.kg).toFixed(1)}`)
    .join(' ');
  const area = `${line} L ${toX(sorted.length - 1).toFixed(1)} ${H - padY} L ${padX} ${H - padY} Z`;
  const targetY = toY(targetWeight);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ height: 'auto' }} role="img" aria-label="Weight trend chart">
      <defs>
        <linearGradient id="wtGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line
        x1={padX}
        x2={W - padX}
        y1={targetY}
        y2={targetY}
        stroke="#38bdf8"
        strokeDasharray="4 4"
        strokeWidth="1.2"
        opacity="0.7"
      />
      <text x={W - padX} y={targetY - 5} fill="#38bdf8" fontSize="9.5" textAnchor="end" fontWeight="600">
        Goal {targetWeight} kg
      </text>
      <path d={area} fill="url(#wtGrad)" />
      <path d={line} fill="none" stroke="#34d399" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {sorted.map((e, i) => (
        <circle key={e.date} cx={toX(i)} cy={toY(e.kg)} r={i === sorted.length - 1 ? 4 : 2.6} fill="#34d399" />
      ))}
      <text x={padX} y={H - 4} fill="#71717a" fontSize="9" fontWeight="500">
        {formatShortDate(sorted[0].date)} · {sorted[0].kg}
      </text>
      <text x={W - padX} y={H - 4} fill="#fafafa" fontSize="9" textAnchor="end" fontWeight="600">
        {formatShortDate(sorted[sorted.length - 1].date)} · {sorted[sorted.length - 1].kg}
      </text>
    </svg>
  );
}
