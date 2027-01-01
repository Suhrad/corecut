export type MealSlot = 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';

export interface EstimatedFoodItem {
  label: string;
  calories: number;
  protein: number;
}

export interface EstimatedFood {
  name: string;
  slot: MealSlot;
  time: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  items: EstimatedFoodItem[];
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

const GEMINI_KEY_STORAGE = 'corecut_gemini_api_key';

export function getSavedGeminiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setSavedGeminiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (!trimmed) localStorage.removeItem(GEMINI_KEY_STORAGE);
    else localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
  } catch {
    // ignore
  }
}

const AI_SYSTEM_PROMPT = `You are a precision Indian & Gujarati vegetarian nutrition AI (expert on Kathiyawadi/Gujarati home dishes: rotla, odo/ringan no odo, bhakri, thepla, undhiyu, sev tameta, dal dhokli, gathiya, khichdi, chaas, etc.).
Analyze the user's text description AND/OR attached food photo.
Extract:
1. Meal slot inferred from words or time ("Breakfast" | "Lunch" | "Snack" | "Dinner")
2. Exact time mentioned (e.g. "1:30 PM") if present, otherwise ""
3. Careful math for fractions like "1/2 of 1/4th" = 1/8 = 0.125
4. Individual item breakdown + rounded totals

Return ONLY valid JSON matching:
{
  "name": "Short clean meal summary",
  "slot": "Breakfast" | "Lunch" | "Snack" | "Dinner",
  "time": "1:30 PM",
  "serving": "Concise total portion summary",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "items": [{ "label": "1/8 Bajra Rotla", "calories": 26, "protein": 1 }],
  "note": "1-sentence assumption note (oil/portion assumption or quick protein tip)"
}
Round all numbers to integers.`;

