import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Dumbbell,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Watch,
  Flame,
  Droplets,
  Check,
  Trophy,
  Moon,
  ChevronDown,
  ArrowUpRight,
  ArrowLeftRight,
  Route,
  Timer,
  Footprints,
} from 'lucide-react';
import {
  DAY_ORDER,
  DAY_PLAN,
  POSTURE_MOVES,
  ROADMAP_PHASES,
  type DayKey,
  type ExerciseDef,
} from './data/program';
import {
  EXERCISE_META,
  EXERCISE_SWAPS,
  MUSCLES,
  MUSCLE_MAP,
  getExerciseEffort,
  getMuscleIntensityForDay,
  getPlannedWeeklyVolume,
  type MuscleId,
} from './data/muscles';
import {
  addDays,
  attachDialogLightDismissFallback,
  clearIncomingUrlParams,
  computeDayActivity,
  computeExercisePRs,
  createEmptyDailyLog,
  daysBetween,
  formatShortDate,
  formatWeekdayShort,
  getDailyLog,
  getDayKeyForDate,
  getDefaultState,
  getJourneyDays,
  getLatestWaist,
  getLatestWeight,
  getLocalDateStr,
  getPreviousSetsForExercise,
  getStepStreak,
  loadState,
  parseIncomingStepsFromUrl,
  playRestDoneTone,
  saveState,
  type AppState,
  type DailyLog,
  type SetLog,
  type UserGoals,
} from './lib/storage';
import { TripleRings } from './components/TripleRings';
import { WeightChart } from './components/WeightChart';
import { BarChart } from './components/BarChart';
import { ExerciseModal } from './components/ExerciseModal';
import { RestTimer } from './components/RestTimer';
import { ActivityModal } from './components/ActivityModal';
import { SettingsModal } from './components/SettingsModal';
import { LoginScreen } from './components/LoginScreen';
import { AnatomyStage } from './components/AnatomyStage';
import { BarbellLoader } from './components/BarbellLoader';
import { EffortBars } from './components/EffortBars';

type Tab = 'today' | 'train' | 'analytics';

const DELOAD_WEEKS = new Set([4, 8, 12]);

function getWeekCue(week: number): string {
  if (DELOAD_WEEKS.has(week)) {
    return `Week ${week} (Reset). Same weight, 2 easy sets instead of 3. Recover stronger.`;
  }
  if (week <= 3) return `Week ${week}. Lock in crisp form — leave 2 reps in the tank.`;
  if (week <= 7) return `Week ${week}. Push progressive overload — add 1 rep or +2.5 kg when ready.`;
  return `Week ${week}. Peak consistency — chase clean PRs and hit 10k steps daily.`;
}

function buildInitialSets(ex: ExerciseDef, prev: SetLog[] | null, setCount: number): SetLog[] {
  return Array.from({ length: setCount }, (_, i) => {
    const p = prev?.[i] ?? prev?.[prev.length - 1];
    return {
      weight: p ? p.weight : (ex.defaultWeight ?? 0),
      reps: p ? p.reps : ex.targetMinReps,
      done: false,
    };
  });
}

