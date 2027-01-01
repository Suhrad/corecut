import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Dumbbell,
  Utensils,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Watch,
  Flame,
  Droplets,
  Check,
  Plus,
  Trophy,
  Sparkles,
  Moon,
  ChevronDown,
  ArrowUpRight,
  Sunrise,
  Sun,
  Zap,
  Camera,
} from 'lucide-react';
import {
  DAY_ORDER,
  DAY_PLAN,
  DIET_RULES,
  MEAL_TEMPLATES,
  POSTURE_MOVES,
  ROADMAP_PHASES,
  type DayKey,
  type ExerciseDef,
} from './data/program';
import {
  addDays,
  attachDialogLightDismissFallback,
  calcMacros,
  clearIncomingUrlParams,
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
  getRecentFoods,
  getStepStreak,
  loadState,
  parseIncomingStepsFromUrl,
  playRestDoneTone,
  saveState,
  type AppState,
  type DailyLog,
  type FoodLogEntry,
  type SetLog,
  type UserGoals,
} from './lib/storage';
import type { MealSlot } from './lib/foodEstimator';
import { TripleRings } from './components/TripleRings';
import { CalorieArc } from './components/CalorieArc';
import { WeightChart } from './components/WeightChart';
import { BarChart } from './components/BarChart';
import { ExerciseModal } from './components/ExerciseModal';
import { RestTimer } from './components/RestTimer';
import { StepsModal } from './components/StepsModal';
import { SlotAddModal } from './components/SlotAddModal';
import { EditFoodModal } from './components/EditFoodModal';
import { SettingsModal } from './components/SettingsModal';
import { LoginScreen } from './components/LoginScreen';

type Tab = 'today' | 'train' | 'diet' | 'analytics';

const SLOT_META: {
  slot: MealSlot;
  label: string;
  short: string;
  sqClass: string;
  Icon: typeof Sunrise;
  templateId: string;
}[] = [
  { slot: 'Breakfast', label: 'Breakfast', short: 'B', sqClass: 'sq-amber', Icon: Sunrise, templateId: 'breakfast' },
  { slot: 'Lunch', label: 'Lunch', short: 'L', sqClass: 'sq-sky', Icon: Sun, templateId: 'lunch' },
  { slot: 'Snack', label: 'Post-Gym / Snack', short: 'S', sqClass: 'sq-emerald', Icon: Zap, templateId: 'post-gym' },
  { slot: 'Dinner', label: 'Dinner', short: 'D', sqClass: 'sq-violet', Icon: Moon, templateId: 'dinner' },
];

const TAB_TITLES: Record<Tab, string> = {
  today: 'Today',
  train: 'Train',
  diet: 'Diet',
  analytics: 'Analytics',
};

