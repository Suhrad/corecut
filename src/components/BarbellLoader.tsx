interface BarbellLoaderProps {
  weightKg: number;
  barWeightKg?: number;
}

interface PlateDef {
  kg: number;
  color: string;
  height: number;
  width: number;
}

const PLATES: PlateDef[] = [
  { kg: 25, color: '#c9362b', height: 52, width: 11 },
  { kg: 20, color: '#2a62c4', height: 50, width: 10 },
  { kg: 15, color: '#f0b51e', height: 44, width: 9 },
  { kg: 10, color: '#2f9a57', height: 38, width: 8 },
  { kg: 5, color: '#f3ede2', height: 30, width: 7 },
  { kg: 2.5, color: '#d3392b', height: 24, width: 6 },
  { kg: 1.25, color: '#8d9aa3', height: 18, width: 5 },
];

function computePerSide(totalKg: number, barKg: number): PlateDef[] {
  let rem = Math.max(0, (totalKg - barKg) / 2);
  const out: PlateDef[] = [];
  for (const p of PLATES) {
    while (rem + 0.001 >= p.kg && out.length < 7) {
      out.push(p);
      rem -= p.kg;
    }
  }
  return out;
}

export function BarbellLoader({ weightKg, barWeightKg = 10 }: BarbellLoaderProps) {
  const plates = computePerSide(weightKg, barWeightKg);
  const label =
    weightKg <= barWeightKg
      ? `Empty bar (${barWeightKg} kg)`
      : plates.length === 0
        ? `${weightKg} kg total`
        : `${plates.map((p) => p.kg).join(' + ')} kg each side`;

  const renderSide = () => {
    let cursorX = 112;
    return plates.map((p, i) => {
      const x = cursorX;
      cursorX += p.width + 2;
      const y = 37 - p.height / 2;
      return (
        <g key={`${p.kg}-${i}`}>
          <rect x={x} y={y} width={p.width} height={p.height} rx={2} fill={p.color} />
          <rect
            x={x + 1.5}
            y={y + 3}
            width={Math.max(1.5, p.width * 0.25)}
            height={p.height - 6}
            rx={1}
            fill="rgba(255,255,255,0.34)"
          />
        </g>
      );
    });
  };

  return (
    <div className="barbell-loader" aria-label={label}>
      <svg viewBox="-230 0 460 74" width="100%" style={{ height: 48, display: 'block' }} aria-hidden="true">
        {/* Shaft */}
        <rect x="-210" y="34.5" width="420" height="5" rx="2.5" fill="#8d9aa3" opacity="0.85" />
        {/* Collars */}
        <rect x="103" y="30" width="7" height="14" rx="2" fill="#f3ede2" opacity="0.9" />
        <rect x="-110" y="30" width="7" height="14" rx="2" fill="#f3ede2" opacity="0.9" />
        {/* Right plates */}
        <g>{renderSide()}</g>
        {/* Mirrored left plates */}
        <g transform="scale(-1 1)">{renderSide()}</g>
        {/* Readout pill */}
        <text
          x="0"
          y="24"
          textAnchor="middle"
          fill="#f3ede2"
          fontSize="13"
          fontWeight="700"
          fontFamily="Archivo, sans-serif"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {label}
        </text>
      </svg>
    </div>
  );
}