const FOOD_DB: FoodEntry[] = [
  // Gujarati / Kathiyawadi breads & regional specialties
  { keys: ['bajra rotla', 'bajri rotlo', 'bajri no rotlo', 'jowar rotla', 'makai rotla', 'rotla', 'rotlo'], label: 'Bajra Rotla', unitLabel: 'rotla', cal: 210, p: 5, c: 34, f: 5.5 },
  { keys: ['bhakri', 'bhakhri'], label: 'Bhakri', unitLabel: 'piece', cal: 255, p: 6, c: 36, f: 9 },
  { keys: ['thepla', 'methi thepla'], label: 'Methi Thepla', unitLabel: 'piece', cal: 135, p: 4, c: 19, f: 5 },
  { keys: ['aloo paratha', 'paratha', 'parotha'], label: 'Paratha', unitLabel: 'piece', cal: 230, p: 5, c: 30, f: 10 },
  { keys: ['roti', 'rotli', 'phulka', 'chapati'], label: 'Rotli / Phulka', unitLabel: 'piece', cal: 95, p: 3, c: 17, f: 1.5 },
  { keys: ['puri', 'poori'], label: 'Puri', unitLabel: 'piece', cal: 110, p: 2, c: 12, f: 6 },
  { keys: ['ringan no odo', 'baingan bharta', 'odho', 'odo', 'bharta', 'bhartha'], label: 'Ringan no Odo', unitLabel: 'katori', cal: 145, p: 2.5, c: 13, f: 9, per100g: { cal: 98, p: 1.7, c: 9, f: 6 } },
  { keys: ['undhiyu', 'undhiyo'], label: 'Undhiyu', unitLabel: 'katori', cal: 220, p: 5, c: 20, f: 13, per100g: { cal: 145, p: 3.3, c: 13, f: 8.5 } },
  { keys: ['sev tameta', 'sev tamatar'], label: 'Sev Tameta', unitLabel: 'katori', cal: 195, p: 3.5, c: 17, f: 12 },
  { keys: ['dal dhokli'], label: 'Dal Dhokli', unitLabel: 'bowl', cal: 265, p: 9, c: 42, f: 6.5 },
  { keys: ['pudla', 'chilla', 'cheela', 'besan chilla', 'moong dal chilla'], label: 'Moong/Besan Pudla', unitLabel: 'piece', cal: 145, p: 7, c: 20, f: 4 },
  { keys: ['khichdi', 'khichadi'], label: 'Moong Dal Khichdi', unitLabel: 'katori', cal: 190, p: 7, c: 31, f: 4, per100g: { cal: 115, p: 4, c: 19, f: 2.5 } },
  { keys: ['kadhi'], label: 'Gujarati Kadhi', unitLabel: 'katori', cal: 95, p: 3, c: 11, f: 4 },
  { keys: ['handvo'], label: 'Handvo', unitLabel: 'slice', cal: 195, p: 6, c: 26, f: 7 },
  { keys: ['khaman', 'dhokla', 'locho'], label: 'Dhokla / Khaman', unitLabel: '2 pieces', cal: 130, p: 4, c: 22, f: 3 },
  { keys: ['khandvi', 'patra', 'muthia'], label: 'Khandvi / Patra / Muthia', unitLabel: 'plate', cal: 170, p: 4.5, c: 24, f: 6 },
  { keys: ['fafda'], label: 'Fafda', unitLabel: '30g', cal: 160, p: 4, c: 16, f: 9, per100g: { cal: 530, p: 13, c: 53, f: 30 } },
  { keys: ['gathiya', 'gathia', 'bhavnagari'], label: 'Gathiya', unitLabel: '30g bowl', cal: 165, p: 3, c: 16, f: 10, per100g: { cal: 550, p: 10, c: 53, f: 33 } },
  { keys: ['sev', 'bhujia', 'chevda', 'chivda', 'farsan', 'namkeen', 'mixture'], label: 'Farsan / Sev', unitLabel: '30g', cal: 165, p: 3, c: 15, f: 10, per100g: { cal: 550, p: 10, c: 50, f: 34 } },
  { keys: ['khakhra'], label: 'Khakhra', unitLabel: 'piece', cal: 95, p: 2.5, c: 15, f: 2.5 },
  { keys: ['papad'], label: 'Roasted Papad', unitLabel: 'piece', cal: 35, p: 2, c: 6, f: 0.3 },
  { keys: ['samosa'], label: 'Samosa', unitLabel: 'piece', cal: 260, p: 5, c: 30, f: 13 },
  { keys: ['dabeli', 'vada pav'], label: 'Dabeli / Vada Pav', unitLabel: 'piece', cal: 310, p: 7, c: 45, f: 11 },
  // Dals, kathol & sabji
  { keys: ['dal fry', 'dal tadka', 'toor dal', 'tuvar dal', 'moong dal', 'dal'], label: 'Cooked Dal', unitLabel: 'katori', cal: 165, p: 9, c: 22, f: 4.5, per100g: { cal: 108, p: 6, c: 15, f: 3 } },
  { keys: ['mag', 'moong', 'sprouts', 'fangaavela', 'kathol', 'moth', 'math'], label: 'Moong / Kathol', unitLabel: 'katori', cal: 175, p: 11, c: 25, f: 3, per100g: { cal: 115, p: 7.5, c: 17, f: 2 } },
  { keys: ['roasted chana', 'dalia', 'chana dalia'], label: 'Roasted Chana', unitLabel: '30g', cal: 110, p: 6, c: 18, f: 1.5, per100g: { cal: 365, p: 20, c: 60, f: 5 } },
  { keys: ['kala chana', 'chana', 'chole', 'rajma'], label: 'Chana / Rajma / Chole', unitLabel: 'katori', cal: 195, p: 10, c: 27, f: 5, per100g: { cal: 130, p: 7, c: 18, f: 3 } },
  { keys: ['lasaniya batata', 'ringan batata', 'aloo', 'potato', 'batata'], label: 'Potato Sabji', unitLabel: 'katori', cal: 185, p: 3, c: 26, f: 8, per100g: { cal: 120, p: 2, c: 18, f: 4.5 } },
  { keys: ['sabji', 'shaak', 'sabzi', 'bhindi', 'dudhi', 'tindora', 'cabbage', 'palak', 'veggie'], label: 'Gujarati Sabji', unitLabel: 'katori', cal: 150, p: 2.5, c: 13, f: 9, per100g: { cal: 100, p: 1.8, c: 9, f: 6 } },
  { keys: ['kachumber', 'salad', 'cucumber', 'tomato'], label: 'Salad', unitLabel: 'bowl', cal: 35, p: 1.5, c: 7, f: 0.3 },
  { keys: ['chutney'], label: 'Green Chutney', unitLabel: 'tbsp', cal: 15, p: 0.5, c: 2, f: 0.5 },
  // High-protein staples
  { keys: ['whey', 'protein shake', 'protein powder'], label: 'Whey Protein', unitLabel: 'scoop', cal: 120, p: 24, c: 3, f: 1.5, per100g: { cal: 400, p: 80, c: 10, f: 5 } },
  { keys: ['low fat paneer', 'low-fat paneer'], label: 'Low-Fat Paneer', unitLabel: '100g', cal: 175, p: 20, c: 3, f: 9, per100g: { cal: 175, p: 20, c: 3, f: 9 } },
  { keys: ['paneer tikka'], label: 'Paneer Tikka (dry)', unitLabel: '150g plate', cal: 290, p: 24, c: 8, f: 18, per100g: { cal: 195, p: 16, c: 5, f: 12 } },
  { keys: ['paneer bhurji', 'paneer'], label: 'Paneer', unitLabel: '100g', cal: 255, p: 18, c: 3, f: 19, per100g: { cal: 255, p: 18, c: 3, f: 19 } },
  { keys: ['tofu'], label: 'Tofu', unitLabel: '100g', cal: 110, p: 12, c: 2, f: 6, per100g: { cal: 110, p: 12, c: 2, f: 6 } },
  { keys: ['soya chunks', 'soya', 'soybean', 'nutrela'], label: 'Soya Chunks (dry)', unitLabel: '40g', cal: 140, p: 21, c: 13, f: 0.5, per100g: { cal: 345, p: 52, c: 33, f: 1 } },
  { keys: ['greek yogurt', 'hung curd', 'chakka dahi', 'epigamia'], label: 'Greek Yogurt', unitLabel: '150g', cal: 120, p: 14, c: 6, f: 4, per100g: { cal: 80, p: 9.5, c: 4, f: 2.5 } },
  { keys: ['dahi', 'curd', 'yogurt', 'raita'], label: 'Curd / Dahi', unitLabel: 'katori', cal: 95, p: 5, c: 7, f: 5, per100g: { cal: 63, p: 3.5, c: 4.5, f: 3.5 } },
  { keys: ['buttermilk', 'chaas', 'chhas'], label: 'Jeera Chaas', unitLabel: 'glass', cal: 45, p: 3, c: 4, f: 1.8 },
  { keys: ['lassi'], label: 'Sweet Lassi', unitLabel: 'glass', cal: 210, p: 6, c: 32, f: 6 },
  { keys: ['toned milk', 'skim milk'], label: 'Toned Milk', unitLabel: 'cup', cal: 120, p: 6, c: 10, f: 6, per100g: { cal: 60, p: 3, c: 5, f: 3 } },
  { keys: ['milk', 'doodh'], label: 'Milk', unitLabel: 'cup', cal: 145, p: 6.5, c: 10, f: 8, per100g: { cal: 72, p: 3.2, c: 5, f: 4 } },
  // Grains & drinks
  { keys: ['rice', 'bhaat', 'chawal'], label: 'Cooked Rice', unitLabel: 'katori', cal: 175, p: 3.5, c: 38, f: 0.5, per100g: { cal: 130, p: 2.7, c: 28, f: 0.3 } },
  { keys: ['pulao', 'biryani'], label: 'Veg Pulao', unitLabel: 'plate', cal: 310, p: 7, c: 48, f: 10, per100g: { cal: 155, p: 3.5, c: 24, f: 5 } },
  { keys: ['poha', 'pauva'], label: 'Poha', unitLabel: 'bowl', cal: 230, p: 4, c: 38, f: 7 },
  { keys: ['upma'], label: 'Upma', unitLabel: 'bowl', cal: 240, p: 5, c: 36, f: 8 },
  { keys: ['idli'], label: 'Idli', unitLabel: 'piece', cal: 65, p: 2, c: 13, f: 0.4 },
  { keys: ['dosa'], label: 'Plain Dosa', unitLabel: 'piece', cal: 165, p: 4, c: 28, f: 4 },
  { keys: ['oats'], label: 'Oats (dry)', unitLabel: '40g', cal: 152, p: 5, c: 27, f: 3, per100g: { cal: 380, p: 13, c: 67, f: 7 } },
  { keys: ['bread', 'toast', 'slice'], label: 'Wheat Bread', unitLabel: 'slice', cal: 75, p: 3, c: 14, f: 1 },
  { keys: ['black coffee'], label: 'Black Coffee', unitLabel: 'cup', cal: 5, p: 0, c: 1, f: 0 },
  { keys: ['coffee'], label: 'Milk Coffee', unitLabel: 'cup', cal: 85, p: 3, c: 11, f: 3 },
  { keys: ['chai', 'tea'], label: 'Masala Chai', unitLabel: 'cup', cal: 80, p: 2, c: 12, f: 2.5 },
  { keys: ['biscuit', 'cookie'], label: 'Biscuit', unitLabel: '2 pieces', cal: 95, p: 1.5, c: 14, f: 3.5 },
  { keys: ['banana', 'kela'], label: 'Banana', unitLabel: 'piece', cal: 105, p: 1.3, c: 27, f: 0.4 },
  { keys: ['apple', 'seb'], label: 'Apple', unitLabel: 'piece', cal: 85, p: 0.5, c: 22, f: 0.3 },
  { keys: ['guava', 'amrood', 'jamfal'], label: 'Guava', unitLabel: 'piece', cal: 70, p: 2.5, c: 14, f: 1 },
  { keys: ['orange', 'santra', 'mosambi'], label: 'Orange', unitLabel: 'piece', cal: 65, p: 1.2, c: 16, f: 0.2 },
  { keys: ['papaya'], label: 'Papaya', unitLabel: 'bowl', cal: 60, p: 0.8, c: 15, f: 0.2 },
  { keys: ['mango', 'keri'], label: 'Mango', unitLabel: 'piece', cal: 135, p: 1.5, c: 35, f: 0.6 },
  { keys: ['almond', 'badam'], label: 'Almonds', unitLabel: '5 pieces', cal: 35, p: 1.3, c: 1, f: 3, per100g: { cal: 579, p: 21, c: 22, f: 50 } },
  { keys: ['walnut', 'akhrot'], label: 'Walnuts', unitLabel: '2 halves', cal: 52, p: 1.2, c: 1, f: 5.2, per100g: { cal: 654, p: 15, c: 14, f: 65 } },
  { keys: ['peanut', 'sing', 'moongfali'], label: 'Peanuts', unitLabel: '30g', cal: 170, p: 7.5, c: 5, f: 14, per100g: { cal: 567, p: 25, c: 16, f: 49 } },
  { keys: ['makhan', 'ghee', 'oil', 'butter'], label: 'Ghee / Oil', unitLabel: 'tsp', cal: 45, p: 0, c: 0, f: 5 },
  { keys: ['sugar', 'jaggery', 'gud', 'honey'], label: 'Sugar / Jaggery', unitLabel: 'tsp', cal: 20, p: 0, c: 5, f: 0 },
  { keys: ['shrikhand', 'amras', 'kheer', 'gulab jamun', 'ladoo', 'jalebi', 'peda', 'barfi', 'mithai', 'sweet'], label: 'Indian Sweet', unitLabel: 'serving', cal: 185, p: 3, c: 27, f: 7 },
  { keys: ['pizza'], label: 'Pizza Slice', unitLabel: 'slice', cal: 280, p: 11, c: 34, f: 11 },
  { keys: ['burger'], label: 'Veg Burger', unitLabel: 'piece', cal: 340, p: 9, c: 42, f: 14 },
  { keys: ['ice cream'], label: 'Ice Cream', unitLabel: 'scoop', cal: 180, p: 3, c: 22, f: 9 },
  { keys: ['chocolate'], label: 'Chocolate', unitLabel: '30g', cal: 160, p: 2, c: 18, f: 9, per100g: { cal: 535, p: 7, c: 60, f: 30 } },
];

