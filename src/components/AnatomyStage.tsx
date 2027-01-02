import type { MuscleId } from '../data/muscles';

interface AnatomyStageProps {
  view: 'front' | 'back';
  onViewChange: (v: 'front' | 'back') => void;
  highlights: Partial<Record<MuscleId, number>>;
  selectedMuscle?: MuscleId | null;
  onSelectMuscle?: (id: MuscleId) => void;
  caption?: string;
}

function getMuscleStyle(
  id: MuscleId,
  highlights: Partial<Record<MuscleId, number>>,
  selected?: MuscleId | null
) {
  const intensity = highlights[id] ?? 0;
  const isSelected = selected === id;
  if (isSelected) {
    return {
      fill: '#ff5a2e',
      fillOpacity: 1,
      stroke: '#f3ede2',
      strokeWidth: 1.4,
      filter: 'url(#muscleGlow)',
    };
  }
  if (intensity > 0) {
    const op = Math.min(0.95, 0.35 + intensity * 0.6);
    return {
      fill: '#ff5a2e',
      fillOpacity: op,
      stroke: 'rgba(255, 165, 130, 0.6)',
      strokeWidth: 0.9,
      filter: intensity >= 0.6 ? 'url(#muscleGlow)' : undefined,
    };
  }
  return {
    fill: '#2c3942',
    fillOpacity: 0.92,
    stroke: 'rgba(243, 237, 226, 0.16)',
    strokeWidth: 0.85,
  };
}

