import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { MealSlot } from '../lib/foodEstimator';
import { attachDialogLightDismissFallback, type FoodLogEntry } from '../lib/storage';

interface EditFoodModalProps {
  entry: FoodLogEntry | null;
  onSave: (updated: FoodLogEntry) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];
const MULTS = [0.5, 1, 1.5, 2];

export function EditFoodModal({ entry, onSave, onDelete, onClose }: EditFoodModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<FoodLogEntry | null>(entry);

  useEffect(() => {
    setDraft(entry ? { ...entry } : null);
  }, [entry]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const cleanup = attachDialogLightDismissFallback(d);
    if (entry) {
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
    return cleanup;
  }, [entry]);

  const applyMultiplier = (mult: number) => {
    if (!draft) return;
    const bCal = draft.baseCalories ?? draft.calories / (draft.qtyMultiplier || 1);
    const bPro = draft.baseProtein ?? draft.protein / (draft.qtyMultiplier || 1);
    const bCarb = draft.baseCarbs ?? draft.carbs / (draft.qtyMultiplier || 1);
    const bFat = draft.baseFat ?? draft.fat / (draft.qtyMultiplier || 1);
    setDraft({
      ...draft,
      qtyMultiplier: mult,
      baseCalories: bCal,
      baseProtein: bPro,
      baseCarbs: bCarb,
      baseFat: bFat,
      calories: Math.round(bCal * mult),
      protein: Math.round(bPro * mult),
      carbs: Math.round(bCarb * mult),
      fat: Math.round(bFat * mult),
    });
  };

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="edit-food-title"
      onClose={onClose}
    >
      {draft && (
        <>
          <div className="dialog-head">
            <h1 id="edit-food-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
              Edit Food Item
            </h1>
            <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
              <X size={17} />
            </button>
          </div>
          <div className="dialog-body">
            {draft.photoThumb && (
              <img src={draft.photoThumb} alt={draft.name} className="dialog-img" style={{ aspectRatio: '16 / 9' }} />
            )}

            <div className="field">
              <label>Item name</label>
              <input
                className="text-input"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>

            <div>
              <div className="micro-label" style={{ marginBottom: '0.4rem' }}>
                Portion Size
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.4rem' }}>
                {MULTS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn btn-sm tabular ${(draft.qtyMultiplier ?? 1) === m ? 'btn-white' : 'btn-soft'}`}
                    onClick={() => applyMultiplier(m)}
                  >
                    {m}×
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="micro-label" style={{ marginBottom: '0.4rem' }}>
                Meal Slot
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.35rem' }}>
                {SLOTS.map((sl) => (
                  <button
                    key={sl}
                    type="button"
                    className={`btn btn-sm ${draft.slot === sl ? 'btn-white' : 'btn-soft'}`}
                    style={{ fontSize: '0.7rem', paddingInline: 4 }}
                    onClick={() => setDraft({ ...draft, slot: sl })}
                  >
                    {sl === 'Snack' ? 'Snack' : sl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Calories (kcal)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={draft.calories}
                  onChange={(e) => setDraft({ ...draft, calories: Math.max(0, Number(e.target.value) || 0) })}
                />
              </div>
              <div className="field">
                <label>Protein (g)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={draft.protein}
                  onChange={(e) => setDraft({ ...draft, protein: Math.max(0, Number(e.target.value) || 0) })}
                />
              </div>
              <div className="field">
                <label>Carbs (g)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={draft.carbs}
                  onChange={(e) => setDraft({ ...draft, carbs: Math.max(0, Number(e.target.value) || 0) })}
                />
              </div>
              <div className="field">
                <label>Fat (g)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={draft.fat}
                  onChange={(e) => setDraft({ ...draft, fat: Math.max(0, Number(e.target.value) || 0) })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-danger"
                aria-label="Delete item"
                onClick={() => {
                  onDelete(draft.id);
                  ref.current?.close();
                }}
              >
                <Trash2 size={16} />
              </button>
              <button
                type="button"
                className="btn btn-white"
                style={{ flex: 1 }}
                onClick={() => {
                  onSave(draft);
                  ref.current?.close();
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