function wordToFraction(tok: string): number | null {
  const s = tok.toLowerCase().replace(/(?:st|nd|rd|th)$/, '');
  const frac = s.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (frac) {
    const den = Number(frac[2]);
    return den > 0 ? Number(frac[1]) / den : null;
  }
  if (s === 'half' || s === 'adha') return 0.5;
  if (s === 'quarter' || s === 'pao') return 0.25;
  if (s === 'third') return 1 / 3;
  if (s === 'one') return 1;
  if (s === 'two') return 2;
  if (s === 'three') return 3;
  if (s === 'four') return 4;
  return null;
}

function parseQtyBeforeMatch(chunk: string): { qty: number; isGrams: boolean; displayQty: string } {
  const s = chunk.toLowerCase();

  // Grams / ml first (e.g. "100g", "30 gm")
  const gramMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams|ml)\b/);
  if (gramMatch) {
    const v = Number(gramMatch[1]);
    return { qty: v, isGrams: true, displayQty: `${v}g` };
  }

  // Compound fraction-of-fraction! e.g., "1/2 of 1/4th", "half of a quarter"
  const compMatch = s.match(
    /(\d+\/\d+|half|quarter|third|adha|pao)\s+of\s+(?:a\s+|an\s+)?(\d+\/\d+(?:st|nd|rd|th)?|half|quarter|third)/
  );
  if (compMatch) {
    const a = wordToFraction(compMatch[1]);
    const b = wordToFraction(compMatch[2]);
    if (a && b) {
      const prod = a * b;
      const denom = Math.round(1 / prod);
      const disp = Math.abs(1 / denom - prod) < 0.005 ? `1/${denom}` : prod.toFixed(2);
      return { qty: prod, isGrams: false, displayQty: disp };
    }
  }

  // Single fraction (e.g., "1/2", "3/4", "1/4th")
  const fracMatch = s.match(/\b(\d+)\/(\d+)(?:st|nd|rd|th)?\b/);
  if (fracMatch && Number(fracMatch[2]) > 0) {
    const v = Number(fracMatch[1]) / Number(fracMatch[2]);
    return { qty: v, isGrams: false, displayQty: `${fracMatch[1]}/${fracMatch[2]}` };
  }

  if (/\bhalf\b|\badha\b/.test(s)) return { qty: 0.5, isGrams: false, displayQty: '½' };
  if (/\bquarter\b|\bpao\b/.test(s)) return { qty: 0.25, isGrams: false, displayQty: '¼' };
  if (/\bthree\b/.test(s)) return { qty: 3, isGrams: false, displayQty: '3' };
  if (/\btwo\b/.test(s)) return { qty: 2, isGrams: false, displayQty: '2' };
  const numMatch = s.match(/\b(\d+(?:\.\d+)?)\b/);
  if (numMatch) {
    const v = Math.min(20, Math.max(0.1, Number(numMatch[1])));
    return { qty: v, isGrams: false, displayQty: String(v) };
  }
  return { qty: 1, isGrams: false, displayQty: '1' };
}

