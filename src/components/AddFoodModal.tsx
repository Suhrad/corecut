import { useEffect, useRef, useState } from 'react';
import { Sparkles, Plus, X } from 'lucide-react';
import { QUICK_FOOD_PRESETS, type QuickFoodPreset } from '../data/program';
import { estimateFoodSmart, type EstimatedFood } from '../lib/foodEstimator';
import { attachDialogLightDismissFallback, type CustomFoodItem } from '../lib/storage';

interface AddFoodModalProps {
  open: boolean;
  onAdd: (item: CustomFoodItem) => void;
  onClose: () => void;
}

export function AddFoodModal({ open, onAdd, onClose }: AddFoodModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<EstimatedFood | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const handleEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    const { result, needsKeyForPhoto } = await estimateFoodSmart(query.trim());
    setLoading(false);
    if (needsKeyForPhoto || !result) {
      setError('Could not recognize that dish — try naming items like "1 bowl salad, 1/2 of 1/4th rotla, odo".');
      return;
    }
    setPreview(result);
  };

  const confirmPreview = () => {
    if (!preview) return;
    onAdd({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: preview.name,
      serving: preview.serving,
      calories: Math.max(0, Math.round(preview.calories)),
      protein: Math.max(0, Math.round(preview.protein)),
      carbs: Math.round(preview.carbs),
      fat: Math.round(preview.fat),
      slot: preview.slot,
      time: preview.time,
      items: preview.items,
      source: preview.source,
    });
    setQuery('');
    setPreview(null);
    setError(null);
    ref.current?.close();
  };

  const addPreset = (p: QuickFoodPreset) => {
    onAdd({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: p.name,
      serving: p.serving,
      calories: p.calories,
      protein: p.protein,
      source: 'preset',
    });
    ref.current?.close();
  };

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="food-modal-title"
      onClose={onClose}
    >
      <div className="dialog-head">
        <div>
          <h1 id="food-modal-title" style={{ fontSize: '1rem', fontWeight: 700 }}>
            Add Custom Food
          </h1>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-soft)', marginTop: 2 }}>
            Describe what you ate — auto-estimates kcal &amp; protein
          </p>
        </div>
        <button type="button" className="icon-circle" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={17} />
        </button>
      </div>
      <div className="dialog-body">
        <form onSubmit={handleEstimate} className="stack-sm">
          <div className="field">
            <label htmlFor="ai-food-input">What did you eat?</label>
            <textarea
              id="ai-food-input"
              className="text-input"
              rows={2}
              placeholder="e.g. half bhakri, 30g gathiya and 1 cup milk"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (error) setError(null);
              }}
            />
          </div>
          <button type="submit" className="btn btn-white btn-full" disabled={loading || !query.trim()}>
            {loading ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={15} />}
            {loading ? 'Estimating Macros...' : 'Estimate Calories & Protein'}
          </button>
          {error && (
            <div style={{ fontSize: '0.76rem', color: 'var(--rose)' }}>{error}</div>
          )}
        </form>

        {preview && (
          <div
            className="card"
            style={{ background: 'var(--surface-2)', borderColor: 'rgba(52,211,153,0.35)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: '0.6rem' }}>
              <span className="chip chip-emerald">
                <Sparkles size={11} /> {preview.source === 'ai' ? 'AI Estimated' : 'Smart Estimate'}
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-soft)' }}>Editable</span>
            </div>
            <input
              className="text-input"
              value={preview.name}
              onChange={(e) => setPreview({ ...preview, name: e.target.value })}
              style={{ marginBottom: '0.55rem', fontSize: '0.88rem' }}
              aria-label="Food name"
            />
            <div className="grid-2" style={{ marginBottom: '0.55rem' }}>
              <div className="field">
                <label>Calories (kcal)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={preview.calories}
                  onChange={(e) => setPreview({ ...preview, calories: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field">
                <label>Protein (g)</label>
                <input
                  className="text-input tabular"
                  type="number"
                  inputMode="numeric"
                  value={preview.protein}
                  onChange={(e) => setPreview({ ...preview, protein: Number(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)', marginBottom: '0.7rem', lineHeight: 1.4 }}>
              Carbs ~{preview.carbs}g · Fat ~{preview.fat}g. {preview.note}
            </div>
            <button type="button" className="btn btn-white btn-full" onClick={confirmPreview}>
              <Plus size={15} /> Log to Today
            </button>
          </div>
        )}

        <div>
          <div className="micro-label" style={{ marginBottom: '0.5rem' }}>
            Quick Gujarati Presets
          </div>
          <div className="stack-sm">
            {QUICK_FOOD_PRESETS.map((p) => (
              <button key={p.id} type="button" className="preset-btn" onClick={() => addPreset(p)}>
                <div style={{ minInlineSize: 0 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{p.name}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-soft)' }}>{p.serving}</div>
                </div>
                <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }} className="tabular">
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{p.calories} kcal</div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--sky)' }}>
                    {p.protein}g P
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </dialog>
  );
}
