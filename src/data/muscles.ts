import { DAY_ORDER, DAY_PLAN, type DayKey, type ExerciseDef } from './program';

export type MuscleId =
  | 'chest'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'lats'
  | 'mid-back'
  | 'traps'
  | 'lower-back'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

export interface MuscleMeta {
  id: MuscleId;
  label: string;
  view: 'front' | 'back' | 'both';
  role: string;
}

export const MUSCLES: MuscleMeta[] = [
  { id: 'chest', label: 'Chest', view: 'front', role: 'Pushes arms forward & together' },
  { id: 'shoulders', label: 'Shoulders', view: 'both', role: 'Frames V-taper width & overhead press' },
  { id: 'biceps', label: 'Biceps', view: 'front', role: 'Flexes elbows & pulls arms in' },
  { id: 'triceps', label: 'Triceps', view: 'back', role: 'Locks out presses & dips' },
  { id: 'lats', label: 'Lats', view: 'back', role: 'Pulls elbows down for wide back' },
  { id: 'mid-back', label: 'Mid Back', view: 'back', role: 'Retracts shoulders for upright posture' },
  { id: 'traps', label: 'Traps', view: 'back', role: 'Stabilizes neck & carries heavy weight' },
  { id: 'lower-back', label: 'Lower Back', view: 'back', role: 'Supports hinges & upright torso' },
  { id: 'abs', label: 'Abs', view: 'front', role: 'Curls ribs to pelvis for 6-pack bricks' },
  { id: 'obliques', label: 'Obliques', view: 'front', role: 'Resists twisting & locks waist tight' },
  { id: 'glutes', label: 'Glutes', view: 'back', role: 'Drives hips & protects lower back' },
  { id: 'quads', label: 'Quads', view: 'front', role: 'Extends knees on squats & presses' },
  { id: 'hamstrings', label: 'Hamstrings', view: 'back', role: 'Bends knees & powers hip hinges' },
  { id: 'calves', label: 'Calves', view: 'back', role: 'Raises heels with every step' },
];

export const MUSCLE_MAP: Record<MuscleId, MuscleMeta> = Object.fromEntries(
  MUSCLES.map((m) => [m.id, m])
) as Record<MuscleId, MuscleMeta>;

export interface ExerciseMeta {
  primary: MuscleId[];
  secondary: MuscleId[];
  effort: 1 | 2 | 3 | 4 | 5;
  loadType?: 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight';
  barWeight?: number; // empty bar kg for BarbellLoader
}

