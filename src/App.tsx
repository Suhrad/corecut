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
  Trash2,
  Trophy,
  Sparkles,
  Moon,
  ChevronDown,
  ArrowUpRight,
  Camera,
  X,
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
  getStepStreak,
  loadState,
  parseIncomingStepsFromUrl,
  playRestDoneTone,
  saveState,
  type AppState,
  type CustomFoodItem,
  type DailyLog,
  type SetLog,
  type UserGoals,
} from './lib/storage';
import {
  compressFoodImage,
  estimateFoodSmart,
  type EstimatedFood,
  type MealSlot,
} from './lib/foodEstimator';
import { StepRing } from './components/StepRing';
import { WeightChart } from './components/WeightChart';
import { BarChart } from './components/BarChart';
import { ExerciseModal } from './components/ExerciseModal';
import { RestTimer } from './components/RestTimer';
import { StepsModal } from './components/StepsModal';
import { AddFoodModal } from './components/AddFoodModal';
import { SettingsModal } from './components/SettingsModal';

type Tab = 'today' | 'train' | 'diet' | 'analytics';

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

function calcDayNutrition(log: DailyLog) {
  const mCal = MEAL_TEMPLATES.filter((m) => log.checkedMeals.includes(m.id)).reduce(
    (s, m) => s + m.calories,
    0
  );
  const mPro = MEAL_TEMPLATES.filter((m) => log.checkedMeals.includes(m.id)).reduce(
    (s, m) => s + m.protein,
    0
  );
  const cCal = log.customFoods.reduce((s, f) => s + f.calories, 0);
  const cPro = log.customFoods.reduce((s, f) => s + f.protein, 0);
  return { calories: mCal + cCal, protein: mPro + cPro };
}

