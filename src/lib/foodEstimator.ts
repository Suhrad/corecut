export interface EstimatedFood {
  name: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  note: string;
  source: 'ai' | 'local';
}

interface FoodEntry {
  keys: string[];
  label: string;
  unitLabel: string;
  cal: number;
  p: number;
  c: number;
  f: number;
  per100g?: { cal: number; p: number; c: number; f: number };
}

const FOOD_DB: FoodEntry[] = [
  // Gujarati breads & mains
  { keys: ['bhakri', 'bhakhri'], label: 'Bhakri', unitLabel: 'piece', cal: 255, p: 6, c: 36, f: 9 },
  { keys: ['thepla', 'methi thepla'], label: 'Methi Thepla', unitLabel: 'piece', cal: 135, p: 4, c: 19, f: 5 },
  { keys: ['paratha', 'parotha', 'aloo paratha'], label: 'Paratha', unitLabel: 'piece', cal: 230, p: 5, c: 30, f: 10 },
  { keys: ['roti', 'rotli', 'phulka', 'chapati'], label: 'Rotli / Phulka', unitLabel: 'piece', cal: 95, p: 3, c: 17, f: 1.5 },
  { keys: ['puri', 'poori'], label: 'Puri', unitLabel: 'piece', cal: 110, p: 2, c: 12, f: 6 },
  { keys: ['pudla', 'chilla', 'cheela', 'besan chilla', 'moong dal chilla'], label: 'Moong/Besan Pudla', unitLabel: 'piece', cal: 145, p: 7, c: 20, f: 4 },
  { keys: ['khichdi', 'khichadi'], label: 'Moong Dal Khichdi', unitLabel: 'katori', cal: 190, p: 7, c: 31, f: 4, per100g: { cal: 115, p: 4, c: 19, f: 2.5 } },
  { keys: ['kadhi'], label: 'Gujarati Kadhi', unitLabel: 'katori', cal: 95, p: 3, c: 11, f: 4 },
  { keys: ['handvo'], label: 'Handvo', unitLabel: 'slice', cal: 195, p: 6, c: 26, f: 7 },
  { keys: ['dhokla', 'khaman'], label: 'Dhokla / Khaman', unitLabel: '2 pieces', cal: 130, p: 4, c: 22, f: 3 },
  { keys: ['fafda'], label: 'Fafda', unitLabel: '30g serving', cal: 160, p: 4, c: 16, f: 9, per100g: { cal: 530, p: 13, c: 53, f: 30 } },
  { keys: ['gathiya', 'gathia', 'bhavnagari'], label: 'Gathiya', unitLabel: '30g bowl', cal: 165, p: 3, c: 16, f: 10, per100g: { cal: 550, p: 10, c: 53, f: 33 } },
  { keys: ['sev', 'bhujia', 'chevda', 'chivda', 'farsan', 'namkeen', 'mixture'], label: 'Farsan / Sev', unitLabel: '30g handful', cal: 165, p: 3, c: 15, f: 10, per100g: { cal: 550, p: 10, c: 50, f: 34 } },
  { keys: ['khakhra'], label: 'Khakhra', unitLabel: 'piece', cal: 95, p: 2.5, c: 15, f: 2.5 },
  { keys: ['samosa'], label: 'Samosa', unitLabel: 'piece', cal: 260, p: 5, c: 30, f: 13 },
  { keys: ['dabeli', 'vada pav'], label: 'Dabeli / Vada Pav', unitLabel: 'piece', cal: 310, p: 7, c: 45, f: 11 },
  // Dals, kathol & sabji
  { keys: ['dal', 'toor dal', 'tuvar dal', 'moong dal'], label: 'Cooked Dal', unitLabel: 'katori', cal: 160, p: 9, c: 22, f: 4, per100g: { cal: 105, p: 6, c: 15, f: 2.5 } },
  { keys: ['mag', 'moong', 'sprouts', 'fangaavela', 'kathol', 'moth', 'math'], label: 'Moong / Kathol', unitLabel: 'katori', cal: 175, p: 11, c: 25, f: 3, per100g: { cal: 115, p: 7.5, c: 17, f: 2 } },
  { keys: ['chana', 'kala chana', 'chole', 'rajma'], label: 'Chana / Rajma / Chole', unitLabel: 'katori', cal: 195, p: 10, c: 27, f: 5, per100g: { cal: 130, p: 7, c: 18, f: 3 } },
  { keys: ['roasted chana', 'dalia', 'chana dalia'], label: 'Roasted Chana', unitLabel: '30g', cal: 110, p: 6, c: 18, f: 1.5, per100g: { cal: 365, p: 20, c: 60, f: 5 } },
  { keys: ['sabji', 'shaak', 'sabzi', 'bhindi', 'dudhi', 'tindora', 'cabbage', 'palak', 'veggie', 'veg'], label: 'Gujarati Sabji', unitLabel: 'katori', cal: 150, p: 2.5, c: 13, f: 9, per100g: { cal: 100, p: 1.8, c: 9, f: 6 } },
  { keys: ['aloo', 'potato', 'batata'], label: 'Aloo / Potato Sabji', unitLabel: 'katori', cal: 185, p: 3, c: 26, f: 8, per100g: { cal: 120, p: 2, c: 18, f: 4.5 } },
  { keys: ['salad', 'kachumber', 'cucumber', 'tomato'], label: 'Kachumber Salad', unitLabel: 'bowl', cal: 35, p: 1.5, c: 7, f: 0.3 },
  // High-protein pure veg staples
  { keys: ['whey', 'protein shake', 'protein powder'], label: 'Whey Protein', unitLabel: 'scoop', cal: 120, p: 24, c: 3, f: 1.5, per100g: { cal: 400, p: 80, c: 10, f: 5 } },
  { keys: ['low fat paneer', 'low-fat paneer'], label: 'Low-Fat Paneer', unitLabel: '100g', cal: 175, p: 20, c: 3, f: 9, per100g: { cal: 175, p: 20, c: 3, f: 9 } },
  { keys: ['paneer tikka'], label: 'Paneer Tikka (dry)', unitLabel: '150g plate', cal: 290, p: 24, c: 8, f: 18, per100g: { cal: 195, p: 16, c: 5, f: 12 } },
  { keys: ['paneer bhurji', 'paneer'], label: 'Paneer', unitLabel: '100g', cal: 255, p: 18, c: 3, f: 19, per100g: { cal: 255, p: 18, c: 3, f: 19 } },
  { keys: ['tofu'], label: 'Tofu', unitLabel: '100g', cal: 110, p: 12, c: 2, f: 6, per100g: { cal: 110, p: 12, c: 2, f: 6 } },
  { keys: ['soya', 'soybean', 'soya chunks', 'nutrela'], label: 'Soya Chunks (dry wt.)', unitLabel: '40g', cal: 140, p: 21, c: 13, f: 0.5, per100g: { cal: 345, p: 52, c: 33, f: 1 } },
  { keys: ['greek yogurt', 'hung curd', 'chakka dahi', 'epigamia'], label: 'Greek Yogurt / Hung Curd', unitLabel: '150g', cal: 120, p: 14, c: 6, f: 4, per100g: { cal: 80, p: 9.5, c: 4, f: 2.5 } },
  { keys: ['dahi', 'curd', 'yogurt', 'raita'], label: 'Curd / Dahi', unitLabel: 'katori (150g)', cal: 95, p: 5, c: 7, f: 5, per100g: { cal: 63, p: 3.5, c: 4.5, f: 3.5 } },
  { keys: ['chaas', 'buttermilk', 'chhas'], label: 'Jeera Chaas', unitLabel: 'glass', cal: 45, p: 3, c: 4, f: 1.8 },
  { keys: ['lassi'], label: 'Sweet Lassi', unitLabel: 'glass', cal: 210, p: 6, c: 32, f: 6 },
  { keys: ['toned milk', 'skim milk'], label: 'Toned Milk', unitLabel: 'cup (200ml)', cal: 120, p: 6, c: 10, f: 6, per100g: { cal: 60, p: 3, c: 5, f: 3 } },
  { keys: ['milk', 'doodh'], label: 'Milk', unitLabel: 'cup (200ml)', cal: 145, p: 6.5, c: 10, f: 8, per100g: { cal: 72, p: 3.2, c: 5, f: 4 } },
  // Grains & breakfast
  { keys: ['rice', 'bhaat', 'chawal'], label: 'Cooked Rice', unitLabel: 'katori', cal: 175, p: 3.5, c: 38, f: 0.5, per100g: { cal: 130, p: 2.7, c: 28, f: 0.3 } },
  { keys: ['pulao', 'biryani'], label: 'Veg Pulao / Biryani', unitLabel: 'plate', cal: 310, p: 7, c: 48, f: 10, per100g: { cal: 155, p: 3.5, c: 24, f: 5 } },
  { keys: ['poha', 'pauva'], label: 'Poha', unitLabel: 'bowl', cal: 230, p: 4, c: 38, f: 7 },
  { keys: ['upma'], label: 'Upma', unitLabel: 'bowl', cal: 240, p: 5, c: 36, f: 8 },
  { keys: ['idli'], label: 'Idli', unitLabel: 'piece', cal: 65, p: 2, c: 13, f: 0.4 },
  { keys: ['dosa'], label: 'Plain Dosa', unitLabel: 'piece', cal: 165, p: 4, c: 28, f: 4 },
  { keys: ['oats'], label: 'Oats (dry)', unitLabel: '40g', cal: 152, p: 5, c: 27, f: 3, per100g: { cal: 380, p: 13, c: 67, f: 7 } },
  { keys: ['bread', 'toast', 'slice'], label: 'Wheat Bread', unitLabel: 'slice', cal: 75, p: 3, c: 14, f: 1 },
  // Drinks & snacks
  { keys: ['black coffee'], label: 'Black Coffee', unitLabel: 'cup', cal: 5, p: 0, c: 1, f: 0 },
  { keys: ['coffee'], label: 'Milk Coffee', unitLabel: 'cup', cal: 85, p: 3, c: 11, f: 3 },
  { keys: ['chai', 'tea'], label: 'Masala Chai', unitLabel: 'cup', cal: 80, p: 2, c: 12, f: 2.5 },
  { keys: ['biscuit', 'cookie', 'parle'], label: 'Biscuit', unitLabel: '2 pieces', cal: 95, p: 1.5, c: 14, f: 3.5 },
  { keys: ['banana', 'kela'], label: 'Banana', unitLabel: 'piece', cal: 105, p: 1.3, c: 27, f: 0.4 },
  { keys: ['apple', 'seb'], label: 'Apple', unitLabel: 'piece', cal: 85, p: 0.5, c: 22, f: 0.3 },
  { keys: ['guava', 'amrood', 'jamfal'], label: 'Guava', unitLabel: 'piece', cal: 70, p: 2.5, c: 14, f: 1 },
  { keys: ['orange', 'santra', 'mosambi'], label: 'Orange / Mosambi', unitLabel: 'piece', cal: 65, p: 1.2, c: 16, f: 0.2 },
  { keys: ['papaya'], label: 'Papaya', unitLabel: 'bowl', cal: 60, p: 0.8, c: 15, f: 0.2 },
  { keys: ['mango', 'keri'], label: 'Mango', unitLabel: 'piece', cal: 135, p: 1.5, c: 35, f: 0.6 },
  { keys: ['almond', 'badam'], label: 'Almonds', unitLabel: '5 pieces', cal: 35, p: 1.3, c: 1, f: 3, per100g: { cal: 579, p: 21, c: 22, f: 50 } },
  { keys: ['walnut', 'akhrot'], label: 'Walnuts', unitLabel: '2 halves', cal: 52, p: 1.2, c: 1, f: 5.2, per100g: { cal: 654, p: 15, c: 14, f: 65 } },
  { keys: ['peanut', 'sing', 'moongfali'], label: 'Peanuts', unitLabel: '30g', cal: 170, p: 7.5, c: 5, f: 14, per100g: { cal: 567, p: 25, c: 16, f: 49 } },
  { keys: ['ghee', 'oil', 'butter'], label: 'Ghee / Oil / Butter', unitLabel: 'tsp', cal: 45, p: 0, c: 0, f: 5 },
  { keys: ['sugar', 'jaggery', 'gud', 'honey'], label: 'Sugar / Jaggery', unitLabel: 'tsp', cal: 20, p: 0, c: 5, f: 0 },
  { keys: ['mithai', 'sweet', 'gulab jamun', 'ladoo', 'jalebi', 'peda', 'barfi'], label: 'Indian Sweet / Mithai', unitLabel: 'piece', cal: 170, p: 2, c: 26, f: 6 },
  { keys: ['pizza'], label: 'Pizza Slice', unitLabel: 'slice', cal: 280, p: 11, c: 34, f: 11 },
  { keys: ['burger'], label: 'Veg Burger', unitLabel: 'piece', cal: 340, p: 9, c: 42, f: 14 },
  { keys: ['ice cream'], label: 'Ice Cream', unitLabel: 'scoop', cal: 180, p: 3, c: 22, f: 9 },
  { keys: ['chocolate'], label: 'Chocolate', unitLabel: '30g bar', cal: 160, p: 2, c: 18, f: 9, per100g: { cal: 535, p: 7, c: 60, f: 30 } },
];