export function detectMealSlotAndTime(text: string): { slot: MealSlot; time: string; cleanedText: string } {
  const s = text.toLowerCase();
  let slot: MealSlot | null = null;
  let time = '';

  // Detect explicit time like "at 1:30", "1:30 pm", "8:15"
  const timeMatch = s.match(/(?:\bat\s+)?(\d{1,2}):(\d{2})(?:\s*(am|pm))?/i);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const min = timeMatch[2];
    let mer = (timeMatch[3] || '').toUpperCase();
    if (!mer) {
      if (/\bmorning\b|\bbreakfast\b/.test(s)) mer = 'AM';
      else if (/\bafternoon\b|\blunch\b|\bevening\b|\bdinner\b|\bnight\b/.test(s)) mer = 'PM';
      else mer = hour >= 6 && hour <= 11 ? 'AM' : 'PM';
    }
    if (hour > 12) {
      mer = 'PM';
      hour -= 12;
    }
    time = `${hour}:${min} ${mer}`;
  }

  if (/\bbreakfast\b|\bmorning\b|\bnashta\b|\bnasto\b/.test(s)) slot = 'Breakfast';
  else if (/\bafternoon\b|\blunch\b|\bnoon\b|\bbapor\b/.test(s)) slot = 'Lunch';
  else if (/\bdinner\b|\bnight\b|\bratre\b|\bsanj\b/.test(s)) slot = 'Dinner';
  else if (/\bsnack\b|\bevening\b|\bpost[\s-]?gym\b|\bpre[\s-]?gym\b/.test(s)) slot = 'Snack';

  if (!slot && timeMatch) {
    const rawH = Number(timeMatch[1]);
    const isPm = time.endsWith('PM');
    const h24 = isPm && rawH < 12 ? rawH + 12 : !isPm && rawH === 12 ? 0 : rawH;
    if (h24 >= 5 && h24 < 11) slot = 'Breakfast';
    else if (h24 >= 11 && h24 < 16) slot = 'Lunch';
    else if (h24 >= 16 && h24 < 19) slot = 'Snack';
    else slot = 'Dinner';
  }

  if (!slot) {
    const nowH = new Date().getHours();
    if (nowH < 11) slot = 'Breakfast';
    else if (nowH < 16) slot = 'Lunch';
    else if (nowH < 19) slot = 'Snack';
    else slot = 'Dinner';
  }

  if (!time) {
    time = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  // Strip leading conversational preamble before "-" or ":" or "ate this"
  let cleanedText = text;
  const dashSplit = text.split(/\s[-–—:]\s+/);
  if (dashSplit.length >= 2 && /ate|had|eat|morning|breakfast|afternoon|lunch|dinner|night|evening|today/i.test(dashSplit[0])) {
    cleanedText = dashSplit.slice(1).join(', ');
  } else {
    cleanedText = cleanedText.replace(
      /^.*?\b(?:i\s+ate|i\s+had|ate\s+this|had\s+this)\b[\s:–—-]*/i,
      ''
    );
  }

  return { slot, time, cleanedText: cleanedText.trim() || text };
}

