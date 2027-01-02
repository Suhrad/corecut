interface EffortBarsProps {
  level: 1 | 2 | 3 | 4 | 5;
  label?: string;
}

const COLORS = ['#d3392b', '#2a62c4', '#f0b51e', '#2f9a57', '#f3ede2'];
const HEIGHTS = [16, 14, 12, 10, 8];

export function EffortBars({ level, label }: EffortBarsProps) {
  return (
    <span className="effort-wrap" title={label ?? `Demand ${level}/5`} aria-label={`Demand level ${level} of 5`}>
      <span className="effort-bars" aria-hidden="true">
        {HEIGHTS.map((h, i) => (
          <i
            key={i}
            style={{
              height: `${h}px`,
              background: i < level ? COLORS[i] : 'rgba(243, 237, 226, 0.16)',
            }}
          />
        ))}
      </span>
    </span>
  );
}