export const EXERCISE_META: Record<string, ExerciseMeta> = {
  // Monday — Upper A
  'incline-db-press': { primary: ['chest'], secondary: ['shoulders', 'triceps'], effort: 4, loadType: 'dumbbell' },
  'lat-pulldown': { primary: ['lats'], secondary: ['biceps', 'mid-back'], effort: 4, loadType: 'cable' },
  'chest-supported-db-row': { primary: ['mid-back', 'lats'], secondary: ['biceps', 'shoulders'], effort: 4, loadType: 'dumbbell' },
  'pec-deck': { primary: ['chest'], secondary: ['shoulders'], effort: 3, loadType: 'machine' },
  'lateral-raise': { primary: ['shoulders'], secondary: [], effort: 2, loadType: 'dumbbell' },
  'overhead-tricep': { primary: ['triceps'], secondary: [], effort: 2, loadType: 'cable' },

  // Tuesday — Lower A + Abs
  'db-goblet-squat': { primary: ['quads', 'glutes'], secondary: ['abs'], effort: 4, loadType: 'dumbbell' },
  'seated-leg-curl': { primary: ['hamstrings'], secondary: ['calves'], effort: 3, loadType: 'machine' },
  'db-calf-raise': { primary: ['calves'], secondary: [], effort: 2, loadType: 'dumbbell' },
  'smith-rdl': { primary: ['hamstrings', 'glutes'], secondary: ['lower-back'], effort: 4, loadType: 'dumbbell' },
  'cable-crunch': { primary: ['abs'], secondary: ['obliques'], effort: 3, loadType: 'cable' },

  // Wednesday — Athletic Core & Lunges
  'lunges-wed': { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'], effort: 4, loadType: 'dumbbell' },
  'pallof-press': { primary: ['obliques', 'abs'], secondary: ['shoulders'], effort: 2, loadType: 'cable' },
  'forearm-plank': { primary: ['abs', 'obliques'], secondary: ['shoulders'], effort: 2, loadType: 'bodyweight' },
  'decline-situp-wed': { primary: ['abs'], secondary: [], effort: 3, loadType: 'bodyweight' },
  'mountain-climber-wed': { primary: ['abs', 'obliques'], secondary: ['quads', 'shoulders'], effort: 3, loadType: 'bodyweight' },

  // Thursday — Upper B
  'seated-cable-row': { primary: ['mid-back', 'lats'], secondary: ['biceps', 'lower-back'], effort: 4, loadType: 'cable' },
  'chest-press-machine': { primary: ['chest'], secondary: ['triceps', 'shoulders'], effort: 4, loadType: 'machine' },
  'one-arm-pulldown': { primary: ['lats'], secondary: ['biceps'], effort: 3, loadType: 'cable' },
  'overhead-press': { primary: ['shoulders'], secondary: ['triceps'], effort: 4, loadType: 'dumbbell' },
  'reverse-pec-deck': { primary: ['shoulders', 'mid-back'], secondary: ['traps'], effort: 2, loadType: 'machine' },
  'preacher-curl': { primary: ['biceps'], secondary: [], effort: 2, loadType: 'barbell', barWeight: 10 },

  // Friday — Lower B + Abs
  'horizontal-leg-press': { primary: ['quads', 'glutes'], secondary: ['hamstrings'], effort: 5, loadType: 'machine' },
  'hyperextension': { primary: ['glutes', 'hamstrings', 'lower-back'], secondary: [], effort: 3, loadType: 'bodyweight' },
  'leg-extension': { primary: ['quads'], secondary: [], effort: 3, loadType: 'machine' },
  'seated-leg-curl-fri': { primary: ['hamstrings'], secondary: ['calves'], effort: 3, loadType: 'machine' },
  'floor-leg-raise': { primary: ['abs'], secondary: ['obliques'], effort: 2, loadType: 'bodyweight' },
  'cable-crunch-fri': { primary: ['abs'], secondary: ['obliques'], effort: 3, loadType: 'cable' },

  // Saturday — Arms, Shoulders & Sweat
  'db-pullover': { primary: ['lats', 'chest'], secondary: ['triceps'], effort: 3, loadType: 'dumbbell' },
  'tempo-pushups': { primary: ['chest'], secondary: ['triceps', 'shoulders', 'abs'], effort: 3, loadType: 'bodyweight' },
  'tricep-dips': { primary: ['triceps'], secondary: ['chest', 'shoulders'], effort: 3, loadType: 'bodyweight' },
  'sat-bicep-curl': { primary: ['biceps'], secondary: [], effort: 3, loadType: 'barbell', barWeight: 10 },
  'face-pull': { primary: ['mid-back', 'shoulders'], secondary: ['traps'], effort: 2, loadType: 'cable' },
  'sat-lateral-raise': { primary: ['shoulders'], secondary: [], effort: 2, loadType: 'dumbbell' },
  'cross-bicycle-crunch': { primary: ['obliques', 'abs'], secondary: [], effort: 2, loadType: 'bodyweight' },
  'farmers-carry': { primary: ['traps', 'mid-back'], secondary: ['abs', 'obliques', 'calves'], effort: 4, loadType: 'dumbbell' },
};

export interface SwapOption {
  name: string;
  equipment: string;
  cue: string;
}

// Instant in-place swaps matched to user's actual gym (when a machine is busy or for variety)
export const EXERCISE_SWAPS: Record<string, SwapOption[]> = {
  'incline-db-press': [
    { name: 'Aerofit Chest Press Machine', equipment: 'Aerofit Press (#1)', cue: 'Same controlled stretch, zero setup time.' },
    { name: 'Flat DB Press', equipment: 'Flat Bench + Hex DBs', cue: 'Elbows ~45°, full deep stretch at bottom.' },
  ],
  'lat-pulldown': [
    { name: '1-Arm Cable Pulldown', equipment: 'Cable Crossover (D-Handle)', cue: 'Half-kneeling pull straight to hip pocket.' },
    { name: 'DB Pullover', equipment: 'Flat Bench + Hex DB', cue: 'Keep ribs down and stretch lats behind head.' },
  ],
  'chest-supported-db-row': [
    { name: 'Seated Cable Row', equipment: 'Cable Low Pulley', cue: 'Tall chest, pull V-bar to lower ribs.' },
    { name: '1-Arm DB Row', equipment: 'Bench + Hex DB', cue: 'Brace knee & hand on bench, drive elbow to hip.' },
  ],
  'pec-deck': [
    { name: 'Cable Chest Fly', equipment: 'Cable Crossover', cue: 'Slight forward lean, hug a tree smoothly.' },
    { name: 'Slow-Tempo Pushups', equipment: 'Floor / Yoga Mat', cue: '3-sec lowering, chest grazes mat.' },
  ],
  'lateral-raise': [
    { name: 'Single-Arm Cable Lateral Raise', equipment: 'Cable Low Pulley', cue: 'Constant tension from bottom to top.' },
    { name: 'Upright Cable Rope Row', equipment: 'Cable Crossover', cue: 'Elbows lead up slightly below shoulders.' },
  ],
  'db-goblet-squat': [
    { name: 'Aerofit Horizontal Leg Press', equipment: 'Aerofit Leg Press (#5)', cue: 'Zero balance demand, deep knee bend.' },
    { name: 'DB Reverse Lunges', equipment: 'Hex DBs + Open Floor', cue: 'Step straight back, drive up through front heel.' },
  ],
  'seated-leg-curl': [
    { name: 'DB Romanian Deadlift (RDL)', equipment: 'Heavy Hex DBs', cue: 'Hinge hips back keeping slight knee bend.' },
    { name: '45° Hyperextension', equipment: '45° Hyperextension Bench', cue: 'Tuck chin slightly to bias hamstrings & glutes.' },
  ],
  'horizontal-leg-press': [
    { name: 'Dumbbell Goblet Squat', equipment: '1 Heavy Hex DB', cue: 'Keep chest tall, pause 1s at bottom.' },
    { name: 'DB Walking Lunges', equipment: 'Hex DBs + Open Floor', cue: 'Controlled steps, back knee near floor.' },
  ],
  'cable-crunch': [
    { name: 'Decline Bench Sit-Ups', equipment: 'Decline Ab Bench', cue: 'Curl ribs to pelvis — slow 3s down.' },
    { name: 'Lying Floor Leg Raises', equipment: 'Yoga Mat', cue: 'Press lower back flat into mat the whole rep.' },
  ],
  'cable-crunch-fri': [
    { name: 'Slow Bicycle / Cross Crunches', equipment: 'Yoga Mat', cue: 'Opposite shoulder to knee, pause 1s.' },
    { name: 'RKC Forearm Plank', equipment: 'Yoga Mat', cue: 'Max glute & ab squeeze for 45 seconds.' },
  ],
  'cross-bicycle-crunch': [
    { name: 'Side Plank (Both Sides)', equipment: 'Yoga Mat', cue: 'Straight body line — 30–40s per side.' },
    { name: 'Dead Bug (Controlled)', equipment: 'Yoga Mat', cue: 'Lower opposite arm/leg without arching back.' },
  ],
};

export function getMuscleIntensityForDay(dayKey: DayKey): Partial<Record<MuscleId, number>> {
  const plan = DAY_PLAN[dayKey];
  const map: Partial<Record<MuscleId, number>> = {};
  if (!plan || plan.type === 'rest') return map;
  for (const ex of plan.exercises) {
    const meta = EXERCISE_META[ex.id];
    if (!meta) continue;
    for (const m of meta.primary) {
      map[m] = Math.min(1, (map[m] ?? 0) + ex.sets * 0.25);
    }
    for (const m of meta.secondary) {
      map[m] = Math.min(1, (map[m] ?? 0) + ex.sets * 0.12);
    }
  }
  return map;
}

// Counts fractional weekly sets per muscle (primary = 1, secondary = 0.5, Schoenfeld 2017)
export function getPlannedWeeklyVolume(): { id: MuscleId; label: string; sets: number }[] {
  const totals: Partial<Record<MuscleId, number>> = {};
  for (const dk of DAY_ORDER) {
    const plan = DAY_PLAN[dk];
    if (plan.type === 'rest') continue;
    for (const ex of plan.exercises) {
      const meta = EXERCISE_META[ex.id];
      if (!meta) continue;
      for (const m of meta.primary) {
        totals[m] = (totals[m] ?? 0) + ex.sets;
      }
      for (const m of meta.secondary) {
        totals[m] = (totals[m] ?? 0) + ex.sets * 0.5;
      }
    }
  }
  return MUSCLES.map((m) => ({
    id: m.id,
    label: m.label,
    sets: Math.round((totals[m.id] ?? 0) * 10) / 10,
  }))
    .filter((x) => x.sets > 0)
    .sort((a, b) => b.sets - a.sets);
}

export function getPrimaryMuscleIdsForExercise(ex: ExerciseDef): MuscleId[] {
  return EXERCISE_META[ex.id]?.primary ?? [];
}

export function getExerciseEffort(ex: ExerciseDef): 1 | 2 | 3 | 4 | 5 {
  return EXERCISE_META[ex.id]?.effort ?? 3;
}