export function estimateFoodLocally(rawText: string): EstimatedFood | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const { slot, time, cleanedText } = detectMealSlotAndTime(trimmed);

  const parts = cleanedText
    .split(/(?:,|&|\+|\band\b|\bwith\b|\bplus\b)/i)
    .map((x) => x.trim())
    .filter(Boolean);

  let totalCal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  const items: EstimatedFoodItem[] = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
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

    const { qty, isGrams, displayQty } = parseQtyBeforeMatch(part);
    let itemCal = 0;
    let itemP = 0;
    let itemC = 0;
    let itemF = 0;
    let itemLabel = '';

    if (isGrams) {
      const src = bestEntry.per100g ?? { cal: bestEntry.cal, p: bestEntry.p, c: bestEntry.c, f: bestEntry.f };
      const factor = qty / 100;
      itemCal = src.cal * factor;
      itemP = src.p * factor;
      itemC = src.c * factor;
      itemF = src.f * factor;
      itemLabel = `${displayQty} ${bestEntry.label}`;
    } else {
      const tbspBoost = /\btbsp\b|\btablespoon\b/.test(lower) && bestEntry.unitLabel === 'tsp' ? 3 : 1;
      const mult = qty * tbspBoost;
      itemCal = bestEntry.cal * mult;
      itemP = bestEntry.p * mult;
      itemC = bestEntry.c * mult;
      itemF = bestEntry.f * mult;
      itemLabel = `${displayQty} ${bestEntry.label}`;
    }

    totalCal += itemCal;
    totalP += itemP;
    totalC += itemC;
    totalF += itemF;
    items.push({
      label: itemLabel,
      calories: Math.round(itemCal),
      protein: Math.round(itemP),
    });
  }

  if (items.length === 0) return null;

  const roundedCal = items.reduce((s, it) => s + it.calories, 0);
  const roundedP = items.reduce((s, it) => s + it.protein, 0);
  const note =
    roundedP < 15
      ? `Low protein (${roundedP}g) for this ${slot.toLowerCase()} — consider adding paneer, soya, curd, or whey.`
      : 'Smart Gujarati/Indian estimate — edit any number if portion or oil differed.';

  return {
    name: items.map((i) => i.label).join(' + '),
    slot,
    time,
    serving: `${items.length} item${items.length > 1 ? 's' : ''}`,
    calories: roundedCal,
    protein: roundedP,
    carbs: Math.round(totalC),
    fat: Math.round(totalF),
    items,
    note,
    source: 'local',
  };
}