const TAB_TITLES: Record<Tab, string> = {
  today: 'Today',
  train: 'Train',
  diet: 'Diet',
  analytics: 'Analytics',
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [tab, setTab] = useState<Tab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [selectedDayKey, setSelectedDayKey] = useState<DayKey>(() => getDayKeyForDate());
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [stepsModalOpen, setStepsModalOpen] = useState(false);
  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeExercise, setActiveExercise] = useState<ExerciseDef | null>(null);
  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Inline AI Food Estimator (Diet tab) — text + dish photo upload
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreview, setAiPreview] = useState<EstimatedFood | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPhoto, setAiPhoto] = useState<{ base64: string; mimeType: string; dataUrl: string } | null>(null);
  const foodPhotoRef = useRef<HTMLInputElement>(null);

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
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Auto-import ?steps=XXXX URL shortcut
  useEffect(() => {
    const incoming = parseIncomingStepsFromUrl();
    if (incoming !== null) {
      const today = getLocalDateStr();
      const timeStr = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setState((prev) => {
        const cur = getDailyLog(prev, today);
        return {
          ...prev,
          days: {
            ...prev.days,
            [today]: { ...cur, steps: incoming, stepsUpdatedAt: timeStr },
          },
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
    if (next < state.goals.startDate) return; // Never go before Jan 1 start!
    setSelectedDate(next);
    const [y, m, d] = next.split('-').map(Number);
    setSelectedDayKey(getDayKeyForDate(new Date(y, m - 1, d)));
  };

  const handleSaveSteps = (steps: number) => {
    const timeStr = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    updateDay(selectedDate, (log) => ({ ...log, steps, stepsUpdatedAt: timeStr }));
    setToast(`Saved ${steps.toLocaleString('en-IN')} steps`);
  };

  const adjustWater = (deltaMl: number) => {
    updateDay(selectedDate, (log) => ({
      ...log,
      waterMl: Math.max(0, Math.min(8000, log.waterMl + deltaMl)),
    }));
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
    if (willBeDone) {
      setTimer({ secondsLeft: ex.restSec, running: true, label: ex.name });
    }
  };

  const togglePostureMove = (id: string) => {
    updateDay(selectedDate, (log) => {
      const set = new Set(log.checkedPostureIds);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      const arr = Array.from(set);
      return { ...log, checkedPostureIds: arr, postureDone: arr.length === POSTURE_MOVES.length };
    });
  };

  // Diet
  const toggleMeal = (mealId: string) => {
    updateDay(selectedDate, (log) => {
      const set = new Set(log.checkedMeals);
      if (set.has(mealId)) set.delete(mealId);
      else set.add(mealId);
      return { ...log, checkedMeals: Array.from(set) };
    });
  };

  const addCustomFood = (item: CustomFoodItem) => {
    updateDay(selectedDate, (log) => ({ ...log, customFoods: [...log.customFoods, item] }));
    setToast(`Logged ${item.name}`);
  };

  const removeCustomFood = (id: string) => {
    updateDay(selectedDate, (log) => ({
      ...log,
      customFoods: log.customFoods.filter((f) => f.id !== id),
    }));
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressFoodImage(file);
      setAiPhoto(compressed);
      setAiError(null);
    } catch {
      setAiError('Could not load that image — try a JPEG or PNG photo.');
    }
    e.target.value = '';
  };

  const handleInlineEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim() && !aiPhoto) return;
    setAiLoading(true);
    setAiError(null);
    const { result, needsKeyForPhoto } = await estimateFoodSmart(aiQuery.trim(), aiPhoto);
    setAiLoading(false);
    if (needsKeyForPhoto) {
      setAiError(
        'Photo attached! Add a free Gemini key in Settings (top-right gear) for auto dish photo vision — or type a quick hint like "half rotla, odo".'
      );
      return;
    }
    if (!result) {
      setAiError('Try naming the food, e.g. "1 bowl salad, 1/2 of 1/4th of rotla, odo".');
      return;
    }
    setAiPreview(result);
  };

  const confirmAiPreview = () => {
    if (!aiPreview) return;
    addCustomFood({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: aiPreview.name,
      serving: aiPreview.serving,
      calories: Math.max(0, Math.round(aiPreview.calories)),
      protein: Math.max(0, Math.round(aiPreview.protein)),
      carbs: Math.round(aiPreview.carbs),
      fat: Math.round(aiPreview.fat),
      slot: aiPreview.slot,
      time: aiPreview.time,
      photoThumb: aiPhoto?.dataUrl,
      items: aiPreview.items,
      source: aiPreview.source,
    });
    setAiQuery('');
    setAiPhoto(null);
    setAiPreview(null);
  };

  const toggleDietRule = (ruleId: string) => {
    updateDay(selectedDate, (log) => {
      const set = new Set(log.checkedRules);
      if (set.has(ruleId)) set.delete(ruleId);
      else set.add(ruleId);
      return { ...log, checkedRules: Array.from(set) };
    });
  };

  // Analytics loggers
  const saveWeightEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Math.round((Number(weightInput) || 0) * 10) / 10;
    if (kg < 40 || kg > 200) return;
    setState((prev) => ({
      ...prev,
      weightHistory: [...prev.weightHistory.filter((w) => w.date !== selectedDate), { date: selectedDate, kg }].sort(
        (a, b) => a.date.localeCompare(b.date)
      ),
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
      waistHistory: [...prev.waistHistory.filter((w) => w.date !== selectedDate), { date: selectedDate, cm }].sort(
        (a, b) => a.date.localeCompare(b.date)
      ),
    }));
    setWaistInput('');
    setToast(`Saved ${cm} cm waist`);
  };

  const updateGoals = (next: Partial<UserGoals>) => {
    setState((prev) => ({ ...prev, goals: { ...prev.goals, ...next } }));
  };

  // Computed metrics
  const { calories: totalCalories, protein: totalProtein } = useMemo(
    () => calcDayNutrition(currentLog),
    [currentLog]
  );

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
      days.reduce((s, d) => s + calcDayNutrition(d.log).protein, 0) / Math.max(days.length, 1)
    );
    const avgCal = Math.round(
      days.reduce((s, d) => s + calcDayNutrition(d.log).calories, 0) / Math.max(days.length, 1)
    );
    const workoutsHit = days.filter(
      (d) =>
        Object.values(d.log.workoutSets).some((sets) => sets.some((x) => x.done)) ||
        Boolean(d.log.cardio?.done)
    ).length;
    const stepDaysHit = days.filter((d) => d.log.steps >= state.goals.stepsGoal).length;
    const proDaysHit = days.filter((d) => calcDayNutrition(d.log).protein >= state.goals.proteinGoal * 0.85).length;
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

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Clean iOS-style Top Bar */}
      <header className="top-bar">
        <div>
          <div className="page-eyebrow tabular">
            Day {dayNumber} · {latestWeight} → {state.goals.targetWeight} kg
          </div>
          <h1 className="page-heading">{TAB_TITLES[tab]}</h1>
        </div>
        <div className="top-actions">
          {stepStreak > 0 && (
            <span className="chip chip-emerald tabular" title="Step streak">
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

      {/* Date Switcher (locked to Jan 1 onwards — no dead past data!) */}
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

      {/* TAB 1: TODAY */}
      {tab === 'today' && (
        <main className="stack">
          {/* Steps Ring Card */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.6rem' }}>
              <div>
                <h2 className="card-title">Steps</h2>
                <p className="card-sub tabular">
                  Goal {state.goals.stepsGoal.toLocaleString('en-IN')}
                  {currentLog.stepsUpdatedAt ? ` · Updated ${currentLog.stepsUpdatedAt}` : ''}
                </p>
              </div>
              <Watch size={17} color="#71717a" aria-hidden="true" />
            </div>

            <div className="ring-layout">
              <StepRing steps={currentLog.steps} goal={state.goals.stepsGoal} />
              <div>
                <p className="kpi-line tabular">
                  {currentLog.steps >= state.goals.stepsGoal ? (
                    <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
                      Target reached (+{(currentLog.steps - state.goals.stepsGoal).toLocaleString('en-IN')})
                    </span>
                  ) : (
                    <>
                      <strong>{(state.goals.stepsGoal - currentLog.steps).toLocaleString('en-IN')}</strong>{' '}
                      steps left today
                    </>
                  )}
                </p>
                <div className="step-btn-grid">
                  <button type="button" className="btn btn-white btn-sm" onClick={() => setStepsModalOpen(true)}>
                    Log Watch Steps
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
                    +1,000
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Session Card */}
          <section className="card">
            <div className="card-head">
              <div>
                <div className="micro-label" style={{ marginBottom: 4 }}>
                  {currentPlan.dayName} · {currentPlan.duration}
                </div>
                <h2 className="card-title">{currentPlan.title}</h2>
                <p className="card-sub">{currentPlan.subtitle}</p>
              </div>
              {currentPlan.type !== 'rest' && (
                <span className="chip chip-emerald tabular">{workoutCompletion.pct}%</span>
              )}
            </div>
            {currentPlan.type !== 'rest' && (
              <div className="track" style={{ marginBottom: '0.85rem' }}>
                <div className="track-fill" style={{ width: `${workoutCompletion.pct}%` }} />
              </div>
            )}
            <button type="button" className="btn btn-white btn-full" onClick={() => setTab('train')}>
              {currentPlan.type === 'rest'
                ? 'View Rest Day Notes'
                : workoutCompletion.done > 0
                  ? `Resume Workout (${workoutCompletion.done}/${workoutCompletion.total})`
                  : 'Open Workout'}
              <ArrowUpRight size={15} />
            </button>
          </section>

          {/* Protein & Calories */}
          <section className="grid-2">
            <button type="button" className="metric-tile" onClick={() => setTab('diet')}>
              <div className="metric-top">
                <span>Protein</span>
                <Utensils size={14} color="#38bdf8" />
              </div>
              <div className="metric-num tabular" style={{ color: 'var(--sky)' }}>
                {totalProtein}
                <span className="metric-unit">g</span>
              </div>
              <div className="track">
                <div
                  className="track-fill sky"
                  style={{ width: `${Math.min(100, (totalProtein / state.goals.proteinGoal) * 100)}%` }}
                />
              </div>
              <div className="metric-foot tabular">Target {state.goals.proteinGoal}g</div>
            </button>

            <button type="button" className="metric-tile" onClick={() => setTab('diet')}>
              <div className="metric-top">
                <span>Calories</span>
                <Flame size={14} color="#fb923c" />
              </div>
              <div className="metric-num tabular">
                {totalCalories.toLocaleString('en-IN')}
              </div>
              <div className="track">
                <div
                  className={`track-fill ${totalCalories > state.goals.caloriesGoal ? 'rose' : 'amber'}`}
                  style={{ width: `${Math.min(100, (totalCalories / state.goals.caloriesGoal) * 100)}%` }}
                />
              </div>
              <div className="metric-foot tabular">
                {Math.max(0, state.goals.caloriesGoal - totalCalories)} left of {state.goals.caloriesGoal}
              </div>
            </button>
          </section>

          {/* Water & Sleep */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.55rem' }}>
              <div>
                <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Droplets size={15} color="#38bdf8" /> Water
                </h2>
                <p className="card-sub tabular">
                  {(currentLog.waterMl / 1000).toFixed(2)} / {(state.goals.waterMlGoal / 1000).toFixed(1)} L
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button type="button" className="btn btn-soft btn-sm tabular" onClick={() => adjustWater(250)}>
                  +250ml
                </button>
                <button type="button" className="btn btn-soft btn-sm tabular" onClick={() => adjustWater(500)}>
                  +500ml
                </button>
              </div>
            </div>
            <div className="track">
              <div
                className="track-fill sky"
                style={{ width: `${Math.min(100, (currentLog.waterMl / state.goals.waterMlGoal) * 100)}%` }}
              />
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
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600 }}>
                <Moon size={15} color="#71717a" /> Sleep
              </span>
              <div style={{ display: 'flex', gap: '0.32rem' }}>
                {[6, 7, 7.5, 8].map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`btn btn-sm tabular ${currentLog.sleepHours === h ? 'btn-white' : 'btn-soft'}`}
                    style={{ paddingInline: '0.58rem' }}
                    onClick={() => updateDay(selectedDate, (log) => ({ ...log, sleepHours: h }))}
                  >
                    {h}h
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Daily Posture Flow */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.35rem' }}>
              <div>
                <h2 className="card-title">Posture Reset</h2>
                <p className="card-sub">
                  8 min daily · {currentLog.checkedPostureIds.length}/{POSTURE_MOVES.length} done
                </p>
              </div>
              {currentLog.postureDone && <span className="chip chip-emerald">Done</span>}
            </div>
            {POSTURE_MOVES.map((m) => (
              <label key={m.id} className="check-label">
                <input
                  type="checkbox"
                  checked={currentLog.checkedPostureIds.includes(m.id)}
                  onChange={() => togglePostureMove(m.id)}
                />
                <div style={{ minInlineSize: 0 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{m.name}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}>{m.prescription}</div>
                </div>
              </label>
            ))}
          </section>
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
              const done = (totalSets > 0 && doneSets >= totalSets) || Boolean(p.cardio && currentLog.cardio?.done);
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
            {currentPlan.warmup && (
              <details style={{ marginTop: '0.65rem', borderTop: '1px solid var(--border)', paddingTop: '0.55rem' }}>
                <summary
                  style={{
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    listStyle: 'none',
                  }}
                >
                  <span>Warm-up note</span>
                  <ChevronDown size={14} />
                </summary>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-soft)', marginTop: 6, lineHeight: 1.45 }}>
                  {currentPlan.warmup.join(' ')}
                </p>
              </details>
            )}
          </section>

          {/* Fixed 6:30–6:50 Walk Card (Mon–Sat only) */}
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

          {/* Exercise List */}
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
                        aria-label={`${ex.name} set ${idx + 1} kg`}
                        value={s.weight}
                        onChange={(e) => updateSetField(ex, idx, 'weight', Number(e.target.value))}
                      />
                      <input
                        className="cell-input tabular"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        aria-label={`${ex.name} set ${idx + 1} reps`}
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
                No gym, no dead hangs, no dips, no extra exercises. Hit your easy morning walk (7,000+ steps), drink 3.5 L water, prep paneer/soya for the week, and sleep 7–8+ hours.
              </p>
            </section>
          )}
        </main>
      )}

      {/* TAB 3: DIET (WITH AI FOOD ESTIMATOR) */}
      {tab === 'diet' && (
        <main className="stack">
          {/* Macro Summary */}
          <section className="card">
            <div className="grid-2">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Calories</span>
                  <strong className="tabular">
                    {totalCalories} / {state.goals.caloriesGoal}
                  </strong>
                </div>
                <div className="track">
                  <div
                    className={`track-fill ${totalCalories > state.goals.caloriesGoal ? 'rose' : 'amber'}`}
                    style={{ width: `${Math.min(100, (totalCalories / state.goals.caloriesGoal) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Protein</span>
                  <strong className="tabular" style={{ color: 'var(--sky)' }}>
                    {totalProtein}g / {state.goals.proteinGoal}g
                  </strong>
                </div>
                <div className="track">
                  <div
                    className="track-fill sky"
                    style={{ width: `${Math.min(100, (totalProtein / state.goals.proteinGoal) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Inline AI Food Estimator (Natural text + Dish Photo) */}
          <section className="ai-bar" aria-label="AI custom food logger">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="micro-label" style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--text)' }}>
                <Sparkles size={13} color="#34d399" /> AI Meal Logger
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingBlock: 2, minBlockSize: 28, fontSize: '0.74rem' }}
                onClick={() => setFoodModalOpen(true)}
              >
                Presets
              </button>
            </div>
            <form onSubmit={handleInlineEstimate} className="stack-sm">
              <textarea
                className="text-input"
                rows={2}
                placeholder='e.g. "Today afternoon at 1:30 I ate 1 bowl salad, 1/2 of 1/4th rotla, odo"'
                value={aiQuery}
                onChange={(e) => {
                  setAiQuery(e.target.value);
                  if (aiError) setAiError(null);
                }}
              />
              {aiPhoto && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '0.4rem',
                  }}
                >
                  <img
                    src={aiPhoto.dataUrl}
                    alt="Uploaded meal"
                    style={{ width: 56, height: 42, objectFit: 'cover', borderRadius: 8 }}
                  />
                  <span style={{ flex: 1, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Dish photo attached
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="Remove photo"
                    onClick={() => setAiPhoto(null)}
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  ref={foodPhotoRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handlePhotoSelect}
                />
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  aria-label="Upload dish photo"
                  onClick={() => foodPhotoRef.current?.click()}
                >
                  <Camera size={15} /> Photo
                </button>
                <button
                  type="submit"
                  className="btn btn-white btn-sm"
                  style={{ flex: 1 }}
                  disabled={aiLoading || (!aiQuery.trim() && !aiPhoto)}
                >
                  {aiLoading ? <span className="spinner" /> : <Sparkles size={14} />}
                  {aiLoading ? 'Analyzing...' : 'Auto-Detect & Estimate'}
                </button>
              </div>
            </form>
            {aiError && <div style={{ fontSize: '0.75rem', color: 'var(--amber)', lineHeight: 1.4 }}>{aiError}</div>}
            {aiPreview && (
              <div
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid rgba(52,211,153,0.32)',
                  borderRadius: 14,
                  padding: '0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="chip chip-emerald">
                    {aiPreview.source === 'ai' ? 'AI Vision' : 'Smart Estimate'}
                  </span>
                  <span className="chip chip-sky tabular">
                    {aiPreview.slot} · {aiPreview.time}
                  </span>
                </div>

                {/* Editable Slot Picker */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.3rem' }}>
                  {(['Breakfast', 'Lunch', 'Snack', 'Dinner'] as MealSlot[]).map((sl) => (
                    <button
                      key={sl}
                      type="button"
                      className={`btn btn-sm ${aiPreview.slot === sl ? 'btn-white' : 'btn-soft'}`}
                      style={{ fontSize: '0.7rem', paddingInline: 4, minBlockSize: 32 }}
                      onClick={() => setAiPreview({ ...aiPreview, slot: sl })}
                    >
                      {sl}
                    </button>
                  ))}
                </div>

                {/* Item-by-item breakdown */}
                {aiPreview.items.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', paddingBlock: '0.45rem' }}>
                    {aiPreview.items.map((it, i) => (
                      <div
                        key={i}
                        style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', paddingBlock: 2 }}
                        className="tabular"
                      >
                        <span style={{ color: 'var(--text)' }}>{it.label}</span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {it.calories} kcal · {it.protein}g P
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid-2">
                  <div className="field">
                    <label>Total kcal</label>
                    <input
                      className="text-input tabular"
                      type="number"
                      inputMode="numeric"
                      value={aiPreview.calories}
                      onChange={(e) => setAiPreview({ ...aiPreview, calories: Number(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="field">
                    <label>Protein (g)</label>
                    <input
                      className="text-input tabular"
                      type="number"
                      inputMode="numeric"
                      value={aiPreview.protein}
                      onChange={(e) => setAiPreview({ ...aiPreview, protein: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-soft)', lineHeight: 1.4 }}>
                  Carbs ~{aiPreview.carbs}g · Fat ~{aiPreview.fat}g. {aiPreview.note}
                </div>
                <div className="grid-2">
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => setAiPreview(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-white btn-sm" onClick={confirmAiPreview}>
                    <Plus size={14} /> Log to {aiPreview.slot}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Logged Custom Meals (grouped by slot & time!) */}
          {currentLog.customFoods.length > 0 && (
            <section className="card">
              <div className="micro-label" style={{ marginBottom: '0.55rem' }}>
                Logged Meals Today
              </div>
              {currentLog.customFoods.map((f) => (
                <div key={f.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: '0.65rem', minInlineSize: 0, flex: 1 }}>
                    {f.photoThumb && (
                      <img
                        src={f.photoThumb}
                        alt={f.name}
                        style={{
                          width: 48,
                          height: 48,
                          objectFit: 'cover',
                          borderRadius: 10,
                          flexShrink: 0,
                          border: '1px solid var(--border)',
                        }}
                      />
                    )}
                    <div style={{ minInlineSize: 0 }}>
                      {(f.slot || f.time) && (
                        <div style={{ display: 'flex', gap: 6, marginBottom: 3, alignItems: 'center' }}>
                          {f.slot && <span className="chip chip-sky" style={{ paddingBlock: 1, fontSize: '0.64rem' }}>{f.slot}</span>}
                          {f.time && <span style={{ fontSize: '0.68rem', color: 'var(--text-soft)' }} className="tabular">{f.time}</span>}
                        </div>
                      )}
                      <div style={{ fontSize: '0.84rem', fontWeight: 600, lineHeight: 1.3 }}>{f.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-soft)', marginTop: 2 }} className="tabular">
                        {f.calories} kcal · <span style={{ color: 'var(--sky)' }}>{f.protein}g P</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Delete ${f.name}`}
                    onClick={() => removeCustomFood(f.id)}
                  >
                    <Trash2 size={15} color="#fb7185" />
                  </button>
                </div>
              ))}
            </section>
          )}

          {/* Core Daily Meal Plan */}
          <div className="micro-label" style={{ marginBottom: '-0.3rem', marginLeft: 2 }}>
            Daily Gujarati Blueprint
          </div>
          {MEAL_TEMPLATES.map((m) => {
            const checked = currentLog.checkedMeals.includes(m.id);
            return (
              <div key={m.id} className={`meal-row ${checked ? 'checked' : ''}`}>
                <button
                  type="button"
                  className={`tick-btn ${checked ? 'checked' : ''}`}
                  aria-label={`Mark ${m.name} eaten`}
                  onClick={() => toggleMeal(m.id)}
                  style={{ flexShrink: 0 }}
                >
                  <Check size={17} />
                </button>
                <div className="meal-main">
                  <div className="meal-meta-line">
                    <span>{m.slot}</span>
                    <span>{m.time}</span>
                  </div>
                  <div className="meal-name">{m.name}</div>
                  <div className="meal-desc">{m.details}</div>
                  <div className="meal-macro-row tabular">
                    <span>{m.calories} kcal</span>
                    <span style={{ color: 'var(--sky)' }}>{m.protein}g protein</span>
                  </div>
                </div>
              </div>
            );
          })}

          <section className="card">
            <div className="micro-label" style={{ marginBottom: '0.3rem' }}>
              Daily Habits
            </div>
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
          </section>
        </main>
      )}

      {/* TAB 4: ANALYTICS */}
      {tab === 'analytics' && (
        <main className="stack">
          {/* Transformation Hero */}
          <section className="card">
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

          {/* Weight Chart + Logger */}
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

          {/* Average Snapshot */}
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

          {/* Steps Chart (Only real days from Jan 1!) */}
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

          {/* Protein Chart */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: '0.35rem' }}>
              <h2 className="card-title">Daily Protein</h2>
              <span className="chip chip-sky tabular">Goal {state.goals.proteinGoal}g</span>
            </div>
            <BarChart
              points={journeyDays.map((d) => ({
                label: d.label,
                value: calcDayNutrition(d.log).protein,
              }))}
              goal={state.goals.proteinGoal}
              color="#38bdf8"
              unit="g"
            />
          </section>

          {/* Consistency Scorecard */}
          <section className="card">
            <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
              Consistency ({analyticsStats.count} {analyticsStats.count === 1 ? 'Day' : 'Days'})
            </h2>
            <div className="grid-2">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Workouts logged:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.workoutsHit}/{analyticsStats.count}
                </strong>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                10k Steps hit:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.stepDaysHit}/{analyticsStats.count}
                </strong>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Protein ≥85%:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.proDaysHit}/{analyticsStats.count}
                </strong>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Water ≥80%:{' '}
                <strong className="tabular" style={{ color: 'var(--text)' }}>
                  {analyticsStats.waterDaysHit}/{analyticsStats.count}
                </strong>
              </div>
            </div>
          </section>

          {/* Waist */}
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

          {/* Strength PRs */}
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

          {/* 2027 Roadmap */}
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

      {/* 4-Tab Native iOS Bottom Navigation */}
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

      <AddFoodModal
        open={foodModalOpen}
        onAdd={addCustomFood}
        onClose={() => setFoodModalOpen(false)}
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
            Clears all logged workouts, steps, meals, weights, and PRs back to a clean Jan 1 start. Export a JSON backup first if needed.
          </p>
          <div className="grid-2">
            <button type="button" className="btn btn-soft" autoFocus onClick={() => resetDialogRef.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                localStorage.removeItem('corecut_app_state_v2');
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
