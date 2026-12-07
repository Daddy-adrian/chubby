import type { ActivityLevel, FoodItem, GoalType } from '../types/models';

/**
 * Parses decimal input accepting both '.' and ',' as decimal separators.
 */
export function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * Formats a number without trailing .0 (e.g. 3.0 -> "3", 1.5 -> "1.5", 1.25 -> "1.25").
 */
export function formatCompactNumber(val: number, maxDecimals = 2): string {
  const rounded = Number(val.toFixed(maxDecimals));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Mifflin-St Jeor BMR formula.
 */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  isMale: boolean
): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (isMale ? 5 : -161);
}

export interface RecommendedTargets {
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  targetFiber: number;
}

export function calculateRecommendedTargets(
  weightKg: number,
  heightCm: number,
  age: number,
  isMale: boolean,
  goal: GoalType,
  activityLevel: ActivityLevel
): RecommendedTargets {
  const bmr = calculateBMR(weightKg, heightCm, age, isMale);
  const tdee = bmr * activityLevel;

  let defaultCalories = tdee;
  if (goal === 'Cut') defaultCalories = tdee - 300;
  else if (goal === 'Mass') defaultCalories = tdee + 500;
  const targetCalories = Math.max(defaultCalories, bmr);

  let defaultProtein = weightKg * 1.6;
  if (goal === 'Cut') defaultProtein = weightKg * 1.7;
  else if (goal === 'Mass') defaultProtein = weightKg * 1.5;
  const targetProtein = Math.max(defaultProtein, weightKg * 0.8);

  const targetCarbs = (targetCalories * 0.4) / 4;
  const targetFat = (targetCalories * 0.3) / 9;
  const targetFiber = 25;

  return {
    bmr,
    tdee,
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    targetFiber,
  };
}

/**
 * Decodes escaped Unicode sequences like \u05db into actual characters (e.g. כ).
 */
export function decodeEscapedUnicode(input: string): string {
  return input.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
}

/**
 * Parses CSV text with columns:
 * [0] name, [1] caloriesPer100g, [2] proteinPer100g, [3] fiberPer100g, [4] fatPer100g, [5] carbsPer100g
 */
export function parseFoodsCSV(
  csvText: string,
  startingOrderIndex: number
): FoodItem[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length <= 1) return [];

  const items: FoodItem[] = [];
  // Skip header row (index 0)
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length < 6) continue;

    const rawName = cols[0].trim().replace(/^["']|["']$/g, '').trim();
    const decodedName = decodeEscapedUnicode(rawName).trim();
    if (!decodedName) continue;

    const cleanNum = (s: string) => {
      const unquoted = s.trim().replace(/^["']|["']$/g, '').trim();
      return parseDecimalInput(unquoted) ?? 0;
    };

    const caloriesPer100g = cleanNum(cols[1]);
    const proteinPer100g = cleanNum(cols[2]);
    const fiberPer100g = cleanNum(cols[3]);
    const fatPer100g = cleanNum(cols[4]);
    const carbsPer100g = cleanNum(cols[5]);

    items.push({
      id: crypto.randomUUID(),
      name: decodedName,
      caloriesPer100g,
      proteinPer100g,
      fiberPer100g,
      fatPer100g,
      carbsPer100g,
      unitName: '',
      unitWeight: 100.0,
      dailyGoal: null,
      orderIndex: startingOrderIndex + items.length,
    });
  }

  return items;
}

export function formatTimerMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