export async function compressFoodImage(file: File): Promise<{
  base64: string;
  mimeType: string;
  dataUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

function cleanJsonText(raw: string): string {
  return raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
}

export async function testGeminiKey(
  apiKey: string
): Promise<{ ok: boolean; message: string; model?: string }> {
  const key = apiKey.trim();
  if (!key) return { ok: false, message: 'Paste a Gemini API key first.' };
  let lastErr = 'Unknown error contacting Gemini.';
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 8 },
          }),
        }
      );
      if (r.ok) {
        return { ok: true, message: `Connected (${model})`, model };
      }
      const errBody = await r.text();
      try {
        const parsed = JSON.parse(errBody) as { error?: { message?: string } };
        lastErr = `HTTP ${r.status}: ${parsed.error?.message || errBody.slice(0, 120)}`;
      } catch {
        lastErr = `HTTP ${r.status}: ${errBody.slice(0, 120)}`;
      }
      if (r.status === 401 || r.status === 403 || r.status === 400) {
        // Key or auth error — don't bother retrying other models unless 404
        if (!/not found|model/i.test(lastErr)) break;
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : 'Network/CORS error calling Gemini.';
    }
  }
  return { ok: false, message: lastErr };
}

async function callDirectGemini(
  apiKey: string,
  text: string,
  imageBase64?: string,
  mimeType = 'image/jpeg'
): Promise<{ result: EstimatedFood | null; error?: string }> {
  const parts: Record<string, unknown>[] = [
    {
      text:
        text ||
        'Identify every visible Indian/Gujarati dish in this photo, estimate realistic portions, calories, and macros.',
    },
  ];
  if (imageBase64) {
    parts.push({ inline_data: { mime_type: mimeType, data: imageBase64 } });
  }

  let lastErr = 'Gemini returned no response.';
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey.trim(),
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
            contents: [{ parts }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
          }),
        }
      );
      if (!r.ok) {
        const errBody = await r.text();
        try {
          const parsedErr = JSON.parse(errBody) as { error?: { message?: string } };
          lastErr = `Gemini HTTP ${r.status}: ${parsedErr.error?.message || 'Request rejected'}`;
        } catch {
          lastErr = `Gemini HTTP ${r.status}: Request rejected`;
        }
        if (r.status === 404) continue; // Try fallback model
        return { result: null, error: lastErr };
      }

      const data = (await r.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) {
        lastErr = 'Gemini returned an empty answer.';
        continue;
      }
      const parsed = JSON.parse(cleanJsonText(raw)) as Partial<EstimatedFood>;
      if (typeof parsed.calories !== 'number' || !parsed.name) {
        lastErr = 'Gemini response could not be read as meal macros.';
        continue;
      }
      const detected = detectMealSlotAndTime(text);
      return {
        result: {
          name: parsed.name,
          slot: (parsed.slot as MealSlot) || detected.slot,
          time: parsed.time || detected.time,
          serving: parsed.serving || 'AI portion estimate',
          calories: Math.round(parsed.calories),
          protein: Math.round(parsed.protein || 0),
          carbs: Math.round(parsed.carbs || 0),
          fat: Math.round(parsed.fat || 0),
          items: Array.isArray(parsed.items) ? parsed.items : [],
          note: parsed.note || 'Estimated by Gemini Vision AI.',
          source: 'ai',
        },
      };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : 'Network error calling Gemini.';
    }
  }
  return { result: null, error: lastErr };
}