function parseQtyBeforeMatch(chunk: string): { qty: number; isGrams: boolean } {
  const s = chunk.toLowerCase();
  const gramMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams|ml)\b/);
  if (gramMatch) return { qty: Number(gramMatch[1]), isGrams: true };
  if (/\bhalf\b|\b1\/2\b|\badha\b/.test(s)) return { qty: 0.5, isGrams: false };
  if (/\bquarter\b|\b1\/4\b/.test(s)) return { qty: 0.25, isGrams: false };
  if (/\bthree\b/.test(s)) return { qty: 3, isGrams: false };
  if (/\btwo\b/.test(s)) return { qty: 2, isGrams: false };
  if (/\bone\b|\ba\b|\ban\b/.test(s)) return { qty: 1, isGrams: false };
  const numMatch = s.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) return { qty: Math.min(20, Math.max(0.25, Number(numMatch[1]))), isGrams: false };
  return { qty: 1, isGrams: false };
}

export function estimateFoodLocally(rawText: string): EstimatedFood | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const parts = cleaned
    .split(/(?:,|&|\+|\band\b|\bwith\b|\bplus\b|\bnal\b)/i)
    .map((x) => x.trim())
    .filter(Boolean);

  let totalCal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  const matchedLabels: string[] = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
    // Pick longest matching key to prefer "low fat paneer" over "paneer", "black coffee" over "coffee"
    let bestEntry: FoodEntry | null = null;
    let bestKeyLen = 0;
    for (const entry of FOOD_DB) {
      for (const k of entry.keys) {
        if (lower.includes(k) && k.length > bestKeyLen) {
          bestEntry = entry;
          bestKeyLen = k.length;
        }
      }
    }
    if (!bestEntry) continue;

    const { qty, isGrams } = parseQtyBeforeMatch(part);
    if (isGrams && bestEntry.per100g) {
      const factor = qty / 100;
      totalCal += bestEntry.per100g.cal * factor;
      totalP += bestEntry.per100g.p * factor;
      totalC += bestEntry.per100g.c * factor;
      totalF += bestEntry.per100g.f * factor;
      matchedLabels.push(`${qty}g ${bestEntry.label}`);
    } else if (isGrams) {
      const factor = qty / 100;
      totalCal += bestEntry.cal * factor;
      totalP += bestEntry.p * factor;
      totalC += bestEntry.c * factor;
      totalF += bestEntry.f * factor;
      matchedLabels.push(`${qty}g ${bestEntry.label}`);
    } else {
      const tbspBoost = /\btbsp\b|\btablespoon\b/.test(lower) && bestEntry.unitLabel === 'tsp' ? 3 : 1;
      const mult = qty * tbspBoost;
      totalCal += bestEntry.cal * mult;
      totalP += bestEntry.p * mult;
      totalC += bestEntry.c * mult;
      totalF += bestEntry.f * mult;
      matchedLabels.push(qty === 1 ? bestEntry.label : `${qty}× ${bestEntry.label}`);
    }
  }

  if (matchedLabels.length === 0) return null;

  return {
    name: matchedLabels.join(' + '),
    serving: 'Estimated portion',
    calories: Math.round(totalCal),
    protein: Math.round(totalP),
    carbs: Math.round(totalC),
    fat: Math.round(totalF),
    note: 'Instant Gujarati/Indian smart estimate — edit numbers if your portion was bigger or oilier.',
    source: 'local',
  };
}

export async function estimateFoodSmart(text: string): Promise<EstimatedFood | null> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch('/api/estimate-food', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as Partial<EstimatedFood> & { fallback?: boolean };
      if (!data.fallback && typeof data.calories === 'number' && data.name) {
        return {
          name: data.name,
          serving: data.serving || 'Custom serving',
          calories: Math.round(data.calories),
          protein: Math.round(data.protein || 0),
          carbs: Math.round(data.carbs || 0),
          fat: Math.round(data.fat || 0),
          note: data.note || 'Estimated by AI nutrition model.',
          source: 'ai',
        };
      }
    }
  } catch {
    // Offline or no API route in local static preview -> fall back seamlessly
  }
  return estimateFoodLocally(text);
}
