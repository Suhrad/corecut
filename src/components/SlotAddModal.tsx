import { useEffect, useRef, useState } from 'react';
import { Camera, Plus, Sparkles, Trash2, X, Clock, History, BookOpen } from 'lucide-react';
import { MEAL_TEMPLATES, QUICK_FOOD_PRESETS } from '../data/program';
import {
  compressFoodImage,
  estimateFoodSmart,
  type EstimatedFood,
  type MealSlot,
} from '../lib/foodEstimator';
import { attachDialogLightDismissFallback, type FoodLogEntry } from '../lib/storage';

type SheetTab = 'ai' | 'recent' | 'plan' | 'manual';

interface SlotAddModalProps {
  open: boolean;
  initialSlot: MealSlot;
  initialTab?: SheetTab;
  recentFoods: FoodLogEntry[];
  onAddEntries: (entries: FoodLogEntry[]) => void;
  onClose: () => void;
}

const SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];

function slotToTemplateId(slot: MealSlot): string {
  if (slot === 'Breakfast') return 'breakfast';
  if (slot === 'Lunch') return 'lunch';
  if (slot === 'Snack') return 'post-gym';
  return 'dinner';
}

export function SlotAddModal({
  open,
  initialSlot,
  initialTab = 'ai',
  recentFoods,
  onAddEntries,
  onClose,
}: SlotAddModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<SheetTab>(initialTab);
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [query, setQuery] = useState('');
  const [photo, setPhoto] = useState<{ base64: string; mimeType: string; dataUrl: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plate, setPlate] = useState<EstimatedFood | null>(null);

  // Manual tab
  const [mName, setMName] = useState('');
  const [mCal, setMCal] = useState('');
  const [mPro, setMPro] = useState('');
  const [mCarb, setMCarb] = useState('');
  const [mFat, setMFat] = useState('');

  useEffect(() => {
    if (open) {
      setSlot(initialSlot);
      setTab(initialTab);
      setError(null);
    }
  }, [open, initialSlot, initialTab]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const cleanup = attachDialogLightDismissFallback(d);
    if (open) {
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
    return cleanup;
  }, [open]);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const comp = await compressFoodImage(file);
      setPhoto(comp);
      setError(null);
    } catch {
      setError('Could not load photo — try JPG or PNG.');
    }
    e.target.value = '';
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() && !photo) return;
    setLoading(true);
    setError(null);
    const { result, needsKeyForPhoto, apiError } = await estimateFoodSmart(query.trim(), photo);
    setLoading(false);
    if (apiError && !result) {
      setError(`AI Vision error: ${apiError}`);
      return;
    }
    if (needsKeyForPhoto) {
      setError('Photo attached! Add a free Gemini key in Settings for auto dish vision — or type a short hint like "half rotla, odo".');
      return;
    }
    if (!result) {
      setError('Try naming foods like "1 bowl salad, 1/2 of 1/4th rotla, odo".');
      return;
    }
    if (apiError) {
      setError(`Gemini skipped (${apiError}) — showing smart local estimate below.`);
    }
    // Use detected slot only when user opened general add or text explicitly mentioned another slot
    const hasExplicitSlot = /\bbreakfast\b|\bmorning\b|\bafternoon\b|\blunch\b|\bdinner\b|\bnight\b|\bevening\b|\bsnack\b|\bpost[\s-]?gym\b/i.test(
      query
    );
    setPlate({
      ...result,
      slot: hasExplicitSlot ? result.slot : slot,
    });
  };

  const removePlateItem = (idx: number) => {
    if (!plate) return;
    const nextItems = plate.items.filter((_, i) => i !== idx);
    if (nextItems.length === 0) {
      setPlate(null);
      return;
    }
    const cal = nextItems.reduce((s, x) => s + x.calories, 0);
    const pro = nextItems.reduce((s, x) => s + x.protein, 0);
    setPlate({
      ...plate,
      items: nextItems,
      name: nextItems.map((x) => x.label).join(' + '),
      calories: cal,
      protein: pro,
    });
  };

  const commitPlate = () => {
    if (!plate) return;
    const nowId = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const entries: FoodLogEntry[] =
      plate.items.length > 0
        ? plate.items.map((it, i) => {
            const share = plate.calories > 0 ? it.calories / plate.calories : 1 / plate.items.length;
            return {
              id: `${nowId}-${i}`,
              name: it.label,
              slot: plate.slot,
              time: plate.time,
              calories: Math.round(it.calories),
              protein: Math.round(it.protein),
              carbs: Math.round(plate.carbs * share),
              fat: Math.round(plate.fat * share),
              baseCalories: Math.round(it.calories),
              baseProtein: Math.round(it.protein),
              baseCarbs: Math.round(plate.carbs * share),
              baseFat: Math.round(plate.fat * share),
              qtyMultiplier: 1,
              photoThumb: i === 0 ? photo?.dataUrl : undefined,
              source: plate.source,
            };
          })
        : [
            {
              id: nowId,
              name: plate.name,
              slot: plate.slot,
              time: plate.time,
              calories: Math.round(plate.calories),
              protein: Math.round(plate.protein),
              carbs: Math.round(plate.carbs),
              fat: Math.round(plate.fat),
              baseCalories: Math.round(plate.calories),
              baseProtein: Math.round(plate.protein),
              baseCarbs: Math.round(plate.carbs),
              baseFat: Math.round(plate.fat),
              qtyMultiplier: 1,
              photoThumb: photo?.dataUrl,
              source: plate.source,
            },
          ];

    onAddEntries(entries);
    setQuery('');
    setPhoto(null);
    setPlate(null);
    ref.current?.close();
  };

  const addSingleEntry = (entry: Omit<FoodLogEntry, 'id' | 'slot' | 'time'>) => {
    const time = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    onAddEntries([
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot,
        time,
        baseCalories: entry.calories,
        baseProtein: entry.protein,
        baseCarbs: entry.carbs,
        baseFat: entry.fat,
        qtyMultiplier: 1,
      },
    ]);
    ref.current?.close();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    addSingleEntry({
      name: mName.trim(),
      calories: Math.max(0, Math.round(Number(mCal) || 0)),
      protein: Math.max(0, Math.round(Number(mPro) || 0)),
      carbs: Math.max(0, Math.round(Number(mCarb) || 0)),
      fat: Math.max(0, Math.round(Number(mFat) || 0)),
      source: 'manual',
    });
    setMName('');
    setMCal('');
    setMPro('');
    setMCarb('');
    setMFat('');
  };

  const suggestedForSlot = MEAL_TEMPLATES.find((m) => m.id === slotToTemplateId(slot));

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="slot-add-title"
      onClose={onClose}
    >
      <div className="dialog-head">
        <div>
          <h1 id="slot-add-title" style={{ fontSize: '1.02rem', fontWeight: 700 }}>
            Add to {slot === 'Snack' ? 'Post-Gym / Snack' : slot}
          </h1>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-soft)', marginTop: 2 }}>
            Each dish saves as an editable item
          </p>
        </div>
        <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={17} />
        </button>
      </div>

      <div className="dialog-body">
        {/* Segmented Sheet Tabs */}
        <div className="seg-tabs" role="tablist" aria-label="Add food method">
          {(
            [
              { id: 'ai', label: 'AI / Photo', Icon: Sparkles },
              { id: 'recent', label: 'Recent', Icon: History },
              { id: 'plan', label: 'Plan', Icon: BookOpen },
              { id: 'manual', label: 'Manual', Icon: Plus },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`seg-tab ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              <Icon size={13} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* AI / Photo Tab */}
        {tab === 'ai' && (
          <div className="stack-sm">
            <form onSubmit={handleAnalyze} className="stack-sm">
              <textarea
                className="text-input"
                rows={2}
                placeholder='e.g. "1 bowl salad, 1/2 of 1/4th rotla, odo at 1:30"'
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (error) setError(null);
                }}
                autoFocus
              />
              {photo && (
                <div className="photo-pill">
                  <img src={photo.dataUrl} alt="Dish preview" />
                  <span>Photo ready for Vision AI</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="Remove photo"
                    onClick={() => setPhoto(null)}
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handlePhoto}
                />
                <button type="button" className="btn btn-soft btn-sm" onClick={() => photoRef.current?.click()}>
                  <Camera size={15} /> Photo
                </button>
                <button
                  type="submit"
                  className="btn btn-white btn-sm"
                  style={{ flex: 1 }}
                  disabled={loading || (!query.trim() && !photo)}
                >
                  {loading ? <span className="spinner" /> : <Sparkles size={14} />}
                  {loading ? 'Breaking down...' : 'Build Plate'}
                </button>
              </div>
            </form>

            {error && (
              <div style={{ fontSize: '0.75rem', color: 'var(--amber)', lineHeight: 1.4 }}>{error}</div>
            )}

            {/* MacroFactor-inspired "The Plate" Editable Breakdown */}
            {plate && (
              <div className="plate-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="chip chip-emerald">
                    <Sparkles size={11} /> {plate.source === 'ai' ? 'AI Vision' : 'Smart Plate'}
                  </span>
                  <span className="chip chip-sky tabular">
                    <Clock size={11} /> {plate.slot} · {plate.time}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.3rem' }}>
                  {SLOTS.map((sl) => (
                    <button
                      key={sl}
                      type="button"
                      className={`btn btn-sm ${plate.slot === sl ? 'btn-white' : 'btn-soft'}`}
                      style={{ fontSize: '0.68rem', paddingInline: 3, minBlockSize: 32 }}
                      onClick={() => setPlate({ ...plate, slot: sl })}
                    >
                      {sl}
                    </button>
                  ))}
                </div>

                <div className="plate-items">
                  {plate.items.map((it, i) => (
                    <div key={i} className="plate-item-row">
                      <div style={{ minInlineSize: 0 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{it.label}</div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-soft)' }} className="tabular">
                          {it.calories} kcal · <span style={{ color: 'var(--sky)' }}>{it.protein}g P</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={`Remove ${it.label}`}
                        onClick={() => removePlateItem(i)}
                      >
                        <Trash2 size={14} color="#fb7185" />
                      </button>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    paddingTop: 2,
                  }}
                  className="tabular"
                >
                  <span>Total ({plate.items.length} items)</span>
                  <span>
                    {plate.calories} kcal · <span style={{ color: 'var(--sky)' }}>{plate.protein}g P</span>
                  </span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-soft)', lineHeight: 1.4 }}>
                  C ~{plate.carbs}g · F ~{plate.fat}g — {plate.note}
                </div>
                <button type="button" className="btn btn-white btn-full" onClick={commitPlate}>
                  <Plus size={15} /> Save {plate.items.length} Item{plate.items.length > 1 ? 's' : ''} to {plate.slot}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Recent / 1-Tap Re-log Tab */}
        {tab === 'recent' && (
          <div className="stack-sm">
            {recentFoods.length === 0 ? (
              <div className="empty-note">
                Nothing in history yet — anything you log today appears here for 1-tap re-logging tomorrow.
              </div>
            ) : (
              recentFoods.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="preset-btn"
                  onClick={() =>
                    addSingleEntry({
                      name: f.name,
                      calories: f.calories,
                      protein: f.protein,
                      carbs: f.carbs,
                      fat: f.fat,
                      source: 'recent',
                    })
                  }
                >
                  <div style={{ minInlineSize: 0 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{f.name}</div>
                    <div style={{ fontSize: '0.71rem', color: 'var(--text-soft)' }}>Tap to add to {slot}</div>
                  </div>
                  <div className="tabular" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{f.calories} kcal</div>
                    <div style={{ fontSize: '0.71rem', color: 'var(--sky)', fontWeight: 600 }}>{f.protein}g P</div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Suggested Gujarati Plan + Presets Tab */}
        {tab === 'plan' && (
          <div className="stack-sm">
            {suggestedForSlot && (
              <div className="plate-card" style={{ borderColor: 'rgba(56,189,248,0.28)' }}>
                <div className="micro-label" style={{ color: 'var(--sky)' }}>
                  Your Suggested {slot}
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{suggestedForSlot.name}</div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  {suggestedForSlot.details}
                </p>
                <div style={{ fontSize: '0.76rem', fontWeight: 700 }} className="tabular">
                  {suggestedForSlot.calories} kcal ·{' '}
                  <span style={{ color: 'var(--sky)' }}>{suggestedForSlot.protein}g protein</span>
                </div>
                <button
                  type="button"
                  className="btn btn-white btn-sm btn-full"
                  onClick={() =>
                    addSingleEntry({
                      name: suggestedForSlot.name,
                      calories: suggestedForSlot.calories,
                      protein: suggestedForSlot.protein,
                      carbs: Math.round((suggestedForSlot.calories * 0.44) / 4),
                      fat: Math.round((suggestedForSlot.calories * 0.25) / 9),
                      source: 'plan',
                    })
                  }
                >
                  <Plus size={14} /> Log Suggested {slot}
                </button>
              </div>
            )}

            <div className="micro-label" style={{ marginTop: 4 }}>
              Gujarati &amp; Protein Quick Adds
            </div>
            {QUICK_FOOD_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="preset-btn"
                onClick={() =>
                  addSingleEntry({
                    name: `${p.name} (${p.serving})`,
                    calories: p.calories,
                    protein: p.protein,
                    carbs: Math.max(0, Math.round((p.calories - p.protein * 4) * 0.55 / 4)),
                    fat: Math.max(0, Math.round((p.calories - p.protein * 4) * 0.45 / 9)),
                    source: 'plan',
                  })
                }
              >
                <div style={{ minInlineSize: 0 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{p.name}</div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-soft)' }}>{p.serving}</div>
                </div>
                <div className="tabular" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{p.calories} kcal</div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--sky)', fontWeight: 600 }}>{p.protein}g P</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Manual Entry Tab */}
        {tab === 'manual' && (
          <form onSubmit={handleManualSubmit} className="stack-sm">
            <div className="field">
              <label>Food name</label>
              <input
                className="text-input"
                placeholder="e.g. Paneer tikka dry"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                required
              />
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Calories (kcal)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={mCal}
                  onChange={(e) => setMCal(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Protein (g)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={mPro}
                  onChange={(e) => setMPro(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Carbs (g, optional)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={mCarb}
                  onChange={(e) => setMCarb(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Fat (g, optional)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={mFat}
                  onChange={(e) => setMFat(e.target.value)}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-white btn-full">
              <Plus size={15} /> Add to {slot}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