export async function estimateFoodSmart(
  text: string,
  image?: { base64: string; mimeType: string } | null
): Promise<{ result: EstimatedFood | null; needsKeyForPhoto?: boolean; apiError?: string }> {
  const userKey = getSavedGeminiKey().trim();
  let directError: string | undefined;

  // 1. User's own local Gemini API key (never silently swallow errors!)
  if (userKey) {
    const direct = await callDirectGemini(userKey, text, image?.base64, image?.mimeType);
    if (direct.result) return { result: direct.result };
    directError = direct.error;
  }

  // 2. Server endpoint (/api/estimate-food on Vercel with server env vars)
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    const res = await fetch('/api/estimate-food', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        text,
        imageBase64: image?.base64,
        mimeType: image?.mimeType,
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);
    if (res.ok) {
      const data = (await res.json()) as Partial<EstimatedFood> & { fallback?: boolean };
      if (!data.fallback && typeof data.calories === 'number' && data.name) {
        const detected = detectMealSlotAndTime(text);
        return {
          result: {
            name: data.name,
            slot: (data.slot as MealSlot) || detected.slot,
            time: data.time || detected.time,
            serving: data.serving || 'AI portion estimate',
            calories: Math.round(data.calories),
            protein: Math.round(data.protein || 0),
            carbs: Math.round(data.carbs || 0),
            fat: Math.round(data.fat || 0),
            items: Array.isArray(data.items) ? data.items : [],
            note: data.note || 'Estimated by AI nutrition model.',
            source: 'ai',
          },
        };
      }
    }
  } catch {
    // offline or static preview
  }

  // 3. Honest error for photo-only mode: NEVER say "Add a key" if a key IS already saved!
  if (image && !text.trim()) {
    if (userKey && directError) {
      return { result: null, apiError: directError };
    }
    return { result: null, needsKeyForPhoto: true };
  }

  // 4. Instant smart Gujarati/Indian local parser fallback (with optional hint if key failed)
  const local = estimateFoodLocally(text);
  if (local && directError) {
    return { result: local, apiError: directError };
  }
  return { result: local, apiError: directError };
}