function formatOverloadNudge(prevSets: SetLog[], ex: ExerciseDef): string {
  const done = prevSets.filter((s) => s.done);
  if (done.length === 0) return '';
  const w = done[0].weight;
  const repsStr = done.map((s) => s.reps).join(', ');
  const hitMax = done.every((s) => s.reps >= ex.targetMaxReps);
  if (ex.unit === 'sec') {
    return `Last time ${repsStr}s.${hitMax ? ' Hold 5s longer today.' : ' Stay rock solid.'}`;
  }
  if (w > 0) {
    return hitMax
      ? `Last time ${w} kg × ${repsStr}. Ready for +2.5 kg.`
      : `Last time ${w} kg × ${repsStr}. Same weight, one more rep.`;
  }
  return hitMax
    ? `Last time ${repsStr} reps. Slow down or add light weight.`
    : `Last time ${repsStr} reps. Aim for 1 more rep.`;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [authState, setAuthState] = useState<{
    configured: boolean;
    authenticated: boolean;
    email?: string;
  }>({ configured: false, authenticated: true });
  const [tab, setTab] = useState<Tab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [selectedDayKey, setSelectedDayKey] = useState<DayKey>(() => getDayKeyForDate());
  const [bodyView, setBodyView] = useState<'front' | 'back'>('front');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeExercise, setActiveExercise] = useState<ExerciseDef | null>(null);
  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Analytics inputs
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');

  // Rest timer (with totalSeconds for bottom shrinking orange bar)
  const [timer, setTimer] = useState<{
    secondsLeft: number;
    totalSeconds: number;
    running: boolean;
    label: string;
  } | null>(null);

  const selectedWeek = state.selectedWeek ?? 1;
  const isDeloadWeek = DELOAD_WEEKS.has(selectedWeek);
  const exerciseSwaps = state.exerciseSwaps ?? {};

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Verify server-side HttpOnly session cookie
  useEffect(() => {
    let active = true;
    fetch('/api/auth', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { configured: false, authenticated: true }))
      .then((d: { configured?: boolean; authenticated?: boolean; email?: string }) => {
        if (!active) return;
        setAuthState({
          configured: Boolean(d.configured),
          authenticated: d.configured ? Boolean(d.authenticated) : true,
          email: d.email,
        });
      })
      .catch(() => {
        if (active) setAuthState({ configured: false, authenticated: true });
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' });
    } catch {
      // ignore
    }
    setAuthState((prev) => ({ ...prev, authenticated: false, email: undefined }));
  };

  // Auto-import ?steps=XXXX URL quick-sync
  useEffect(() => {
    const incoming = parseIncomingStepsFromUrl();
    if (incoming !== null) {
      const today = getLocalDateStr();
      const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      setState((prev) => {
        const cur = getDailyLog(prev, today);
        return {
          ...prev,
          days: { ...prev.days, [today]: { ...cur, steps: incoming, stepsUpdatedAt: timeStr } },
        };
      });
      clearIncomingUrlParams();
      setToast(`Synced ${incoming.toLocaleString('en-IN')} steps`);
    }
  }, []);

  // Rest timer countdown
  useEffect(() => {
    if (!timer || !timer.running) return;
    const id = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev || !prev.running) return prev;
        if (prev.secondsLeft <= 1) {
          playRestDoneTone();
          return { ...prev, secondsLeft: 0, running: false };
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer?.running]);

  useEffect(() => attachDialogLightDismissFallback(resetDialogRef.current), []);

  const todayStr = getLocalDateStr();
  const isToday = selectedDate === todayStr;
  const currentLog = getDailyLog(state, selectedDate);
  const currentPlan = DAY_PLAN[selectedDayKey];
  const dayNumber = daysBetween(state.goals.startDate, selectedDate) + 1;
  const latestWeight = getLatestWeight(state);
  const latestWaist = getLatestWaist(state);

  const activity = useMemo(
    () => computeDayActivity(currentLog, latestWeight),
    [currentLog, latestWeight]
  );

  // Anatomy stage highlights: 7-day heatmap on Today, today's split on Train, full week on Analytics
  const sevenDayHeatmap = useMemo(() => {
    const map: Partial<Record<MuscleId, number>> = {};
    for (let i = 0; i < 7; i++) {
      const d = addDays(selectedDate, -i);
      const log = state.days[d];
      if (!log?.workoutSets) continue;
      for (const [exId, sets] of Object.entries(log.workoutSets)) {
        const doneCount = sets.filter((s) => s.done).length;
        if (doneCount === 0) continue;
        const meta = EXERCISE_META[exId];
        if (!meta) continue;
        for (const m of meta.primary) map[m] = Math.min(1, (map[m] ?? 0) + doneCount * 0.2);
        for (const m of meta.secondary) map[m] = Math.min(1, (map[m] ?? 0) + doneCount * 0.1);
      }
    }
    return map;
  }, [state.days, selectedDate]);

  const plannedVolume = useMemo(() => getPlannedWeeklyVolume(), []);
  const weeklyHeatmap = useMemo(() => {
    const maxSets = Math.max(...plannedVolume.map((v) => v.sets), 1);
    const map: Partial<Record<MuscleId, number>> = {};
    for (const v of plannedVolume) map[v.id] = v.sets / maxSets;
    return map;
  }, [plannedVolume]);

  const dayMuscleHighlights = useMemo(
    () => getMuscleIntensityForDay(selectedDayKey),
    [selectedDayKey]
  );

  const stageHighlights =
    tab === 'today' ? sevenDayHeatmap : tab === 'train' ? dayMuscleHighlights : weeklyHeatmap;

  const stageCaption =
    selectedMuscle
      ? MUSCLE_MAP[selectedMuscle].label
      : tab === 'today'
        ? Object.keys(sevenDayHeatmap).length > 0
          ? '7-day heatmap'
          : 'Log sets to light up'
        : tab === 'train'
          ? currentPlan.type === 'rest'
            ? 'Full recovery'
            : `${currentPlan.shortLabel} targets`
          : 'Weekly balance';

  const handleSelectMuscle = (m: MuscleId) => {
    const next = selectedMuscle === m ? null : m;
    setSelectedMuscle(next);
    if (next) {
      const targetView = MUSCLE_MAP[next].view;
      if (targetView !== 'both') setBodyView(targetView);
      if (tab === 'train') {
        const match = currentPlan.exercises.find((ex) => {
          const meta = EXERCISE_META[ex.id];
          return meta && (meta.primary.includes(next) || meta.secondary.includes(next));
        });
        if (match) {
          const el = document.getElementById(`ex-${match.id}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }
  };

  const updateDay = (date: string, updater: (log: DailyLog) => DailyLog) => {
    setState((prev) => {
      const existing = prev.days[date] ?? createEmptyDailyLog(date);
      return { ...prev, days: { ...prev.days, [date]: updater(existing) } };
    });
  };

  const shiftDate = (delta: number) => {
    const next = addDays(selectedDate, delta);
    if (next < state.goals.startDate) return;
    setSelectedDate(next);
    const [y, m, d] = next.split('-').map(Number);
    setSelectedDayKey(getDayKeyForDate(new Date(y, m - 1, d)));
  };

  const saveActivity = (payload: {
    steps: number;
    distanceKmOverride?: number;
    activeMinOverride?: number;
    caloriesBurnedOverride?: number;
  }) => {
    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    updateDay(selectedDate, (log) => ({
      ...log,
      steps: payload.steps,
      distanceKmOverride: payload.distanceKmOverride,
      activeMinOverride: payload.activeMinOverride,
      caloriesBurnedOverride: payload.caloriesBurnedOverride,
      stepsUpdatedAt: timeStr,
    }));
    setToast(`Saved ${payload.steps.toLocaleString('en-IN')} steps`);
  };

  const quickAddSteps = (delta: number) => {
    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    updateDay(selectedDate, (log) => ({
      ...log,
      steps: Math.max(0, log.steps + delta),
      stepsUpdatedAt: timeStr,
    }));
    setToast(`+${delta.toLocaleString('en-IN')} steps`);
  };

  const adjustWater = (deltaMl: number) => {
    updateDay(selectedDate, (log) => ({
      ...log,
      waterMl: Math.max(0, Math.min(8000, log.waterMl + deltaMl)),
    }));
  };

  const getTargetSets = (ex: ExerciseDef) => (isDeloadWeek ? Math.max(2, ex.sets - 1) : ex.sets);

  const getSets = (ex: ExerciseDef): SetLog[] => {
    const target = getTargetSets(ex);
    const existing = currentLog.workoutSets[ex.id];
    if (existing && existing.length === target) return existing;
    return buildInitialSets(ex, getPreviousSetsForExercise(state, ex.id, selectedDate), target);
  };

  const updateSetField = (ex: ExerciseDef, idx: number, field: 'weight' | 'reps', value: number) => {
    const safeVal = Math.max(0, value);
    const target = getTargetSets(ex);
    updateDay(selectedDate, (log) => {
      const prev = getPreviousSetsForExercise(state, ex.id, selectedDate);
      const list =
        log.workoutSets[ex.id]?.length === target
          ? log.workoutSets[ex.id].map((s) => ({ ...s }))
          : buildInitialSets(ex, prev, target);
      list[idx] = { ...list[idx], [field]: safeVal };
      return { ...log, workoutSets: { ...log.workoutSets, [ex.id]: list } };
    });
  };

  const toggleSetDone = (ex: ExerciseDef, idx: number) => {
    const currentSets = getSets(ex);
    const willBeDone = !currentSets[idx].done;
    const completedWeight = currentSets[idx].weight;
    const target = getTargetSets(ex);

    updateDay(selectedDate, (log) => {
      const prev = getPreviousSetsForExercise(state, ex.id, selectedDate);
      const list =
        log.workoutSets[ex.id]?.length === target
          ? log.workoutSets[ex.id].map((s) => ({ ...s }))
          : buildInitialSets(ex, prev, target);
      list[idx] = { ...list[idx], done: willBeDone };
      // Like freegym: auto-copy completed weight into next unchecked set
      if (willBeDone && idx + 1 < list.length && !list[idx + 1].done && completedWeight > 0) {
        list[idx + 1] = { ...list[idx + 1], weight: completedWeight };
      }
      return { ...log, workoutSets: { ...log.workoutSets, [ex.id]: list } };
    });

    if (willBeDone && ex.restSec > 0) {
      setTimer({
        secondsLeft: ex.restSec,
        totalSeconds: ex.restSec,
        running: true,
        label: exerciseSwaps[ex.id] || ex.name,
      });
    }
  };

  // One-tap inline cycle swap (exact freegym mechanic!)
  const cycleSwap = (ex: ExerciseDef) => {
    const options = EXERCISE_SWAPS[ex.id];
    if (!options || options.length === 0) {
      setActiveExercise(ex);
      return;
    }
    const chain = [null, ...options.map((o) => o.name)];
    const cur = exerciseSwaps[ex.id] ?? null;
    const nextIdx = (chain.indexOf(cur) + 1) % chain.length;
    const nextName = chain[nextIdx];
    setState((prev) => {
      const nextSwaps = { ...(prev.exerciseSwaps ?? {}) };
      if (nextName) nextSwaps[ex.id] = nextName;
      else delete nextSwaps[ex.id];
      return { ...prev, exerciseSwaps: nextSwaps };
    });
    setToast(nextName ? `Swapped → ${nextName}` : `Back to ${ex.name}`);
  };

  const setSpecificSwap = (exId: string, swapName: string | null) => {
    setState((prev) => {
      const nextSwaps = { ...(prev.exerciseSwaps ?? {}) };
      if (swapName) nextSwaps[exId] = swapName;
      else delete nextSwaps[exId];
      return { ...prev, exerciseSwaps: nextSwaps };
    });
    if (swapName) setToast(`Swapped → ${swapName}`);
  };

  const togglePostureMove = (id: string) => {
    updateDay(selectedDate, (log) => {
      const s = new Set(log.checkedPostureIds);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      const arr = Array.from(s);
      return { ...log, checkedPostureIds: arr, postureDone: arr.length === POSTURE_MOVES.length };
    });
  };

  // Analytics loggers
  const saveWeightEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Math.round((Number(weightInput) || 0) * 10) / 10;
    if (kg < 40 || kg > 200) return;
    setState((prev) => ({
      ...prev,
      weightHistory: [
        ...prev.weightHistory.filter((w) => w.date !== selectedDate),
        { date: selectedDate, kg },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setWeightInput('');
    setToast(`Saved ${kg} kg`);
  };

  const saveWaistEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const cm = Math.round((Number(waistInput) || 0) * 10) / 10;
    if (cm < 50 || cm > 180) return;
    setState((prev) => ({
      ...prev,
      waistHistory: [
        ...prev.waistHistory.filter((w) => w.date !== selectedDate),
        { date: selectedDate, cm },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setWaistInput('');
    setToast(`Saved ${cm} cm waist`);
  };

  const updateGoals = (next: Partial<UserGoals>) => {
    setState((prev) => ({ ...prev, goals: { ...prev.goals, ...next } }));
  };

  const stepsPct = Math.round((activity.steps / Math.max(state.goals.stepsGoal, 1)) * 100);
  const burnPct = Math.round((activity.totalBurnKcal / Math.max(state.goals.burnGoalKcal, 1)) * 100);
  const activeMinPct = Math.round((activity.activeMin / Math.max(state.goals.activeMinGoal, 1)) * 100);

  const workoutCompletion = useMemo(() => {
    const totalSets = currentPlan.exercises.reduce((s, e) => s + getTargetSets(e), 0);
    const denom = totalSets + (currentPlan.cardio ? 1 : 0);
    if (denom === 0) return { done: 0, total: 0, pct: 0 };
    const doneSets = currentPlan.exercises.reduce(
      (s, e) => s + (currentLog.workoutSets[e.id]?.filter((x) => x.done).length ?? 0),
      0
    );
    const done = doneSets + (currentPlan.cardio && currentLog.cardio?.done ? 1 : 0);
    return { done, total: denom, pct: Math.round((done / denom) * 100) };
  }, [currentPlan, currentLog.workoutSets, currentLog.cardio, isDeloadWeek]);

  const journeyDays = useMemo(() => getJourneyDays(state, todayStr, 14), [state, todayStr]);
  const prs = useMemo(() => computeExercisePRs(state), [state]);
  const stepStreak = useMemo(() => getStepStreak(state, todayStr), [state, todayStr]);
  const totalToLose = Math.max(0.5, state.goals.startWeight - state.goals.targetWeight);
  const weightLost = Math.round((state.goals.startWeight - latestWeight) * 10) / 10;
  const journeyPct = Math.min(100, Math.max(0, Math.round((weightLost / totalToLose) * 100)));

  const analyticsStats = useMemo(() => {
    const computed = journeyDays.map((d) => ({
      ...d,
      act: computeDayActivity(d.log, latestWeight),
    }));
    const n = Math.max(computed.length, 1);
    const totalBurn = computed.reduce((s, d) => s + d.act.totalBurnKcal, 0);
    const totalKm = Math.round(computed.reduce((s, d) => s + d.act.distanceKm, 0) * 10) / 10;
    const totalMin = computed.reduce((s, d) => s + d.act.activeMin, 0);
    const totalSteps = computed.reduce((s, d) => s + d.act.steps, 0);
    const avgBurn = Math.round(totalBurn / n);
    const avgSteps = Math.round(totalSteps / n);
    const workoutsHit = computed.filter((d) => d.act.completedSets > 0 || Boolean(d.log.cardio?.done)).length;
    const stepDaysHit = computed.filter((d) => d.act.steps >= state.goals.stepsGoal).length;
    const burnDaysHit = computed.filter((d) => d.act.totalBurnKcal >= state.goals.burnGoalKcal).length;
    const activeDaysHit = computed.filter((d) => d.act.activeMin >= state.goals.activeMinGoal).length;
    return {
      computed,
      count: computed.length,
      totalBurn,
      totalKm,
      totalMin,
      avgBurn,
      avgSteps,
      workoutsHit,
      stepDaysHit,
      burnDaysHit,
      activeDaysHit,
    };
  }, [journeyDays, latestWeight, state.goals]);

  const allExercisesMap = useMemo(() => {
    const m: Record<string, ExerciseDef> = {};
    for (const day of Object.values(DAY_PLAN)) {
      for (const ex of day.exercises) m[ex.id] = ex;
    }
    return m;
  }, []);

  const leadImage =
    currentPlan.exercises[0]?.image || currentPlan.cardio?.image || '/images/posture-flow.jpg';

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `corecut-fitness-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Backup exported');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed?.goals && parsed?.days) {
          setState(parsed);
          setToast('Backup restored');
        } else {
          setToast('Invalid file');
        }
      } catch {
        setToast('Could not read file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyWatchUrl = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?steps=8500`);
      setToast('Shortcut URL copied');
    } catch {
      setToast('Copy failed');
    }
  };

  if (authState.configured && !authState.authenticated) {
    return (
      <LoginScreen
        onSuccess={(email) =>
          setAuthState({ configured: true, authenticated: true, email })
        }
      />
    );
  }

  const maxWeeklySets = Math.max(...plannedVolume.map((v) => v.sets), 1);

  return (
    <div className="app-frame">
      {toast && (
        <div className={`toast ${timer ? 'raised' : ''}`} role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Floating Top Bar over Anatomy Stage */}
      <header className="stage-topbar">
        <span className="wordmark">corecut</span>
        <div className="stage-top-right">
          {stepStreak > 0 && (
            <span className="chip chip-g tabular">
              <Flame size={11} /> {stepStreak}d
            </span>
          )}
          <button
            type="button"
            className="icon-circle"
            aria-label="Open targets and settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      {/* Split-Screen Interactive Muscle Anatomy Stage (freegym-inspired!) */}
      <AnatomyStage
        view={bodyView}
        onViewChange={setBodyView}
        highlights={stageHighlights}
        selectedMuscle={selectedMuscle}
        onSelectMuscle={handleSelectMuscle}
        caption={stageCaption}
      />

      {/* Rounded Bottom Content Sheet */}
      <div className="sheet">
        {/* Scrollable Muscle Pill Strip (interactive on Train, quick preview everywhere) */}
        {tab === 'train' && (
          <div className="muscle-strip" role="tablist" aria-label="Filter by muscle">
            <button
              type="button"
              className={`m-pill ${selectedMuscle === null ? 'active' : ''}`}
              onClick={() => setSelectedMuscle(null)}
            >
              All
            </button>
            {MUSCLES.map((m) => {
              const isDayTarget = (dayMuscleHighlights[m.id] ?? 0) > 0;
              const isActive = selectedMuscle === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`m-pill ${isActive ? 'active' : isDayTarget ? 'hot' : ''}`}
                  onClick={() => handleSelectMuscle(m.id)}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Date Switcher */}
        <div className="date-bar">
          <button
            type="button"
            className="date-nav-btn"
            aria-label="Previous day"
            disabled={selectedDate <= state.goals.startDate}
            onClick={() => shiftDate(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            className="date-center-btn tabular"
            onClick={() => {
              setSelectedDate(todayStr);
              setSelectedDayKey(getDayKeyForDate());
            }}
          >
            {isToday ? 'Today' : formatWeekdayShort(selectedDate)} · {formatShortDate(selectedDate)}
          </button>
          <button
            type="button"
            className="date-nav-btn"
            aria-label="Next day"
            onClick={() => shiftDate(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>

        {/* TAB 1: TODAY */}
        {tab === 'today' && (
          <main key="today" className="stack enter">
            <div>
              <div className="micro-label tabular" style={{ marginBottom: 4 }}>
                Day {dayNumber} · {latestWeight} → {state.goals.targetWeight} kg
              </div>
              <h1 className="display-lg">Today</h1>
            </div>

            {/* Triple Rings Hero */}
            <section className="card" aria-label="Daily fitness activity rings">
              <div className="rings-hero">
                <TripleRings
                  stepsPct={stepsPct}
                  proteinPct={activeMinPct}
                  workoutPct={burnPct}
                />
                <div className="ring-legend">
                  <div className="legend-item">
                    <span className="legend-label">
                      <span className="legend-dot" style={{ background: '#2f9a57' }} />
                      Steps
                    </span>
                    <span className="legend-val tabular" style={{ color: '#6fe097' }}>
                      {activity.steps.toLocaleString('en-IN')}
                      <span style={{ fontFamily: 'Archivo', fontSize: '0.7rem', color: 'var(--dim)', fontWeight: 600 }}>
                        {' '}
                        / {(state.goals.stepsGoal / 1000).toFixed(0)}k
                      </span>
                    </span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-label">
                      <span className="legend-dot" style={{ background: '#4f8df7' }} />
                      Active Time
                    </span>
                    <span className="legend-val tabular" style={{ color: '#8bb7ff' }}>
                      {activity.activeMin}
                      <span style={{ fontFamily: 'Archivo', fontSize: '0.7rem', color: 'var(--dim)', fontWeight: 600 }}>
                        {' '}
                        / {state.goals.activeMinGoal} min
                      </span>
                    </span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-label">
                      <span className="legend-dot" style={{ background: '#ff5a2e' }} />
                      Burned
                    </span>
                    <span className="legend-val tabular" style={{ color: '#ff8a66' }}>
                      {activity.totalBurnKcal.toLocaleString('en-IN')}
                      <span style={{ fontFamily: 'Archivo', fontSize: '0.7rem', color: 'var(--dim)', fontWeight: 600 }}>
                        {' '}
                        / {state.goals.burnGoalKcal}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="burn-breakdown tabular">
                <div>
                  <div className="burn-chip-val" style={{ color: '#6fe097' }}>
                    {activity.walkKcal}
                  </div>
                  <div className="burn-chip-lbl">Walk kcal</div>
                </div>
                <div>
                  <div className="burn-chip-val" style={{ color: '#ff8a66' }}>
                    {activity.gymKcal + activity.inclineBonusKcal}
                  </div>
                  <div className="burn-chip-lbl">Gym kcal</div>
                </div>
                <div>
                  <div className="burn-chip-val" style={{ color: '#8bb7ff' }}>
                    {activity.distanceKm.toFixed(2)} km
                  </div>
                  <div className="burn-chip-lbl">Distance</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.9rem' }}>
                <button
                  type="button"
                  className="btn btn-hot btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => setActivityModalOpen(true)}
                >
                  <Watch size={14} /> Log Watch Activity
                </button>
                <button type="button" className="btn btn-soft btn-sm tabular" onClick={() => quickAddSteps(500)}>
                  +500
                </button>
                <button type="button" className="btn btn-soft btn-sm tabular" onClick={() => quickAddSteps(1000)}>
                  +1k
                </button>
              </div>
            </section>

            {/* 4-Tile Core Fitness Snapshot */}
            <section className="grid-2">
              <div className="metric-tile">
                <div className="metric-top">
                  <span>Burned</span>
                  <Flame size={14} color="#ff5a2e" />
                </div>
                <div className="metric-num tabular" style={{ color: '#ff8a66' }}>
                  {activity.totalBurnKcal.toLocaleString('en-IN')}
                  <span className="metric-unit">kcal</span>
                </div>
                <div className="track">
                  <div className="track-fill" style={{ width: `${Math.min(100, burnPct)}%` }} />
                </div>
                <div className="metric-foot tabular">
                  {activity.isManualBurn ? 'From Watch' : `Goal ${state.goals.burnGoalKcal} kcal`}
                </div>
              </div>

              <div className="metric-tile">
                <div className="metric-top">
                  <span>Distance</span>
                  <Route size={14} color="#2f9a57" />
                </div>
                <div className="metric-num tabular" style={{ color: '#6fe097' }}>
                  {activity.distanceKm.toFixed(2)}
                  <span className="metric-unit">km</span>
                </div>
                <div className="track">
                  <div
                    className="track-fill g"
                    style={{ width: `${Math.min(100, (activity.distanceKm / Math.max(state.goals.distanceGoalKm, 1)) * 100)}%` }}
                  />
                </div>
                <div className="metric-foot tabular">
                  {activity.isManualDistance ? 'Watch GPS' : `Auto @ 6'0" stride`}
                </div>
              </div>

              <div className="metric-tile">
                <div className="metric-top">
                  <span>Active</span>
                  <Timer size={14} color="#4f8df7" />
                </div>
                <div className="metric-num tabular" style={{ color: '#8bb7ff' }}>
                  {activity.activeMin}
                  <span className="metric-unit">min</span>
                </div>
                <div className="track">
                  <div className="track-fill b" style={{ width: `${Math.min(100, activeMinPct)}%` }} />
                </div>
                <div className="metric-foot tabular">
                  {activity.isManualActiveMin ? 'From Watch' : `Walk + ${activity.completedSets} sets`}
                </div>
              </div>

              <div className="metric-tile">
                <div className="metric-top">
                  <span>Steps</span>
                  <Footprints size={14} color="#f0b51e" />
                </div>
                <div className="metric-num tabular" style={{ color: '#ffdb70' }}>
                  {activity.steps.toLocaleString('en-IN')}
                </div>
                <div className="track">
                  <div className="track-fill y" style={{ width: `${Math.min(100, stepsPct)}%` }} />
                </div>
                <div className="metric-foot tabular">
                  {activity.steps >= state.goals.stepsGoal
                    ? 'Goal hit!'
                    : `${(state.goals.stepsGoal - activity.steps).toLocaleString('en-IN')} left`}
                </div>
              </div>
            </section>

            {/* Today's Workout Launch Card */}
            <section className="card">
              <div className="workout-feature">
                <img src={leadImage} alt={currentPlan.title} />
                <div style={{ minInlineSize: 0 }}>
                  <div className="micro-label" style={{ color: 'var(--hot)', marginBottom: 4 }}>
                    {currentPlan.dayName} · {currentPlan.duration}
                  </div>
                  <h2 className="card-title">{currentPlan.title}</h2>
                  <p className="card-sub">{currentPlan.subtitle}</p>
                </div>
              </div>
              {currentPlan.type !== 'rest' && (
                <div className="track" style={{ marginBottom: '0.8rem' }}>
                  <div className="track-fill" style={{ width: `${workoutCompletion.pct}%` }} />
                </div>
              )}
              <button
                type="button"
                className="btn btn-hot btn-full"
                onClick={() => {
                  setTab('train');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
              >
                {currentPlan.type === 'rest'
                  ? 'View Rest Day'
                  : workoutCompletion.done > 0
                    ? `Resume Workout (${workoutCompletion.done}/${workoutCompletion.total})`
                    : 'Start Workout'}
                <ArrowUpRight size={15} />
              </button>
            </section>

            {/* Hydration & Sleep */}
            <section className="card">
              <div className="card-head" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Droplets size={18} color="#4f8df7" />
                  <div>
                    <h2 className="card-title">Hydration</h2>
                    <p className="card-sub tabular">
                      {(currentLog.waterMl / 1000).toFixed(2)} / {(state.goals.waterMlGoal / 1000).toFixed(1)} L
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button type="button" className="btn btn-soft btn-sm tabular" onClick={() => adjustWater(250)}>
                    +250
                  </button>
                  <button type="button" className="btn btn-soft btn-sm tabular" onClick={() => adjustWater(500)}>
                    +500
                  </button>
                </div>
              </div>
              <div className="water-segments" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => {
                  const segSize = state.goals.waterMlGoal / 7;
                  const fill = Math.max(0, Math.min(100, ((currentLog.waterMl - i * segSize) / segSize) * 100));
                  return (
                    <div key={i} className="water-seg">
                      <div className="water-seg-fill" style={{ width: `${fill}%` }} />
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: '0.95rem',
                  paddingTop: '0.85rem',
                  borderTop: '1px solid var(--line)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Moon size={16} color="#f0b51e" />
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase' }}>Sleep</span>
                </div>
                <div style={{ display: 'flex', gap: '0.3rem' }}>
                  {[6, 7, 7.5, 8].map((h) => (
                    <button
                      key={h}
                      type="button"
                      className={`btn btn-sm tabular ${currentLog.sleepHours === h ? 'btn-ink' : 'btn-soft'}`}
                      style={{ paddingInline: '0.58rem' }}
                      onClick={() => updateDay(selectedDate, (log) => ({ ...log, sleepHours: h }))}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Daily 8-Min Posture Reset */}
            <details className="clean-acc">
              <summary>
                <span>
                  8-Min Posture Reset ·{' '}
                  <span className="tabular" style={{ color: currentLog.postureDone ? '#6fe097' : 'var(--dim)' }}>
                    {currentLog.checkedPostureIds.length}/{POSTURE_MOVES.length}
                  </span>
                </span>
                <ChevronDown size={16} color="#a3afb7" />
              </summary>
              <div style={{ padding: '0 1rem 0.65rem', borderTop: '1px solid var(--line)' }}>
                {POSTURE_MOVES.map((m) => (
                  <label key={m.id} className="check-label">
                    <input
                      type="checkbox"
                      checked={currentLog.checkedPostureIds.includes(m.id)}
                      onChange={() => togglePostureMove(m.id)}
                    />
                    <div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>{m.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--dim)' }}>{m.prescription}</div>
                    </div>
                  </label>
                ))}
              </div>
            </details>
          </main>
        )}

        {/* TAB 2: TRAIN */}
        {tab === 'train' && (
          <main key="train" className="stack enter">
            <div>
              <div className="micro-label" style={{ marginBottom: 4 }}>
                {currentPlan.duration} · Exact gym plan
              </div>
              <h1 className="display-lg">{currentPlan.title}</h1>
            </div>

            {/* 12-Week Periodized Strip (freegym deload weeks 4, 8, 12 in blue!) */}
            <section className="card card-tight">
              <div className="week-grid" role="tablist" aria-label="12-week plan">
                {Array.from({ length: 12 }, (_, i) => {
                  const wk = i + 1;
                  const deload = DELOAD_WEEKS.has(wk);
                  return (
                    <button
                      key={wk}
                      type="button"
                      role="tab"
                      aria-selected={selectedWeek === wk}
                      className={`wk-btn tabular ${deload ? 'deload' : ''} ${selectedWeek === wk ? 'active' : ''}`}
                      onClick={() => setState((prev) => ({ ...prev, selectedWeek: wk }))}
                    >
                      {wk}
                    </button>
                  );
                })}
              </div>
              <p style={{ fontSize: '12px', color: isDeloadWeek ? '#8bb7ff' : 'var(--dim)', marginTop: '0.6rem', fontWeight: 600 }}>
                {getWeekCue(selectedWeek)}
              </p>
            </section>

            {/* Day Strip */}
            <div className="day-strip" role="tablist" aria-label="Training days">
              {DAY_ORDER.map((dk) => {
                const p = DAY_PLAN[dk];
                const active = selectedDayKey === dk;
                const doneSets = p.exercises.reduce(
                  (a, ex) => a + (currentLog.workoutSets[ex.id]?.filter((s) => s.done).length ?? 0),
                  0
                );
                const totalSets = p.exercises.reduce((a, ex) => a + getTargetSets(ex), 0);
                const done =
                  (totalSets > 0 && doneSets >= totalSets) ||
                  Boolean(p.cardio && currentLog.cardio?.done);
                return (
                  <button
                    key={dk}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`day-btn ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                    onClick={() => {
                      setSelectedDayKey(dk);
                      setSelectedMuscle(null);
                    }}
                  >
                    <span>{p.shortLabel}</span>
                    <span className="day-dot" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            {/* Fixed 20-Min Treadmill Card (Minutes | Distance | Done) */}
            {currentPlan.cardio && (() => {
              const cMin = currentLog.cardio?.minutes ?? currentPlan.cardio.defaultMinutes;
              const cDist = currentLog.cardio?.distanceKm ?? currentPlan.cardio.defaultDistanceKm;
              const cSpeed = cMin > 0 ? Math.round(((cDist / cMin) * 60) * 10) / 10 : 0;
              const cKcal = Math.round(cDist * latestWeight * 0.75);
              return (
                <section className={`ex-card ${currentLog.cardio?.done ? 'complete' : ''}`}>
                  <div className="ex-top">
                    <button
                      type="button"
                      className="ex-thumb"
                      aria-label={currentPlan.cardio.title}
                      onClick={() =>
                        setActiveExercise({
                          id: currentPlan.cardio!.id,
                          name: currentPlan.cardio!.title,
                          sets: 1,
                          repRange: `${cMin} min · ${cDist} km`,
                          targetMinReps: cMin,
                          targetMaxReps: cMin,
                          restSec: 0,
                          muscles: 'Cardio & Warm-Up',
                          equipment: 'Window-Wall Treadmills',
                          image: currentPlan.cardio!.image,
                          cue: currentPlan.cardio!.notes,
                          formSteps: [
                            `Target: ${cMin} min · ${cDist} km (~${cSpeed} km/h avg speed)`,
                            `Est. active burn: ~${cKcal} kcal`,
                            'Keep hands off handrails for posture & extra burn.',
                          ],
                        })
                      }
                    >
                      <img src={currentPlan.cardio.image} alt={currentPlan.cardio.title} />
                    </button>
                    <div className="ex-meta">
                      <div className="ex-tags">
                        <span className="chip chip-g tabular">{currentPlan.cardio.timeWindow}</span>
                        <span className="chip tabular">{cSpeed} km/h</span>
                        <span className="chip chip-hot tabular">~{cKcal} kcal</span>
                      </div>
                      <div className="ex-name">{currentPlan.cardio.title}</div>
                      <div className="ex-cue">{currentPlan.cardio.notes}</div>
                    </div>
                  </div>
                  <div className="sets-wrap">
                    <div className="set-grid" style={{ gridTemplateColumns: '1fr 1fr 48px' }}>
                      <span className="set-head">Minutes</span>
                      <span className="set-head">Distance (km)</span>
                      <span className="set-head">Done</span>
                    </div>
                    <div className="set-grid" style={{ gridTemplateColumns: '1fr 1fr 48px' }}>
                      <input
                        className="cell-input centered tabular"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={cMin}
                        onChange={(e) =>
                          updateDay(selectedDate, (log) => ({
                            ...log,
                            cardio: {
                              minutes: Math.max(0, Number(e.target.value) || 0),
                              distanceKm: log.cardio?.distanceKm ?? currentPlan.cardio!.defaultDistanceKm,
                              done: log.cardio?.done ?? false,
                            },
                          }))
                        }
                      />
                      <input
                        className="cell-input centered tabular"
                        type="number"
                        inputMode="decimal"
                        step="0.05"
                        min={0}
                        value={cDist}
                        onChange={(e) =>
                          updateDay(selectedDate, (log) => ({
                            ...log,
                            cardio: {
                              minutes: log.cardio?.minutes ?? currentPlan.cardio!.defaultMinutes,
                              distanceKm: Math.max(0, Number(e.target.value) || 0),
                              done: log.cardio?.done ?? false,
                            },
                          }))
                        }
                      />
                      <button
                        type="button"
                        className={`tick-btn ${currentLog.cardio?.done ? 'checked' : ''}`}
                        aria-label="Mark walk complete"
                        onClick={() =>
                          updateDay(selectedDate, (log) => ({
                            ...log,
                            cardio: {
                              minutes: log.cardio?.minutes ?? currentPlan.cardio!.defaultMinutes,
                              distanceKm: log.cardio?.distanceKm ?? currentPlan.cardio!.defaultDistanceKm,
                              done: !(log.cardio?.done ?? false),
                            },
                          }))
                        }
                      >
                        <Check size={18} strokeWidth={2.8} />
                      </button>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Exercise Cards with 5-Bar Indicator, Swap, Overload Nudge & Barbell SVG */}
            {currentPlan.exercises.map((ex) => {
              const sets = getSets(ex);
              const meta = EXERCISE_META[ex.id];
              const prevSets = getPreviousSetsForExercise(state, ex.id, selectedDate);
              const allDone = sets.every((s) => s.done);
              const activeName = exerciseSwaps[ex.id] || ex.name;
              const isSwapped = Boolean(exerciseSwaps[ex.id]);
              const isFocused =
                selectedMuscle !== null &&
                meta &&
                (meta.primary.includes(selectedMuscle) || meta.secondary.includes(selectedMuscle));
              const overloadNudge = prevSets ? formatOverloadNudge(prevSets, ex) : '';
              const showBarbell = meta?.loadType === 'barbell' && !isSwapped;
              const activeBarWeight =
                sets.find((s) => !s.done)?.weight ?? sets[0]?.weight ?? ex.defaultWeight ?? 0;

              const prevBest = prevSets
                ? Math.max(...prevSets.filter((s) => s.done).map((s) => s.weight * (1 + s.reps / 30)))
                : 0;
              const todayBest = Math.max(
                0,
                ...sets.filter((s) => s.done).map((s) => s.weight * (1 + s.reps / 30))
              );
              const isPR = prevBest > 0 && todayBest > prevBest;

              return (
                <section
                  key={ex.id}
                  id={`ex-${ex.id}`}
                  className={`ex-card ${allDone ? 'complete' : ''} ${isFocused ? 'focused' : ''}`}
                >
                  <div className="ex-top">
                    <button
                      type="button"
                      className="ex-thumb"
                      aria-label={`View form guide for ${activeName}`}
                      onClick={() => setActiveExercise(ex)}
                    >
                      <img src={ex.image} alt={activeName} loading="lazy" />
                    </button>
                    <div className="ex-meta">
                      <div className="ex-head-row">
                        <div className="ex-name">{activeName}</div>
                        <button
                          type="button"
                          className="swap-icon-btn"
                          aria-label={EXERCISE_SWAPS[ex.id] ? `Swap ${activeName}` : `Info for ${activeName}`}
                          onClick={() => cycleSwap(ex)}
                        >
                          <ArrowLeftRight size={14} />
                        </button>
                      </div>
                      <div className="ex-subline tabular">
                        <EffortBars level={getExerciseEffort(ex)} />
                        <span>
                          {sets.length} × {ex.repRange}
                        </span>
                        {ex.restSec > 0 && <span>· {ex.restSec}s</span>}
                      </div>
                      <div className="ex-tags">
                        {ex.pairLabel && <span className="chip chip-b">{ex.pairLabel}</span>}
                        {isSwapped && <span className="chip chip-y">Swapped</span>}
                        {isPR && (
                          <span className="chip chip-g">
                            <Trophy size={10} /> PR
                          </span>
                        )}
                      </div>
                      {overloadNudge && <div className="ex-nudge tabular">{overloadNudge}</div>}
                    </div>
                  </div>

                  {/* Live Olympic Barbell Plate Visualizer on bar moves */}
                  {showBarbell && (
                    <BarbellLoader weightKg={activeBarWeight} barWeightKg={meta?.barWeight ?? 10} />
                  )}

                  <div className="sets-wrap">
                    {sets.map((s, idx) => (
                      <div key={idx} className={`set-grid ${s.done ? 'done' : ''}`}>
                        <div className="set-idx tabular">{idx + 1}</div>
                        <div className="input-wrap">
                          <input
                            className="cell-input tabular"
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            min={0}
                            aria-label={`Set ${idx + 1} weight in kg`}
                            value={s.weight}
                            onChange={(e) => updateSetField(ex, idx, 'weight', Number(e.target.value))}
                          />
                          <span className="input-unit">kg</span>
                        </div>
                        <div className="input-wrap">
                          <input
                            className="cell-input tabular"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            aria-label={`Set ${idx + 1} ${ex.unit === 'sec' ? 'seconds' : 'reps'}`}
                            value={s.reps}
                            onChange={(e) => updateSetField(ex, idx, 'reps', Number(e.target.value))}
                          />
                          <span className="input-unit">{ex.unit === 'sec' ? 'sec' : 'reps'}</span>
                        </div>
                        <button
                          type="button"
                          className={`tick-btn ${s.done ? 'checked' : ''}`}
                          aria-label={`Mark set ${idx + 1} done`}
                          onClick={() => toggleSetDone(ex, idx)}
                        >
                          <Check size={18} strokeWidth={2.8} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}

            {currentPlan.type === 'rest' && (
              <section className="card">
                <h2 className="card-title" style={{ marginBottom: '0.4rem' }}>
                  Morning Walk Only
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--dim)', lineHeight: 1.5 }}>
                  No gym, no dead hangs, no dips, no exercises. Enjoy your morning walk (7,000+ steps), drink 3.5 L water, and sleep 7–8+ hours.
                </p>
              </section>
            )}
          </main>
        )}

        {/* TAB 3: ANALYTICS */}
        {tab === 'analytics' && (
          <main key="analytics" className="stack enter">
            <div>
              <div className="micro-label tabular" style={{ marginBottom: 4 }}>
                Started {formatShortDate(state.goals.startDate)}
              </div>
              <h1 className="display-lg">Progress</h1>
            </div>

            {/* Cream Contrast Transformation Card */}
            <section className="card card-cream">
              <div className="card-head" style={{ marginBottom: '0.55rem' }}>
                <div>
                  <div className="micro-label">Weight Goal</div>
                  <div className="display-md tabular" style={{ marginTop: 2 }}>
                    {latestWeight} → {state.goals.targetWeight} kg
                  </div>
                </div>
                <span
                  className="tabular"
                  style={{
                    fontFamily: 'Anybody',
                    fontWeight: 900,
                    fontSize: '1.2rem',
                    color: 'var(--hot)',
                  }}
                >
                  {journeyPct}%
                </span>
              </div>
              <div className="track" style={{ background: 'rgba(18,24,29,0.14)', blockSize: 7 }}>
                <div className="track-fill" style={{ width: `${journeyPct}%` }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.6rem', fontSize: 12, fontWeight: 700 }}>
                <span>
                  Change:{' '}
                  <strong className="tabular">
                    {weightLost > 0 ? `-${weightLost}` : weightLost < 0 ? `+${Math.abs(weightLost)}` : '0.0'} kg
                  </strong>
                </span>
                <span className="tabular">{Math.max(0, Math.round((latestWeight - state.goals.targetWeight) * 10) / 10)} kg left</span>
              </div>
            </section>

            {/* Cumulative Totals */}
            <section className="grid-3">
              <div className="metric-tile" style={{ padding: '0.8rem' }}>
                <div className="micro-label">Burn</div>
                <div className="metric-num tabular" style={{ fontSize: '1.1rem', color: '#ff8a66' }}>
                  {analyticsStats.totalBurn.toLocaleString('en-IN')}
                </div>
                <div className="metric-foot">kcal</div>
              </div>
              <div className="metric-tile" style={{ padding: '0.8rem' }}>
                <div className="micro-label">Distance</div>
                <div className="metric-num tabular" style={{ fontSize: '1.1rem', color: '#6fe097' }}>
                  {analyticsStats.totalKm}
                </div>
                <div className="metric-foot">km</div>
              </div>
              <div className="metric-tile" style={{ padding: '0.8rem' }}>
                <div className="micro-label">Active</div>
                <div className="metric-num tabular" style={{ fontSize: '1.1rem', color: '#8bb7ff' }}>
                  {analyticsStats.totalMin}
                </div>
                <div className="metric-foot">min</div>
              </div>
            </section>

            {/* Sets Per Muscle This Week (Schoenfeld 2017 fractional bar chart — freegym signature!) */}
            <section className="card">
              <div className="card-head" style={{ marginBottom: '0.6rem' }}>
                <div>
                  <h2 className="card-title">Sets Per Muscle</h2>
                  <p className="card-sub">Planned weekly sets (assists count as ½ set)</p>
                </div>
              </div>
              <div className="stack-sm">
                {plannedVolume.map((row) => (
                  <div key={row.id} className="vol-row">
                    <span className="vol-label">{row.label}</span>
                    <div className="vol-track">
                      <div
                        className="vol-fill"
                        style={{ width: `${Math.round((row.sets / maxWeeklySets) * 100)}%` }}
                      />
                    </div>
                    <span className="vol-num tabular">{row.sets}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.45rem' }}>
                Weight Trend
              </h2>
              <WeightChart entries={state.weightHistory} targetWeight={state.goals.targetWeight} />
              <form onSubmit={saveWeightEntry} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem' }}>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={40}
                  max={200}
                  placeholder={`Weight (${formatShortDate(selectedDate)})`}
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-hot btn-sm">
                  Log
                </button>
              </form>
            </section>

            <section className="card">
              <div className="card-head" style={{ marginBottom: '0.35rem' }}>
                <h2 className="card-title">Daily Burn</h2>
                <span className="chip chip-hot tabular">Avg {analyticsStats.avgBurn} kcal</span>
              </div>
              <BarChart
                points={analyticsStats.computed.map((d) => ({
                  label: d.label,
                  value: d.act.totalBurnKcal,
                }))}
                goal={state.goals.burnGoalKcal}
                color="#ff5a2e"
                unit=" kcal"
              />
            </section>

            <section className="card">
              <div className="card-head" style={{ marginBottom: '0.35rem' }}>
                <h2 className="card-title">Daily Steps</h2>
                <span className="chip chip-b tabular">Avg {analyticsStats.avgSteps.toLocaleString('en-IN')}</span>
              </div>
              <BarChart
                points={analyticsStats.computed.map((d) => ({ label: d.label, value: d.act.steps }))}
                goal={state.goals.stepsGoal}
                color="#4f8df7"
              />
            </section>

            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
                Consistency ({analyticsStats.count}d)
              </h2>
              <div className="grid-2" style={{ fontSize: '0.84rem', color: 'var(--dim)' }}>
                <div>
                  Workouts:{' '}
                  <strong className="tabular" style={{ color: 'var(--ink)' }}>
                    {analyticsStats.workoutsHit}/{analyticsStats.count}
                  </strong>
                </div>
                <div>
                  10k Steps:{' '}
                  <strong className="tabular" style={{ color: 'var(--ink)' }}>
                    {analyticsStats.stepDaysHit}/{analyticsStats.count}
                  </strong>
                </div>
                <div>
                  Burn Goal:{' '}
                  <strong className="tabular" style={{ color: 'var(--ink)' }}>
                    {analyticsStats.burnDaysHit}/{analyticsStats.count}
                  </strong>
                </div>
                <div>
                  Active Min:{' '}
                  <strong className="tabular" style={{ color: 'var(--ink)' }}>
                    {analyticsStats.activeDaysHit}/{analyticsStats.count}
                  </strong>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-head" style={{ marginBottom: '0.45rem' }}>
                <div>
                  <h2 className="card-title">Waist (Belly Button)</h2>
                  <p className="card-sub">
                    {latestWaist ? `Latest: ${latestWaist} cm` : 'Measure every 2 weeks'}
                  </p>
                </div>
              </div>
              <form onSubmit={saveWaistEntry} style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={50}
                  max={180}
                  placeholder="Waist in cm (e.g. 96)"
                  value={waistInput}
                  onChange={(e) => setWaistInput(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-soft btn-sm">
                  Save
                </button>
              </form>
            </section>

            <section className="card">
              <div className="card-head" style={{ marginBottom: '0.25rem' }}>
                <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Trophy size={15} color="#f0b51e" /> Records
                </h2>
                <span className="chip tabular">{Object.keys(prs).length}</span>
              </div>
              {Object.keys(prs).length === 0 ? (
                <div className="empty-note">Complete sets in Train to track your PRs automatically.</div>
              ) : (
                Object.values(prs)
                  .sort((a, b) => b.est1RM - a.est1RM)
                  .slice(0, 8)
                  .map((pr) => {
                    const ex = allExercisesMap[pr.exerciseId];
                    if (!ex) return null;
                    return (
                      <div key={pr.exerciseId} className="list-row">
                        <div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>{ex.name}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                            {formatShortDate(pr.date)}
                          </div>
                        </div>
                        <div className="tabular" style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#6fe097' }}>
                            {pr.bestWeight > 0 ? `${pr.bestWeight} kg × ` : ''}
                            {pr.bestReps}
                            {ex.unit === 'sec' ? 's' : ''}
                          </div>
                          {pr.bestWeight > 0 && (
                            <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                              Est 1RM {pr.est1RM} kg
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
              )}
            </section>

            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
                2027 Roadmap
              </h2>
              <div className="stack-sm">
                {ROADMAP_PHASES.map((ph, idx) => {
                  const active =
                    (idx === 0 && latestWeight > 84.5) ||
                    (idx === 2 && latestWeight <= 84.5 && latestWeight > 79.5) ||
                    (idx === 3 && latestWeight <= 79.5);
                  return (
                    <div key={ph.id} className={`phase-row ${active ? 'active' : ''}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: '0.84rem' }}>{ph.title}</strong>
                        <span className="tabular" style={{ fontSize: '0.72rem', color: 'var(--dim)' }}>
                          {ph.weightRange}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#ff9473', fontWeight: 700, marginTop: 2 }}>
                        {ph.timeline}
                      </div>
                      <p style={{ fontSize: '0.74rem', color: 'var(--dim)', marginTop: 4 }}>
                        {ph.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </main>
        )}
      </div>

      {/* Floating Warm-Cream Rest Timer Pill */}
      {timer && (
        <RestTimer
          secondsLeft={timer.secondsLeft}
          totalSeconds={timer.totalSeconds}
          running={timer.running}
          label={timer.label}
          onToggle={() => setTimer((prev) => (prev ? { ...prev, running: !prev.running } : null))}
          onAdd30={() =>
            setTimer((prev) =>
              prev
                ? {
                    ...prev,
                    secondsLeft: prev.secondsLeft + 30,
                    totalSeconds: Math.max(prev.totalSeconds, prev.secondsLeft + 30),
                    running: true,
                  }
                : null
            )
          }
          onClose={() => setTimer(null)}
        />
      )}

      {/* Warm-Cream Pill Active Bottom Navigation */}
      <nav className="tab-bar" aria-label="Main navigation">
        <div className="tab-bar-inner">
          {(
            [
              { id: 'today', label: 'Today', Icon: Activity },
              { id: 'train', label: 'Train', Icon: Dumbbell },
              { id: 'analytics', label: 'Progress', Icon: BarChart3 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`tab-btn ${tab === id ? 'active' : ''}`}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                setSelectedMuscle(null);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
            >
              <Icon size={17} strokeWidth={tab === id ? 2.4 : 1.9} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Modals */}
      <ActivityModal
        open={activityModalOpen}
        steps={currentLog.steps}
        distanceKmOverride={currentLog.distanceKmOverride}
        activeMinOverride={currentLog.activeMinOverride}
        caloriesBurnedOverride={currentLog.caloriesBurnedOverride}
        stepsGoal={state.goals.stepsGoal}
        onSave={saveActivity}
        onClose={() => setActivityModalOpen(false)}
      />

      <ExerciseModal
        exercise={activeExercise}
        pr={activeExercise ? prs[activeExercise.id] : undefined}
        activeSwapName={activeExercise ? exerciseSwaps[activeExercise.id] : undefined}
        onSelectSwap={
          activeExercise ? (name) => setSpecificSwap(activeExercise.id, name) : undefined
        }
        onClose={() => setActiveExercise(null)}
      />

      <SettingsModal
        open={settingsOpen}
        goals={state.goals}
        onUpdateGoals={updateGoals}
        onExport={handleExport}
        onImportClick={() => fileInputRef.current?.click()}
        onCopyWatchUrl={copyWatchUrl}
        onRequestReset={() => resetDialogRef.current?.showModal()}
        authEmail={authState.email}
        onSignOut={authState.configured ? handleSignOut : undefined}
        onClose={() => setSettingsOpen(false)}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={handleImport}
      />

      <dialog
        ref={resetDialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="reset-title"
      >
        <div className="dialog-head">
          <h1 id="reset-title" className="display-sm">
            Reset to Day 1?
          </h1>
        </div>
        <div className="dialog-body">
          <p style={{ fontSize: '0.84rem', color: 'var(--dim)', lineHeight: 1.45 }}>
            Clears all logged workouts, steps, distance, active time, weights, and PRs back to a clean Jan 1 start.
          </p>
          <div className="grid-2">
            <button type="button" className="btn btn-soft" autoFocus onClick={() => resetDialogRef.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                localStorage.removeItem('corecut_fitness_v4');
                setState(getDefaultState());
                resetDialogRef.current?.close();
                setToast('Reset to Day 1');
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