function buildInitialSets(ex: ExerciseDef, prev: SetLog[] | null): SetLog[] {
  return Array.from({ length: ex.sets }, (_, i) => {
    const p = prev?.[i] ?? prev?.[prev.length - 1];
    return {
      weight: p ? p.weight : (ex.defaultWeight ?? 0),
      reps: p ? p.reps : ex.targetMinReps,
      done: false,
    };
  });
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [authState, setAuthState] = useState<{
    checked: boolean;
    configured: boolean;
    authenticated: boolean;
    email?: string;
  }>({ checked: false, configured: false, authenticated: true });
  const [tab, setTab] = useState<Tab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [selectedDayKey, setSelectedDayKey] = useState<DayKey>(() => getDayKeyForDate());
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [stepsModalOpen, setStepsModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeExercise, setActiveExercise] = useState<ExerciseDef | null>(null);
  const [slotSheet, setSlotSheet] = useState<{
    open: boolean;
    slot: MealSlot;
    tab: 'ai' | 'recent' | 'plan' | 'manual';
  }>({ open: false, slot: 'Breakfast', tab: 'ai' });
  const [editingFood, setEditingFood] = useState<FoodLogEntry | null>(null);

  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Analytics inputs
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');

  // Rest timer
  const [timer, setTimer] = useState<{
    secondsLeft: number;
    running: boolean;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Verify server-side HttpOnly session cookie (when AUTH_* env vars are set on Vercel)
  useEffect(() => {
    let active = true;
    fetch('/api/auth', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { configured: false, authenticated: true }))
      .then((d: { configured?: boolean; authenticated?: boolean; email?: string }) => {
        if (!active) return;
        setAuthState({
          checked: true,
          configured: Boolean(d.configured),
          authenticated: d.configured ? Boolean(d.authenticated) : true,
          email: d.email,
        });
      })
      .catch(() => {
        if (active) setAuthState({ checked: true, configured: false, authenticated: true });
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

  // Handle ?steps=XXXX URL quick-sync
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

  // Rest timer tick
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

  const handleSaveSteps = (steps: number) => {
    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    updateDay(selectedDate, (log) => ({ ...log, steps, stepsUpdatedAt: timeStr }));
    setToast(`Saved ${steps.toLocaleString('en-IN')} steps`);
  };

  const adjustWater = (deltaMl: number) => {
    updateDay(selectedDate, (log) => ({
      ...log,
      waterMl: Math.max(0, Math.min(8000, log.waterMl + deltaMl)),
    }));
  };

  // Food diary CRUD
  const addFoodEntries = (entries: FoodLogEntry[]) => {
    if (entries.length === 0) return;
    updateDay(selectedDate, (log) => ({ ...log, foods: [...log.foods, ...entries] }));
    setToast(
      entries.length === 1
        ? `Added ${entries[0].name}`
        : `Added ${entries.length} items to ${entries[0].slot}`
    );
  };

  const updateFoodEntry = (updated: FoodLogEntry) => {
    updateDay(selectedDate, (log) => ({
      ...log,
      foods: log.foods.map((f) => (f.id === updated.id ? updated : f)),
    }));
    setToast('Item updated');
  };

  const deleteFoodEntry = (id: string) => {
    updateDay(selectedDate, (log) => ({
      ...log,
      foods: log.foods.filter((f) => f.id !== id),
    }));
    setToast('Removed item');
  };

  const quickLogSuggested = (slot: MealSlot, templateId: string) => {
    const tpl = MEAL_TEMPLATES.find((m) => m.id === templateId);
    if (!tpl) return;
    const time = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    const entry: FoodLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: tpl.name,
      slot,
      time,
      calories: tpl.calories,
      protein: tpl.protein,
      carbs: Math.round((tpl.calories * 0.44) / 4),
      fat: Math.round((tpl.calories * 0.25) / 9),
      baseCalories: tpl.calories,
      baseProtein: tpl.protein,
      baseCarbs: Math.round((tpl.calories * 0.44) / 4),
      baseFat: Math.round((tpl.calories * 0.25) / 9),
      qtyMultiplier: 1,
      source: 'plan',
    };
    addFoodEntries([entry]);
  };

  const toggleDietRule = (id: string) => {
    updateDay(selectedDate, (log) => {
      const s = new Set(log.checkedRules);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return { ...log, checkedRules: Array.from(s) };
    });
  };

  // Workout
  const getSets = (ex: ExerciseDef): SetLog[] => {
    const existing = currentLog.workoutSets[ex.id];
    if (existing && existing.length === ex.sets) return existing;
    return buildInitialSets(ex, getPreviousSetsForExercise(state, ex.id, selectedDate));
  };

  const updateSetField = (ex: ExerciseDef, idx: number, field: 'weight' | 'reps', value: number) => {
    const safeVal = Math.max(0, value);
    updateDay(selectedDate, (log) => {
      const prev = getPreviousSetsForExercise(state, ex.id, selectedDate);
      const list =
        log.workoutSets[ex.id]?.length === ex.sets
          ? log.workoutSets[ex.id].map((s) => ({ ...s }))
          : buildInitialSets(ex, prev);
      list[idx] = { ...list[idx], [field]: safeVal };
      return { ...log, workoutSets: { ...log.workoutSets, [ex.id]: list } };
    });
  };

  const toggleSetDone = (ex: ExerciseDef, idx: number) => {
    const willBeDone = !getSets(ex)[idx].done;
    updateDay(selectedDate, (log) => {
      const prev = getPreviousSetsForExercise(state, ex.id, selectedDate);
      const list =
        log.workoutSets[ex.id]?.length === ex.sets
          ? log.workoutSets[ex.id].map((s) => ({ ...s }))
          : buildInitialSets(ex, prev);
      list[idx] = { ...list[idx], done: willBeDone };
      return { ...log, workoutSets: { ...log.workoutSets, [ex.id]: list } };
    });
    if (willBeDone) setTimer({ secondsLeft: ex.restSec, running: true, label: ex.name });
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

  // Computed metrics
  const macros = useMemo(() => calcMacros(currentLog.foods), [currentLog.foods]);
  const recentFoods = useMemo(() => getRecentFoods(state, 12), [state]);
  const stepsPct = Math.round((currentLog.steps / Math.max(state.goals.stepsGoal, 1)) * 100);
  const proteinPct = Math.round((macros.protein / Math.max(state.goals.proteinGoal, 1)) * 100);

  const workoutCompletion = useMemo(() => {
    const totalSets = currentPlan.exercises.reduce((s, e) => s + e.sets, 0);
    const denom = totalSets + (currentPlan.cardio ? 1 : 0);
    if (denom === 0) return { done: 0, total: 0, pct: 0 };
    const doneSets = currentPlan.exercises.reduce(
      (s, e) => s + (currentLog.workoutSets[e.id]?.filter((x) => x.done).length ?? 0),
      0
    );
    const done = doneSets + (currentPlan.cardio && currentLog.cardio?.done ? 1 : 0);
    return { done, total: denom, pct: Math.round((done / denom) * 100) };
  }, [currentPlan, currentLog.workoutSets, currentLog.cardio]);

  const journeyDays = useMemo(() => getJourneyDays(state, todayStr, 14), [state, todayStr]);
  const prs = useMemo(() => computeExercisePRs(state), [state]);
  const stepStreak = useMemo(() => getStepStreak(state, todayStr), [state, todayStr]);
  const latestWeight = getLatestWeight(state);
  const latestWaist = getLatestWaist(state);
  const totalToLose = Math.max(0.5, state.goals.startWeight - state.goals.targetWeight);
  const weightLost = Math.round((state.goals.startWeight - latestWeight) * 10) / 10;
  const journeyPct = Math.min(100, Math.max(0, Math.round((weightLost / totalToLose) * 100)));

  const analyticsStats = useMemo(() => {
    const days = journeyDays;
    const avgSteps = Math.round(days.reduce((s, d) => s + d.log.steps, 0) / Math.max(days.length, 1));
    const avgPro = Math.round(
      days.reduce((s, d) => s + calcMacros(d.log.foods).protein, 0) / Math.max(days.length, 1)
    );
    const avgCal = Math.round(
      days.reduce((s, d) => s + calcMacros(d.log.foods).calories, 0) / Math.max(days.length, 1)
    );
    const workoutsHit = days.filter(
      (d) =>
        Object.values(d.log.workoutSets).some((sets) => sets.some((x) => x.done)) ||
        Boolean(d.log.cardio?.done)
    ).length;
    const stepDaysHit = days.filter((d) => d.log.steps >= state.goals.stepsGoal).length;
    const proDaysHit = days.filter(
      (d) => calcMacros(d.log.foods).protein >= state.goals.proteinGoal * 0.85
    ).length;
    const waterDaysHit = days.filter((d) => d.log.waterMl >= state.goals.waterMlGoal * 0.8).length;
    return { avgSteps, avgPro, avgCal, workoutsHit, stepDaysHit, proDaysHit, waterDaysHit, count: days.length };
  }, [journeyDays, state.goals]);

  const allExercisesMap = useMemo(() => {
    const m: Record<string, ExerciseDef> = {};
    for (const day of Object.values(DAY_PLAN)) {
      for (const ex of day.exercises) m[ex.id] = ex;
    }
    return m;
  }, []);

  const leadImage =
    currentPlan.exercises[0]?.image || currentPlan.cardio?.image || '/images/posture-flow.jpg';

  const defaultSlotForNow = (): MealSlot => {
    const h = new Date().getHours();
    if (h < 11) return 'Breakfast';
    if (h < 16) return 'Lunch';
    if (h < 19) return 'Snack';
    return 'Dinner';
  };

  // Backup / Reset
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `corecut-backup-${todayStr}.json`;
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
          setAuthState({ checked: true, configured: true, authenticated: true, email })
        }
      />
    );
  }

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="top-bar">
        <div>
          <div className="page-eyebrow tabular">
            Day {dayNumber} · {latestWeight} → {state.goals.targetWeight} kg
          </div>
          <h1 className="page-heading">{TAB_TITLES[tab]}</h1>
        </div>
        <div className="top-actions">
          {stepStreak > 0 && (
            <span className="chip chip-emerald tabular">
              <Flame size={12} /> {stepStreak}d
            </span>
          )}
          <button
            type="button"
            className="icon-circle"
            aria-label="Open targets and settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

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
          className="date-center-btn"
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

      {/* TAB 1: TODAY (Apple Fitness+ style rich visual summary!) */}
      {tab === 'today' && (
        <main className="stack">
          {/* Triple Rings Activity Hero */}
          <section className="card card-hero" aria-label="Daily activity rings">
            <div className="rings-hero">
              <TripleRings
                stepsPct={stepsPct}
                proteinPct={proteinPct}
                workoutPct={currentPlan.type === 'rest' ? 100 : workoutCompletion.pct}
              />
              <div className="ring-legend">
                <div className="legend-item">
                  <span className="legend-label">
                    <span className="legend-dot" style={{ background: '#34d399' }} />
                    Steps
                  </span>
                  <span className="legend-val tabular" style={{ color: 'var(--accent)' }}>
                    {currentLog.steps.toLocaleString('en-IN')}
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-soft)', fontWeight: 500 }}>
                      {' '}
                      / {(state.goals.stepsGoal / 1000).toFixed(0)}k
                    </span>
                  </span>
                </div>
                <div className="legend-item">
                  <span className="legend-label">
                    <span className="legend-dot" style={{ background: '#38bdf8' }} />
                    Protein
                  </span>
                  <span className="legend-val tabular" style={{ color: 'var(--sky)' }}>
                    {macros.protein}g
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-soft)', fontWeight: 500 }}>
                      {' '}
                      / {state.goals.proteinGoal}g
                    </span>
                  </span>
                </div>
                <div className="legend-item">
                  <span className="legend-label">
                    <span className="legend-dot" style={{ background: '#fb923c' }} />
                    {currentPlan.type === 'rest' ? 'Rest Day' : 'Workout'}
                  </span>
                  <span className="legend-val tabular" style={{ color: 'var(--amber)' }}>
                    {currentPlan.type === 'rest' ? 'Active' : `${workoutCompletion.pct}%`}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.95rem' }}>
              <button
                type="button"
                className="btn btn-white btn-sm"
                style={{ flex: 1 }}
                onClick={() => setStepsModalOpen(true)}
              >
                <Watch size={14} /> Log Watch Steps
              </button>
              <button
                type="button"
                className="btn btn-soft btn-sm tabular"
                onClick={() => handleSaveSteps(currentLog.steps + 500)}
              >
                +500
              </button>
              <button
                type="button"
                className="btn btn-soft btn-sm tabular"
                onClick={() => handleSaveSteps(currentLog.steps + 1000)}
              >
                +1k
              </button>
            </div>
          </section>

          {/* Visual Meals Snapshot Strip (4 slots, empty until logged!) */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.65rem' }}>
              <div>
                <h2 className="card-title">Today’s Food</h2>
                <p className="card-sub tabular">
                  {macros.calories.toLocaleString('en-IN')} / {state.goals.caloriesGoal} kcal ·{' '}
                  {Math.max(0, state.goals.caloriesGoal - macros.calories)} left
                </p>
              </div>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => setSlotSheet({ open: true, slot: defaultSlotForNow(), tab: 'ai' })}
              >
                <Camera size={13} /> Log
              </button>
            </div>
            <div className="grid-4">
              {SLOT_META.map(({ slot, short, sqClass, Icon }) => {
                const items = currentLog.foods.filter((f) => f.slot === slot);
                const c = items.reduce((s, x) => s + x.calories, 0);
                return (
                  <button
                    key={slot}
                    type="button"
                    className={`meal-snap-card ${items.length > 0 ? 'filled' : ''}`}
                    onClick={() => setSlotSheet({ open: true, slot, tab: 'ai' })}
                  >
                    <div className={`squircle ${sqClass}`} style={{ inlineSize: 28, blockSize: 28, borderRadius: 8 }}>
                      <Icon size={14} />
                    </div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {short}
                    </div>
                    <div className="tabular" style={{ fontSize: '0.72rem', fontWeight: 700, color: items.length ? 'var(--text)' : 'var(--text-soft)' }}>
                      {items.length > 0 ? `${c}` : '+'}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Visual Workout Feature Card */}
          <section className="card">
            <div className="workout-feature">
              <img src={leadImage} alt={currentPlan.title} />
              <div style={{ minInlineSize: 0 }}>
                <div className="micro-label" style={{ color: 'var(--amber)', marginBottom: 3 }}>
                  {currentPlan.dayName} · {currentPlan.duration}
                </div>
                <h2 className="card-title" style={{ fontSize: '1.02rem' }}>
                  {currentPlan.title}
                </h2>
                <p className="card-sub">{currentPlan.subtitle}</p>
              </div>
            </div>
            {currentPlan.type !== 'rest' && (
              <div className="track" style={{ marginBottom: '0.8rem' }}>
                <div className="track-fill amber" style={{ width: `${workoutCompletion.pct}%` }} />
              </div>
            )}
            <button type="button" className="btn btn-white btn-full" onClick={() => setTab('train')}>
              {currentPlan.type === 'rest'
                ? 'View Rest Day'
                : workoutCompletion.done > 0
                  ? `Resume Workout (${workoutCompletion.done}/${workoutCompletion.total})`
                  : 'Start Workout'}
              <ArrowUpRight size={15} />
            </button>
          </section>

          {/* Visual Segmented Hydration + Sleep */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div className="squircle sq-sky">
                  <Droplets size={17} />
                </div>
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
                const segStart = i * (state.goals.waterMlGoal / 7);
                const segSize = state.goals.waterMlGoal / 7;
                const fill = Math.max(0, Math.min(100, ((currentLog.waterMl - segStart) / segSize) * 100));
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
                borderTop: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div className="squircle sq-violet" style={{ inlineSize: 30, blockSize: 30 }}>
                  <Moon size={15} />
                </div>
                <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>Sleep</span>
              </div>
              <div style={{ display: 'flex', gap: '0.32rem' }}>
                {[6, 7, 7.5, 8].map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`btn btn-sm tabular ${currentLog.sleepHours === h ? 'btn-white' : 'btn-soft'}`}
                    style={{ paddingInline: '0.56rem' }}
                    onClick={() => updateDay(selectedDate, (log) => ({ ...log, sleepHours: h }))}
                  >
                    {h}h
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Compact Collapsible Posture Reset */}
          <details className="clean-acc">
            <summary>
              <span>
                8-Min Posture Reset ·{' '}
                <span className="tabular" style={{ color: currentLog.postureDone ? 'var(--accent)' : 'var(--text-soft)' }}>
                  {currentLog.checkedPostureIds.length}/{POSTURE_MOVES.length}
                </span>
              </span>
              <ChevronDown size={16} color="#6f7787" />
            </summary>
            <div style={{ padding: '0 0.95rem 0.6rem', borderTop: '1px solid var(--border)' }}>
              {POSTURE_MOVES.map((m) => (
                <label key={m.id} className="check-label">
                  <input
                    type="checkbox"
                    checked={currentLog.checkedPostureIds.includes(m.id)}
                    onChange={() => togglePostureMove(m.id)}
                  />
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{m.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}>{m.prescription}</div>
                  </div>
                </label>
              ))}
            </div>
          </details>
        </main>
      )}

      {/* TAB 2: TRAIN */}
      {tab === 'train' && (
        <main className="stack">
          <div className="day-strip" role="tablist" aria-label="Training days">
            {DAY_ORDER.map((dk) => {
              const p = DAY_PLAN[dk];
              const active = selectedDayKey === dk;
              const doneSets = p.exercises.reduce(
                (a, ex) => a + (currentLog.workoutSets[ex.id]?.filter((s) => s.done).length ?? 0),
                0
              );
              const totalSets = p.exercises.reduce((a, ex) => a + ex.sets, 0);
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
                  onClick={() => setSelectedDayKey(dk)}
                >
                  <span>{p.shortLabel}</span>
                  <span className="day-dot" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <section className="card card-tight">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div className="micro-label">{currentPlan.duration}</div>
                <h2 className="card-title" style={{ marginTop: 2, fontSize: '1.05rem' }}>
                  {currentPlan.title}
                </h2>
                <p className="card-sub">{currentPlan.subtitle}</p>
              </div>
              {currentPlan.type !== 'rest' && (
                <span className="chip chip-emerald tabular">
                  {workoutCompletion.done}/{workoutCompletion.total}
                </span>
              )}
            </div>
          </section>

          {currentPlan.cardio && (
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
                      repRange: `${currentPlan.cardio!.defaultMinutes} min`,
                      targetMinReps: currentPlan.cardio!.defaultMinutes,
                      targetMaxReps: currentPlan.cardio!.defaultMinutes,
                      restSec: 0,
                      muscles: 'Cardio & Warm-Up',
                      equipment: 'Window-Wall Treadmills',
                      image: currentPlan.cardio!.image,
                      cue: currentPlan.cardio!.notes,
                      formSteps: [
                        `Incline: ${currentPlan.cardio!.defaultIncline}%`,
                        `Speed: ${currentPlan.cardio!.defaultSpeed} km/h`,
                        'Keep hands off handrails for posture & calorie burn.',
                      ],
                    })
                  }
                >
                  <img src={currentPlan.cardio.image} alt={currentPlan.cardio.title} />
                </button>
                <div className="ex-meta">
                  <div className="ex-tags">
                    <span className="chip chip-emerald tabular">{currentPlan.cardio.timeWindow}</span>
                    <span className="chip">Fixed Walk</span>
                  </div>
                  <div className="ex-name">{currentPlan.cardio.title}</div>
                  <div className="ex-cue">{currentPlan.cardio.notes}</div>
                </div>
              </div>
              <div className="sets-wrap">
                <div className="set-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 44px' }}>
                  <span className="set-head">Min</span>
                  <span className="set-head">Incline</span>
                  <span className="set-head">Speed</span>
                  <span className="set-head">Done</span>
                </div>
                <div className="set-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 44px' }}>
                  <input
                    className="cell-input tabular"
                    type="number"
                    inputMode="decimal"
                    value={currentLog.cardio?.minutes ?? currentPlan.cardio.defaultMinutes}
                    onChange={(e) =>
                      updateDay(selectedDate, (log) => ({
                        ...log,
                        cardio: {
                          minutes: Number(e.target.value) || 0,
                          incline: log.cardio?.incline ?? currentPlan.cardio!.defaultIncline,
                          speed: log.cardio?.speed ?? currentPlan.cardio!.defaultSpeed,
                          done: log.cardio?.done ?? false,
                        },
                      }))
                    }
                  />
                  <input
                    className="cell-input tabular"
                    type="number"
                    inputMode="decimal"
                    value={currentLog.cardio?.incline ?? currentPlan.cardio.defaultIncline}
                    onChange={(e) =>
                      updateDay(selectedDate, (log) => ({
                        ...log,
                        cardio: {
                          minutes: log.cardio?.minutes ?? currentPlan.cardio!.defaultMinutes,
                          incline: Number(e.target.value) || 0,
                          speed: log.cardio?.speed ?? currentPlan.cardio!.defaultSpeed,
                          done: log.cardio?.done ?? false,
                        },
                      }))
                    }
                  />
                  <input
                    className="cell-input tabular"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={currentLog.cardio?.speed ?? currentPlan.cardio.defaultSpeed}
                    onChange={(e) =>
                      updateDay(selectedDate, (log) => ({
                        ...log,
                        cardio: {
                          minutes: log.cardio?.minutes ?? currentPlan.cardio!.defaultMinutes,
                          incline: log.cardio?.incline ?? currentPlan.cardio!.defaultIncline,
                          speed: Number(e.target.value) || 0,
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
                          incline: log.cardio?.incline ?? currentPlan.cardio!.defaultIncline,
                          speed: log.cardio?.speed ?? currentPlan.cardio!.defaultSpeed,
                          done: !(log.cardio?.done ?? false),
                        },
                      }))
                    }
                  >
                    <Check size={17} />
                  </button>
                </div>
              </div>
            </section>
          )}

          {currentPlan.exercises.map((ex) => {
            const sets = getSets(ex);
            const prevSets = getPreviousSetsForExercise(state, ex.id, selectedDate);
            const allDone = sets.every((s) => s.done);
            const hitMax = allDone && sets.every((s) => s.reps >= ex.targetMaxReps);
            const prevBest = prevSets
              ? Math.max(...prevSets.filter((s) => s.done).map((s) => s.weight * (1 + s.reps / 30)))
              : 0;
            const todayBest = Math.max(
              0,
              ...sets.filter((s) => s.done).map((s) => s.weight * (1 + s.reps / 30))
            );
            const isPR = prevBest > 0 && todayBest > prevBest;

            return (
              <section key={ex.id} className={`ex-card ${allDone ? 'complete' : ''}`}>
                <div className="ex-top">
                  <button
                    type="button"
                    className="ex-thumb"
                    aria-label={`View form guide for ${ex.name}`}
                    onClick={() => setActiveExercise(ex)}
                  >
                    <img src={ex.image} alt={ex.name} loading="lazy" />
                  </button>
                  <div className="ex-meta">
                    <div className="ex-tags">
                      {ex.pairLabel && <span className="chip chip-sky">{ex.pairLabel}</span>}
                      <span className="chip tabular">
                        {ex.sets} × {ex.repRange}
                      </span>
                      {ex.isAbs && <span className="chip chip-amber">Core</span>}
                      {isPR && (
                        <span className="chip chip-emerald">
                          <Trophy size={10} /> PR
                        </span>
                      )}
                      {hitMax && !isPR && <span className="chip chip-emerald">+2.5 kg</span>}
                    </div>
                    <div className="ex-name">{ex.name}</div>
                    <div className="ex-machine">{ex.equipment}</div>
                    {prevSets && (
                      <div className="ex-cue tabular">
                        Last: {prevSets[0].weight > 0 ? `${prevSets[0].weight}kg × ` : ''}
                        {prevSets.map((p) => p.reps).join('/')}
                        {ex.unit === 'sec' ? 's' : ''}
                      </div>
                    )}
                  </div>
                </div>
                <div className="sets-wrap">
                  <div className="set-grid">
                    <span className="set-head">Set</span>
                    <span className="set-head">kg</span>
                    <span className="set-head">{ex.unit === 'sec' ? 'Sec' : 'Reps'}</span>
                    <span className="set-head">✓</span>
                  </div>
                  {sets.map((s, idx) => (
                    <div key={idx} className={`set-grid ${s.done ? 'done' : ''}`}>
                      <div className="set-idx tabular">{idx + 1}</div>
                      <input
                        className="cell-input tabular"
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min={0}
                        value={s.weight}
                        onChange={(e) => updateSetField(ex, idx, 'weight', Number(e.target.value))}
                      />
                      <input
                        className="cell-input tabular"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={s.reps}
                        onChange={(e) => updateSetField(ex, idx, 'reps', Number(e.target.value))}
                      />
                      <button
                        type="button"
                        className={`tick-btn ${s.done ? 'checked' : ''}`}
                        aria-label={`Mark set ${idx + 1} done`}
                        onClick={() => toggleSetDone(ex, idx)}
                      >
                        <Check size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          {currentPlan.type === 'rest' && (
            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.35rem' }}>
                Morning Walk Only
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                No gym, no dead hangs, no dips, no exercises. Enjoy your easy morning walk (7,000+ steps), drink 3.5 L water, prep paneer/soya, and sleep 7–8+ hours.
              </p>
            </section>
          )}
        </main>
      )}

      {/* TAB 3: DIET (MacroFactor + Cal AI + HealthifyMe Empty Diary!) */}
      {tab === 'diet' && (
        <main className="stack">
          {/* Calorie Arc & P/C/F Bars Hero */}
          <section className="card card-hero">
            <CalorieArc eaten={macros.calories} goal={state.goals.caloriesGoal} />
            <div style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-soft)', marginBottom: '0.85rem' }} className="tabular">
              {macros.calories.toLocaleString('en-IN')} eaten · {state.goals.caloriesGoal.toLocaleString('en-IN')} target
            </div>
            <div className="grid-3">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', marginBottom: 4 }}>
                  <span style={{ color: 'var(--sky)', fontWeight: 700 }}>Protein</span>
                  <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                    {macros.protein}/{state.goals.proteinGoal}g
                  </span>
                </div>
                <div className="track">
                  <div className="track-fill sky" style={{ width: `${Math.min(100, proteinPct)}%` }} />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', marginBottom: 4 }}>
                  <span style={{ color: 'var(--amber)', fontWeight: 700 }}>Carbs</span>
                  <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                    {macros.carbs}/{state.goals.carbsGoal}g
                  </span>
                </div>
                <div className="track">
                  <div
                    className="track-fill amber"
                    style={{ width: `${Math.min(100, (macros.carbs / Math.max(state.goals.carbsGoal, 1)) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', marginBottom: 4 }}>
                  <span style={{ color: 'var(--violet)', fontWeight: 700 }}>Fat</span>
                  <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                    {macros.fat}/{state.goals.fatGoal}g
                  </span>
                </div>
                <div className="track">
                  <div
                    className="track-fill violet"
                    style={{ width: `${Math.min(100, (macros.fat / Math.max(state.goals.fatGoal, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Sleek Unified Quick AI / Photo Bar */}
          <button
            type="button"
            className="ai-quick-bar"
            onClick={() => setSlotSheet({ open: true, slot: defaultSlotForNow(), tab: 'ai' })}
          >
            <div className="squircle sq-emerald" style={{ inlineSize: 36, blockSize: 36 }}>
              <Sparkles size={17} />
            </div>
            <div style={{ flex: 1, minInlineSize: 0 }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Describe or snap your meal</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}>
                Auto-picks slot, time &amp; editable Gujarati items
              </div>
            </div>
            <Camera size={18} color="#a1a8b8" />
          </button>

          {/* 4 Clean Empty-by-Default Meal Slots */}
          {SLOT_META.map(({ slot, label, sqClass, Icon, templateId }) => {
            const items = currentLog.foods.filter((f) => f.slot === slot);
            const slotTotals = calcMacros(items);
            return (
              <section key={slot} className="slot-card">
                <div className="slot-head">
                  <div className="slot-left">
                    <div className={`squircle ${sqClass}`}>
                      <Icon size={17} />
                    </div>
                    <div>
                      <h2 className="slot-title">{label}</h2>
                      <p className="slot-sub tabular">
                        {items.length === 0
                          ? 'Nothing logged'
                          : `${slotTotals.calories} kcal · ${slotTotals.protein}g P`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="slot-add-btn"
                    aria-label={`Add food to ${label}`}
                    onClick={() => setSlotSheet({ open: true, slot, tab: 'ai' })}
                  >
                    <Plus size={18} />
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="slot-empty">
                    <span>Tap + to log what you ate</span>
                    <button
                      type="button"
                      className="slot-link-btn"
                      onClick={() => quickLogSuggested(slot, templateId)}
                    >
                      Use suggested
                    </button>
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="food-item-btn"
                      onClick={() => setEditingFood(item)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minInlineSize: 0 }}>
                        {item.photoThumb && (
                          <img src={item.photoThumb} alt={item.name} className="food-item-thumb" />
                        )}
                        <div style={{ minInlineSize: 0 }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 600, lineHeight: 1.25 }}>
                            {item.name}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-soft)', marginTop: 2 }} className="tabular">
                            {item.time ? `${item.time} · ` : ''}
                            {(item.qtyMultiplier ?? 1) !== 1 ? `${item.qtyMultiplier}× · ` : ''}
                            Tap to edit
                          </div>
                        </div>
                      </div>
                      <div className="tabular" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>{item.calories} kcal</div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--sky)' }}>
                          {item.protein}g P
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </section>
            );
          })}

          {/* Compact Collapsible Daily Habits */}
          <details className="clean-acc">
            <summary>
              <span>
                Daily Habits ·{' '}
                <span className="tabular" style={{ color: 'var(--text-soft)' }}>
                  {currentLog.checkedRules.length}/{DIET_RULES.length}
                </span>
              </span>
              <ChevronDown size={16} color="#6f7787" />
            </summary>
            <div style={{ padding: '0 0.95rem 0.6rem', borderTop: '1px solid var(--border)' }}>
              {DIET_RULES.map((r) => (
                <label key={r.id} className="check-label">
                  <input
                    type="checkbox"
                    checked={currentLog.checkedRules.includes(r.id)}
                    onChange={() => toggleDietRule(r.id)}
                  />
                  <span style={{ fontSize: '0.84rem' }}>{r.label}</span>
                </label>
              ))}
            </div>
          </details>
        </main>
      )}

      {/* TAB 4: ANALYTICS */}
      {tab === 'analytics' && (
        <main className="stack">
          <section className="card card-hero">
            <div className="card-head" style={{ marginBottom: '0.6rem' }}>
              <div>
                <div className="micro-label">Started {formatShortDate(state.goals.startDate)}</div>
                <h2 className="card-title" style={{ fontSize: '1.1rem', marginTop: 2 }}>
                  Transformation Progress
                </h2>
              </div>
              <span className="chip chip-emerald tabular">{journeyPct}%</span>
            </div>
            <div className="track" style={{ blockSize: 7, marginBottom: '0.85rem' }}>
              <div className="track-fill" style={{ width: `${journeyPct}%` }} />
            </div>
            <div className="grid-3">
              <div>
                <div className="micro-label">Current</div>
                <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 2 }}>
                  {latestWeight}
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}> kg</span>
                </div>
              </div>
              <div>
                <div className="micro-label">Change</div>
                <div
                  className="tabular"
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    marginTop: 2,
                    color: weightLost > 0 ? 'var(--accent)' : 'var(--text)',
                  }}
                >
                  {weightLost > 0 ? `-${weightLost}` : weightLost < 0 ? `+${Math.abs(weightLost)}` : '0.0'}
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}> kg</span>
                </div>
              </div>
              <div>
                <div className="micro-label">Goal</div>
                <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 2, color: 'var(--sky)' }}>
                  {state.goals.targetWeight}
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}> kg</span>
                </div>
              </div>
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
                placeholder={`Morning weight (${formatShortDate(selectedDate)})`}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-white btn-sm">
                Log
              </button>
            </form>
          </section>

          <section className="grid-2">
            <div className="metric-tile">
              <div className="metric-top">Avg Steps / Day</div>
              <div className="metric-num tabular" style={{ color: 'var(--accent)', fontSize: '1.3rem' }}>
                {analyticsStats.avgSteps.toLocaleString('en-IN')}
              </div>
              <div className="metric-foot tabular">
                {analyticsStats.stepDaysHit}/{analyticsStats.count} days hit goal
              </div>
            </div>
            <div className="metric-tile">
              <div className="metric-top">Avg Protein / Day</div>
              <div className="metric-num tabular" style={{ color: 'var(--sky)', fontSize: '1.3rem' }}>
                {analyticsStats.avgPro}
                <span className="metric-unit">g</span>
              </div>
              <div className="metric-foot tabular">Avg {analyticsStats.avgCal} kcal/day</div>
            </div>
          </section>

          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.35rem' }}>
              <h2 className="card-title">Daily Steps</h2>
              <span className="chip tabular">Goal {state.goals.stepsGoal.toLocaleString('en-IN')}</span>
            </div>
            <BarChart
              points={journeyDays.map((d) => ({ label: d.label, value: d.log.steps }))}
              goal={state.goals.stepsGoal}
              color="#38bdf8"
            />
          </section>

          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.35rem' }}>
              <h2 className="card-title">Daily Protein</h2>
              <span className="chip chip-sky tabular">Goal {state.goals.proteinGoal}g</span>
            </div>
            <BarChart
              points={journeyDays.map((d) => ({
                label: d.label,
                value: calcMacros(d.log.foods).protein,
              }))}
              goal={state.goals.proteinGoal}
              color="#38bdf8"
              unit="g"
            />
          </section>

          <section className="card">
            <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
              Consistency ({analyticsStats.count} {analyticsStats.count === 1 ? 'Day' : 'Days'})
            </h2>
            <div className="grid-2" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              <div>
                Workouts:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.workoutsHit}/{analyticsStats.count}
                </strong>
              </div>
              <div>
                10k Steps:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.stepDaysHit}/{analyticsStats.count}
                </strong>
              </div>
              <div>
                Protein ≥85%:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.proDaysHit}/{analyticsStats.count}
                </strong>
              </div>
              <div>
                Water ≥80%:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.waterDaysHit}/{analyticsStats.count}
                </strong>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.45rem' }}>
              <div>
                <h2 className="card-title">Waist (Belly Button)</h2>
                <p className="card-sub">
                  {latestWaist ? `Latest: ${latestWaist} cm` : 'Measure once every 2 weeks'}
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
                <Trophy size={15} color="#34d399" /> Personal Records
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
                        <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ex.name}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-soft)' }}>
                          {formatShortDate(pr.date)}
                        </div>
                      </div>
                      <div className="tabular" style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--accent)' }}>
                          {pr.bestWeight > 0 ? `${pr.bestWeight} kg × ` : ''}
                          {pr.bestReps}
                          {ex.unit === 'sec' ? 's' : ''}
                        </div>
                        {pr.bestWeight > 0 && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }}>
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
                      <span className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {ph.weightRange}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--accent)', marginTop: 2 }}>
                      {ph.timeline} · {ph.calories}
                    </div>
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-soft)', marginTop: 4 }}>
                      {ph.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* Floating Rest Timer */}
      {timer && (
        <RestTimer
          secondsLeft={timer.secondsLeft}
          running={timer.running}
          label={timer.label}
          onToggle={() => setTimer((prev) => (prev ? { ...prev, running: !prev.running } : null))}
          onAdd15={() =>
            setTimer((prev) =>
              prev ? { ...prev, secondsLeft: prev.secondsLeft + 15, running: true } : null
            )
          }
          onClose={() => setTimer(null)}
        />
      )}

      {/* Bottom Tab Bar */}
      <nav className="tab-bar" aria-label="Main navigation">
        <div className="tab-bar-inner">
          {(
            [
              { id: 'today', label: 'Today', Icon: Calendar },
              { id: 'train', label: 'Train', Icon: Dumbbell },
              { id: 'diet', label: 'Diet', Icon: Utensils },
              { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`tab-btn ${tab === id ? 'active' : ''}`}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
            >
              <Icon size={20} strokeWidth={tab === id ? 2.2 : 1.8} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Modals */}
      <StepsModal
        open={stepsModalOpen}
        currentSteps={currentLog.steps}
        goal={state.goals.stepsGoal}
        onSave={handleSaveSteps}
        onClose={() => setStepsModalOpen(false)}
      />

      <SlotAddModal
        open={slotSheet.open}
        initialSlot={slotSheet.slot}
        initialTab={slotSheet.tab}
        recentFoods={recentFoods}
        onAddEntries={addFoodEntries}
        onClose={() => setSlotSheet((s) => ({ ...s, open: false }))}
      />

      <EditFoodModal
        entry={editingFood}
        onSave={updateFoodEntry}
        onDelete={deleteFoodEntry}
        onClose={() => setEditingFood(null)}
      />

      <ExerciseModal
        exercise={activeExercise}
        pr={activeExercise ? prs[activeExercise.id] : undefined}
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
          <h1 id="reset-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
            Reset to Day 1?
          </h1>
        </div>
        <div className="dialog-body">
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
            Clears all logged workouts, steps, meals, weights, and PRs back to a clean Jan 1 start.
          </p>
          <div className="grid-2">
            <button type="button" className="btn btn-soft" autoFocus onClick={() => resetDialogRef.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                localStorage.removeItem('corecut_app_state_v3');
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
