import type { DayKey } from '../data/program';

export const START_DATE = '2027-01-01';
const STRIDE_METERS = 0.76; // 6'0" (183 cm) * 0.415

export interface SetLog {
  weight: number;
  reps: number;
  done: boolean;
}

export interface CardioLog {
  minutes: number;
  distanceKm: number;
  incline?: number;
  speed?: number;
  done: boolean;
}

export interface DailyLog {
  date: string;
  steps: number;
  distanceKmOverride?: number;
  activeMinOverride?: number;
  caloriesBurnedOverride?: number;
  stepsUpdatedAt?: string;
  waterMl: number;
  postureDone: boolean;
  checkedPostureIds: string[];
  workoutSets: Record<string, SetLog[]>;
  cardio?: CardioLog;
  sleepHours?: number;
}

export interface WeightEntry {
  date: string;
  kg: number;
}

export interface WaistEntry {
  date: string;
  cm: number;
}

export interface UserGoals {
  startDate: string;
  startWeight: number;
  targetWeight: number;
  stepsGoal: number;
  burnGoalKcal: number;
  activeMinGoal: number;
  distanceGoalKm: number;
  waterMlGoal: number;
  sleepGoal: number;
}

export interface AppState {
  version: number;
  goals: UserGoals;
  days: Record<string, DailyLog>;
  weightHistory: WeightEntry[];
  waistHistory: WaistEntry[];
  exerciseSwaps?: Record<string, string>;
  selectedWeek?: number;
}

const STORAGE_KEY = 'corecut_fitness_v4';
const LEGACY_KEYS = ['corecut_app_state_v3', 'corecut_app_state_v2', 'corecut_app_state_v1'];

export function getLocalDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayKeyForDate(date = new Date()): DayKey {
  const map: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[date.getDay()];
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return getLocalDateStr(dt);
}

export function daysBetween(startStr: string, endStr: string): number {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const a = new Date(sy, sm - 1, sd).getTime();
  const b = new Date(ey, em - 1, ed).getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatWeekdayShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { weekday: 'short' });
}

export function createEmptyDailyLog(date: string): DailyLog {
  return {
    date,
    steps: 0,
    waterMl: 0,
    postureDone: false,
    checkedPostureIds: [],
    workoutSets: {},
  };
}

export function getDefaultState(): AppState {
  const today = getLocalDateStr();
  const startDate = today >= START_DATE ? START_DATE : today;
  return {
    version: 4,
    goals: {
      startDate,
      startWeight: 93,
      targetWeight: 77,
      stepsGoal: 10000,
      burnGoalKcal: 750,
      activeMinGoal: 90,
      distanceGoalKm: 7.5,
      waterMlGoal: 3500,
      sleepGoal: 7.5,
    },
    days: {
      [today]: createEmptyDailyLog(today),
    },
    weightHistory: [{ date: today, kg: 93 }],
    waistHistory: [],
    exerciseSwaps: {},
    selectedWeek: 1,
  };
}

