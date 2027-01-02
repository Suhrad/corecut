interface BarPoint {
  label: string;
  value: number;
}

interface BarChartProps {
  points: BarPoint[];
  goal: number;
  color: string;
  unit?: string;
}

export function BarChart({ points, goal, color, unit = '' }: BarChartProps) {
  if (points.length === 0) {
    return <div className="empty-note">Start logging today — bars appear automatically.</div>;
  }

  const maxVal = Math.max(goal * 1.15, ...points.map((p) => p.value), 1);
  const W = 340;
  const H = 128;
  const padX = 12;
  const padTop = 14;
  const padBottom = 22;
  const plotH = H - padTop - padBottom;
  const slotW = (W - padX * 2) / Math.max(points.length, 1);
  const barW = Math.min(26, Math.max(8, slotW * 0.56));
  const goalY = padTop + plotH - (goal / maxVal) * plotH;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ height: 'auto' }}
      role="img"
      aria-label={`Bar chart against ${goal}${unit} goal`}
    >
      <line
        x1={padX}
        x2={W - padX}
        y1={goalY}
        y2={goalY}
        stroke="rgba(243,237,226,0.22)"
        strokeDasharray="3 3"
        strokeWidth="1"
      />
      {points.map((pt, i) => {
        const x = padX + i * slotW + (slotW - barW) / 2;
        const h = pt.value > 0 ? Math.max(4, (pt.value / maxVal) * plotH) : 0;
        const y = padTop + plotH - h;
        const hit = pt.value >= goal;
        return (
          <g key={`${pt.label}-${i}`}>
            <rect
              x={x}
              y={padTop}
              width={barW}
              height={plotH}
              rx={5}
              fill="rgba(243,237,226,0.06)"
            />
            {h > 0 && (
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={5}
                fill={hit ? '#2f9a57' : color}
                opacity={hit ? 1 : 0.88}
              />
            )}
            <text
              x={x + barW / 2}
              y={H - 6}
              fill="#a3afb7"
              fontSize="8.5"
              textAnchor="middle"
              fontWeight="600"
            >
              {points.length <= 7 ? pt.label : i % 2 === 0 || i === points.length - 1 ? pt.label : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