export function AnatomyStage({
  view,
  onViewChange,
  highlights,
  selectedMuscle,
  onSelectMuscle,
  caption,
}: AnatomyStageProps) {
  const tap = (id: MuscleId) => ({
    style: { cursor: onSelectMuscle ? 'pointer' : 'default', transition: 'fill 0.25s ease, fill-opacity 0.25s ease' },
    onClick: onSelectMuscle ? () => onSelectMuscle(id) : undefined,
  });

  return (
    <div className="anatomy-stage" role="region" aria-label="Interactive muscle anatomy">
      {/* Subtle gym ring backdrop echoing freegym's iconic circular gym plate */}
      <div className="anatomy-ring" aria-hidden="true">
        <span className="anatomy-ring-text top">CORECUT · 2027</span>
        <span className="anatomy-ring-text bottom">ZERO EXCUSES</span>
      </div>

      {/* Floating view toggle pills */}
      <div className="anatomy-controls" role="tablist" aria-label="Body angle">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'front'}
          className={`pill-ctl ${view === 'front' ? 'active' : ''}`}
          onClick={() => onViewChange('front')}
        >
          Front
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'back'}
          className={`pill-ctl ${view === 'back' ? 'active' : ''}`}
          onClick={() => onViewChange('back')}
        >
          Back
        </button>
      </div>

      {caption && <div className="anatomy-caption">{caption}</div>}

      <svg
        viewBox="0 0 220 330"
        className="anatomy-svg"
        role="img"
        aria-label={view === 'front' ? 'Front muscles anatomy' : 'Back muscles anatomy'}
      >
        <defs>
          <filter id="muscleGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="bodyBase" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e272e" />
            <stop offset="100%" stopColor="#141b20" />
          </linearGradient>
        </defs>

        {/* Base silhouette */}
        <g fill="url(#bodyBase)" stroke="rgba(243,237,226,0.13)" strokeWidth="1">
          {/* Head */}
          <ellipse cx="110" cy="30" rx="18" ry="22" />
          {/* Neck */}
          <path d="M100 49 L120 49 L123 64 L97 64 Z" />
          {/* Torso frame */}
          <path d="M68 68 Q110 58 152 68 L143 158 L138 186 Q110 198 82 186 L77 158 Z" />
          {/* Arms */}
          <path d="M68 68 L48 88 L36 144 L29 184 L41 187 L52 146 L63 108 L74 88 Z" />
          <path d="M152 68 L172 88 L184 144 L191 184 L179 187 L168 146 L157 108 L146 88 Z" />
          {/* Hands */}
          <ellipse cx="34" cy="197" rx="7" ry="11" />
          <ellipse cx="186" cy="197" rx="7" ry="11" />
          {/* Legs */}
          <path d="M82 186 L108 190 L105 262 L98 312 L84 312 L80 262 L76 205 Z" />
          <path d="M138 186 L112 190 L115 262 L122 312 L136 312 L140 262 L144 205 Z" />
          {/* Feet */}
          <ellipse cx="89" cy="318" rx="11" ry="5" />
          <ellipse cx="131" cy="318" rx="11" ry="5" />
        </g>

        {view === 'front' ? (
          <g>
            {/* Traps / Collar */}
            <path
              d="M96 58 L78 66 L94 70 Z M124 58 L142 66 L126 70 Z"
              {...getMuscleStyle('traps', highlights, selectedMuscle)}
              {...tap('traps')}
            />
            {/* Shoulders (Front/Side Delts) */}
            <path
              d="M74 66 Q58 70 53 90 Q59 98 69 94 Q75 82 76 70 Z M146 66 Q162 70 167 90 Q161 98 151 94 Q145 82 144 70 Z"
              {...getMuscleStyle('shoulders', highlights, selectedMuscle)}
              {...tap('shoulders')}
            />
            {/* Chest (Pectorals) */}
            <path
              d="M77 73 Q92 69 108 75 L108 103 Q90 107 76 96 Z M143 73 Q128 69 112 75 L112 103 Q130 107 144 96 Z"
              {...getMuscleStyle('chest', highlights, selectedMuscle)}
              {...tap('chest')}
            />
            {/* Biceps */}
            <path
              d="M52 96 Q61 97 65 110 Q60 128 52 132 Q46 118 52 96 Z M168 96 Q159 97 155 110 Q160 128 168 132 Q174 118 168 96 Z"
              {...getMuscleStyle('biceps', highlights, selectedMuscle)}
              {...tap('biceps')}
            />
            {/* Abs (6-pack bricks!) */}
            <g {...getMuscleStyle('abs', highlights, selectedMuscle)} {...tap('abs')}>
              <rect x="97" y="108" width="11.5" height="14" rx="3" />
              <rect x="111.5" y="108" width="11.5" height="14" rx="3" />
              <rect x="97" y="124.5" width="11.5" height="14" rx="3" />
              <rect x="111.5" y="124.5" width="11.5" height="14" rx="3" />
              <rect x="97.5" y="141" width="11" height="14" rx="3" />
              <rect x="111.5" y="141" width="11" height="14" rx="3" />
              <path d="M98.5 157.5 L121.5 157.5 Q116 177 110 180 Q104 177 98.5 157.5 Z" />
            </g>
            {/* Obliques */}
            <path
              d="M80 106 L94 110 L95 162 L83 166 Q77 136 80 106 Z M140 106 L126 110 L125 162 L137 166 Q143 136 140 106 Z"
              {...getMuscleStyle('obliques', highlights, selectedMuscle)}
              {...tap('obliques')}
            />
            {/* Quads */}
            <path
              d="M79 186 Q95 182 106 192 Q107 232 98 253 Q86 254 81 240 Q75 212 79 186 Z M141 186 Q125 182 114 192 Q113 232 122 253 Q134 254 139 240 Q145 212 141 186 Z"
              {...getMuscleStyle('quads', highlights, selectedMuscle)}
              {...tap('quads')}
            />
            {/* Calves (front glimpse) */}
            <path
              d="M82 266 Q91 264 98 272 Q96 296 90 304 Q82 294 82 266 Z M138 266 Q129 264 122 272 Q124 296 130 304 Q138 294 138 266 Z"
              {...getMuscleStyle('calves', highlights, selectedMuscle)}
              {...tap('calves')}
            />
          </g>
        ) : (
          <g>
            {/* Traps */}
            <path
              d="M110 52 L83 68 L98 86 L110 92 L122 86 L137 68 Z"
              {...getMuscleStyle('traps', highlights, selectedMuscle)}
              {...tap('traps')}
            />
            {/* Rear Delts / Shoulders */}
            <path
              d="M74 68 Q58 72 54 90 Q62 96 71 91 Q77 80 74 68 Z M146 68 Q162 72 166 90 Q158 96 149 91 Q143 80 146 68 Z"
              {...getMuscleStyle('shoulders', highlights, selectedMuscle)}
              {...tap('shoulders')}
            />
            {/* Triceps */}
            <path
              d="M52 96 Q62 96 66 112 Q60 130 50 134 Q44 116 52 96 Z M168 96 Q158 96 154 112 Q160 130 170 134 Q176 116 168 96 Z"
              {...getMuscleStyle('triceps', highlights, selectedMuscle)}
              {...tap('triceps')}
            />
            {/* Mid Back (Rhomboids) */}
            <path
              d="M93 84 L127 84 L122 116 L98 116 Z"
              {...getMuscleStyle('mid-back', highlights, selectedMuscle)}
              {...tap('mid-back')}
            />
            {/* Lats */}
            <path
              d="M74 88 L93 92 L96 138 L82 142 Q71 114 74 88 Z M146 88 L127 92 L124 138 L138 142 Q149 114 146 88 Z"
              {...getMuscleStyle('lats', highlights, selectedMuscle)}
              {...tap('lats')}
            />
            {/* Lower Back */}
            <path
              d="M97 120 L123 120 L120 156 L100 156 Z"
              {...getMuscleStyle('lower-back', highlights, selectedMuscle)}
              {...tap('lower-back')}
            />
            {/* Glutes */}
            <path
              d="M82 158 Q96 154 108 164 L108 196 Q90 202 80 186 Z M138 158 Q124 154 112 164 L112 196 Q130 202 140 186 Z"
              {...getMuscleStyle('glutes', highlights, selectedMuscle)}
              {...tap('glutes')}
            />
            {/* Hamstrings */}
            <path
              d="M81 200 Q95 198 106 204 L102 252 Q88 256 81 244 Z M139 200 Q125 198 114 204 L118 252 Q132 256 139 244 Z"
              {...getMuscleStyle('hamstrings', highlights, selectedMuscle)}
              {...tap('hamstrings')}
            />
            {/* Calves (Gastrocnemius) */}
            <path
              d="M81 262 Q92 258 101 268 Q99 294 90 306 Q80 294 81 262 Z M139 262 Q128 258 119 268 Q121 294 130 306 Q140 294 139 262 Z"
              {...getMuscleStyle('calves', highlights, selectedMuscle)}
              {...tap('calves')}
            />
          </g>
        )}
      </svg>
    </div>
  );
}