function migrateLegacy(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !parsed.days || !parsed.goals) return null;
    const def = getDefaultState();
    const oldGoals = parsed.goals as Partial<UserGoals>;
    const oldDays = parsed.days as Record<string, Record<string, unknown>>;
    const newDays: Record<string, DailyLog> = {};
    for (const [date, d] of Object.entries(oldDays)) {
      newDays[date] = {
        date,
        steps: Number(d.steps) || 0,
        stepsUpdatedAt: typeof d.stepsUpdatedAt === 'string' ? d.stepsUpdatedAt : undefined,
        waterMl: Number(d.waterMl) || 0,
        postureDone: Boolean(d.postureDone),
        checkedPostureIds: Array.isArray(d.checkedPostureIds) ? (d.checkedPostureIds as string[]) : [],
        workoutSets: (d.workoutSets as Record<string, SetLog[]>) || {},
        cardio: d.cardio as CardioLog | undefined,
        sleepHours: typeof d.sleepHours === 'number' ? d.sleepHours : undefined,
      };
    }
    return {
      version: 4,
      goals: {
        ...def.goals,
        startDate: oldGoals.startDate || def.goals.startDate,
        startWeight: Number(oldGoals.startWeight) || def.goals.startWeight,
        targetWeight: Number(oldGoals.targetWeight) || def.goals.targetWeight,
        stepsGoal: Number(oldGoals.stepsGoal) || def.goals.stepsGoal,
        waterMlGoal: Number(oldGoals.waterMlGoal) || def.goals.waterMlGoal,
      },
      days: newDays,
      weightHistory: Array.isArray(parsed.weightHistory) ? (parsed.weightHistory as WeightEntry[]) : def.weightHistory,
      waistHistory: Array.isArray(parsed.waistHistory) ? (parsed.waistHistory as WaistEntry[]) : [],
    };
  } catch {
    return null;
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed?.goals && parsed?.days) {
        return {
          ...getDefaultState(),
          ...parsed,
          goals: { ...getDefaultState().goals, ...parsed.goals },
        };
      }
    }
    for (const k of LEGACY_KEYS) {
      const old = localStorage.getItem(k);
      if (old) {
        const m = migrateLegacy(old);
        if (m) return m;
      }
    }
    return getDefaultState();
  } catch {
    return getDefaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function getDailyLog(state: AppState, date: string): DailyLog {
  return state.days[date] ?? createEmptyDailyLog(date);
}

export interface DayActivityStats {
  steps: number;
  distanceKm: number;
  walkKcal: number;
  gymKcal: number;
  inclineBonusKcal: number;
  totalBurnKcal: number;
  activeMin: number;
  completedSets: number;
  isManualDistance: boolean;
  isManualBurn: boolean;
  isManualActiveMin: boolean;
}

// Evidence-based conservative active-burn calculations for a 6'0" lifter
export function computeDayActivity(log: DailyLog, bodyWeightKg: number): DayActivityStats {
  const steps = Math.max(0, log.steps || 0);
  const cardioDist =
    log.cardio?.done && typeof log.cardio.distanceKm === 'number' && log.cardio.distanceKm > 0
      ? log.cardio.distanceKm
      : 0;
  const cardioMin =
    log.cardio?.done && log.cardio.minutes > 0 ? Math.round(log.cardio.minutes) : 0;

  // Use the greater of step-derived or treadmill distance to avoid double-counting
  const stepDistanceKm = (steps * STRIDE_METERS) / 1000;
  const autoDistanceKm = Math.max(stepDistanceKm, cardioDist);
  const distanceKm =
    typeof log.distanceKmOverride === 'number' && log.distanceKmOverride > 0
      ? log.distanceKmOverride
      : autoDistanceKm;

  // Net active walking kcal ≈ 0.75 kcal / kg / km (avoids double-counting resting BMR)
  const walkKcal = Math.round(Math.max(stepDistanceKm, log.distanceKmOverride && log.distanceKmOverride > 0 ? log.distanceKmOverride : 0) * bodyWeightKg * 0.75);

  const completedSets = Object.values(log.workoutSets || {}).reduce(
    (sum, sets) => sum + sets.filter((s) => s.done).length,
    0
  );
  // Conservative strength net burn (~13 kcal per completed hard set including rest periods)
  const gymKcal = Math.round(completedSets * 13);

  // Auto treadmill burn based on logged distance (only adds the delta beyond step burn)
  const cardioKcal =
    cardioDist > 0 ? Math.round(cardioDist * bodyWeightKg * 0.75) : 0;
  const inclineBonusKcal =
    cardioKcal > 0 ? Math.max(0, cardioKcal - walkKcal) : 0;

  const autoBurnKcal = walkKcal + gymKcal + inclineBonusKcal;
  const totalBurnKcal =
    typeof log.caloriesBurnedOverride === 'number' && log.caloriesBurnedOverride > 0
      ? Math.round(log.caloriesBurnedOverride)
      : autoBurnKcal;

  // Estimated active time: max(steps/100, treadmill min) + ~2.5 min per strength set + posture
  const walkMin = Math.max(Math.round(steps / 100), cardioMin);
  const liftMin = Math.round(completedSets * 2.5);
  const postureMin = log.postureDone ? 8 : Math.round((log.checkedPostureIds.length / 5) * 8);
  const autoActiveMin = walkMin + liftMin + postureMin;
  const activeMin =
    typeof log.activeMinOverride === 'number' && log.activeMinOverride > 0
      ? Math.round(log.activeMinOverride)
      : autoActiveMin;

  return {
    steps,
    distanceKm: Math.round(distanceKm * 100) / 100,
    walkKcal,
    gymKcal,
    inclineBonusKcal,
    totalBurnKcal,
    activeMin,
    completedSets,
    isManualDistance: typeof log.distanceKmOverride === 'number' && log.distanceKmOverride > 0,
    isManualBurn: typeof log.caloriesBurnedOverride === 'number' && log.caloriesBurnedOverride > 0,
    isManualActiveMin: typeof log.activeMinOverride === 'number' && log.activeMinOverride > 0,
  };
}

export function getPreviousSetsForExercise(
  state: AppState,
  exerciseId: string,
  beforeDate: string
): SetLog[] | null {
  const dates = Object.keys(state.days)
    .filter((d) => d < beforeDate)
    .sort()
    .reverse();
  for (const d of dates) {
    const sets = state.days[d]?.workoutSets?.[exerciseId];
    if (sets && sets.some((s) => s.done)) return sets;
  }
  return null;
}

export interface ExercisePR {
  exerciseId: string;
  bestWeight: number;
  bestReps: number;
  est1RM: number;
  date: string;
}

export function computeExercisePRs(state: AppState): Record<string, ExercisePR> {
  const prs: Record<string, ExercisePR> = {};
  for (const [date, log] of Object.entries(state.days)) {
    for (const [exerciseId, sets] of Object.entries(log.workoutSets || {})) {
      for (const s of sets) {
        if (!s.done || s.reps <= 0) continue;
        const e1rm = s.weight > 0 ? s.weight * (1 + s.reps / 30) : s.reps;
        const existing = prs[exerciseId];
        if (!existing || e1rm > existing.est1RM) {
          prs[exerciseId] = {
            exerciseId,
            bestWeight: s.weight,
            bestReps: s.reps,
            est1RM: Math.round(e1rm * 10) / 10,
            date,
          };
        }
      }
    }
  }
  return prs;
}

export function getStepStreak(state: AppState, today = getLocalDateStr()): number {
  let streak = 0;
  let cursor = today;
  if ((state.days[cursor]?.steps ?? 0) < state.goals.stepsGoal) {
    cursor = addDays(cursor, -1);
  }
  while (streak < 365 && cursor >= state.goals.startDate) {
    if ((state.days[cursor]?.steps ?? 0) >= state.goals.stepsGoal) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function getJourneyDays(
  state: AppState,
  endDate = getLocalDateStr(),
  maxDays = 14
): { date: string; label: string; log: DailyLog }[] {
  const start = state.goals.startDate;
  const elapsed = daysBetween(start, endDate) + 1;
  const count = Math.min(maxDays, Math.max(1, elapsed));
  const out: { date: string; label: string; log: DailyLog }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = addDays(endDate, -i);
    if (d < start) continue;
    out.push({ date: d, label: formatShortDate(d), log: getDailyLog(state, d) });
  }
  return out;
}

export function getLatestWeight(state: AppState): number {
  if (state.weightHistory.length === 0) return state.goals.startWeight;
  const sorted = [...state.weightHistory].sort((a, b) => a.date.localeCompare(b.date));
  return sorted[sorted.length - 1].kg;
}

export function getLatestWaist(state: AppState): number | null {
  if (state.waistHistory.length === 0) return null;
  const sorted = [...state.waistHistory].sort((a, b) => a.date.localeCompare(b.date));
  return sorted[sorted.length - 1].cm;
}

export function parseIncomingStepsFromUrl(): number | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('steps');
  if (!raw) return null;
  const num = Math.round(Number(raw.replace(/,/g, '')));
  if (!Number.isFinite(num) || num < 0 || num > 100000) return null;
  return num;
}

export function clearIncomingUrlParams(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.delete('steps');
  window.history.replaceState({}, '', url.pathname + url.hash);
}

export function playRestDoneTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [740, 988].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.07, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.2);
    });
    if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
  } catch {
    // ignore
  }
}

export function attachDialogLightDismissFallback(dialog: HTMLDialogElement | null): () => void {
  if (!dialog) return () => {};
  if ('closedBy' in HTMLDialogElement.prototype) return () => {};
  let pressedOutside = false;
  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  const onDown = (e: PointerEvent) => {
    pressedOutside = isOutside(e);
  };
  const onUp = (e: PointerEvent) => {
    if (pressedOutside && isOutside(e)) dialog.close();
  };
  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
}
