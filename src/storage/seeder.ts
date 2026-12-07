import type {
  BodyMetricsLog,
  FoodItem,
  HabitTask,
  UserProfile,
} from '../types/models';
import { calculateBMR } from '../utils/numbers';
import { getLogicalDayKey } from '../utils/dateCutoff';

export function createDefaultProfile(): UserProfile {
  const weightKg = 76;
  const heightCm = 172;
  const age = 28;
  const isMale = true;
  const bmr = calculateBMR(weightKg, heightCm, age, isMale); // 1700

  return {
    id: crypto.randomUUID(),
    weightKg,
    heightCm,
    age,
    isMale,
    goal: 'Maintain',
    activityLevel: 1.2,
    smartNotificationsEnabled: false,
    usualWorkoutTime: '20:00',
    waistCm: 87,
    bmr,
    targetCalories: 1800,
    targetProtein: 180,
    targetCarbs: null,
    targetFat: null,
    targetFiber: null,
  };
}

export function createInitialBodyMetricsLog(nowIso: string): BodyMetricsLog {
  return {
    id: crypto.randomUUID(),
    date: nowIso,
    weightKg: 76,
    waistCm: 87,
  };
}

interface RawSeedFood {
  name: string;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
  caloriesPer100g: number;
  unitName: string;
  unitWeight: number;
  dailyGoal: number | null;
}

const RAW_DEFAULT_FOODS: RawSeedFood[] = [
  { name: 'מעדן חלבון', proteinPer100g: 11, carbsPer100g: 6.0, fatPer100g: 1.6, fiberPer100g: 0, caloriesPer100g: 84.0, unitName: 'מעדן', unitWeight: 180, dailyGoal: 0 },
  { name: 'טחינה מלאה', proteinPer100g: 22.0, carbsPer100g: 3.0, fatPer100g: 5.0, fiberPer100g: 15.0, caloriesPer100g: 631.0, unitName: 'כפית', unitWeight: 10, dailyGoal: 0 },
  { name: 'פריכית עם דבש', proteinPer100g: 9.0, carbsPer100g: 81.0, fatPer100g: 0.0, fiberPer100g: 4.0, caloriesPer100g: 362.0, unitName: 'פריכית', unitWeight: 8.0, dailyGoal: 2 },
  { name: ' שיבולת שועל', proteinPer100g: 15.0, carbsPer100g: 61.0, fatPer100g: 6.0, fiberPer100g: 7.0, caloriesPer100g: 370.0, unitName: '100 גרם', unitWeight: 100, dailyGoal: 1 },
  { name: 'ביצה', proteinPer100g: 7.0, carbsPer100g: 0.65, fatPer100g: 6.1, fiberPer100g: 0.0, caloriesPer100g: 90.0, unitName: 'יחידה', unitWeight: 100.0, dailyGoal: 3.0 },
  { name: 'בשר', proteinPer100g: 25.0, carbsPer100g: 0.0, fatPer100g: 8.28, fiberPer100g: 0.0, caloriesPer100g: 150, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 3.0 },
  { name: 'לחם פרו', proteinPer100g: 28.0, carbsPer100g: 13.0, fatPer100g: 3.4, fiberPer100g: 12.3, caloriesPer100g: 220.0, unitName: '100 גרם', unitWeight: 30, dailyGoal: 0 },
  { name: 'עדשים ירוקות ', proteinPer100g: 10.2, carbsPer100g: 20.4, fatPer100g: 0.0, fiberPer100g: 8.0, caloriesPer100g: 130.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 3.0 },
  { name: 'אורז', proteinPer100g: 3.0, carbsPer100g: 26.0, fatPer100g: 0.0, fiberPer100g: 0.0, caloriesPer100g: 120.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 3.0 },
  { name: 'שייק קפה', proteinPer100g: 7.2, carbsPer100g: 2.1, fatPer100g: 0.0, fiberPer100g: 0.0, caloriesPer100g: 37.0, unitName: 'בקבוק', unitWeight: 350, dailyGoal: 0 },
  { name: 'אפונה קפואה', proteinPer100g: 5.7, carbsPer100g: 7.0, fatPer100g: 0.0, fiberPer100g: 5.0, caloriesPer100g: 71.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 0.0 },
  { name: 'אבטיח', proteinPer100g: 0.61, carbsPer100g: 7.55, fatPer100g: 0.15, fiberPer100g: 0.0, caloriesPer100g: 30.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 0.0 },
  { name: 'בטטה', proteinPer100g: 2.0, carbsPer100g: 21.0, fatPer100g: 0.0, fiberPer100g: 3.3, caloriesPer100g: 90.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 0.0 },
  { name: 'בורגול', proteinPer100g: 3.0, carbsPer100g: 18.0, fatPer100g: 0.0, fiberPer100g: 4.5, caloriesPer100g: 85.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 0.0 },
  { name: 'פירות יער קפואים', proteinPer100g: 1.3, carbsPer100g: 5.0, fatPer100g: 0.0, fiberPer100g: 3.8, caloriesPer100g: 45.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 0.0 },
  { name: 'סלט חציל', proteinPer100g: 1.3, carbsPer100g: 3.0, fatPer100g: 12.0, fiberPer100g: 3.8, caloriesPer100g: 130.0, unitName: 'כף גדושה', unitWeight: 30, dailyGoal: 0.0 },
  { name: 'תמר', proteinPer100g: 0, carbsPer100g: 75, fatPer100g: 0.0, fiberPer100g: 6.7, caloriesPer100g: 277.0, unitName: '100 גרם', unitWeight: 17, dailyGoal: 0 },
  { name: 'מיקס אגוזים', proteinPer100g: 21.0, carbsPer100g: 21.0, fatPer100g: 50.0, fiberPer100g: 12.0, caloriesPer100g: 575.0, unitName: '60 גרם', unitWeight: 60, dailyGoal: 1 },
  { name: 'פולי סויה', proteinPer100g: 12.0, carbsPer100g: 10.0, fatPer100g: 5.0, fiberPer100g: 5.0, caloriesPer100g: 130.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'שעועית ירוקה', proteinPer100g: 2.1, carbsPer100g: 7.0, fatPer100g: 0.0, fiberPer100g: 3.0, caloriesPer100g: 34.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'ריקוטה למריחה', proteinPer100g: 6.0, carbsPer100g: 3.0, fatPer100g: 5.0, fiberPer100g: 3.0, caloriesPer100g: 90.0, unitName: 'חבילה', unitWeight: 200.0, dailyGoal: null },
  { name: 'גבינה צהובה', proteinPer100g: 30.0, carbsPer100g: 0.2, fatPer100g: 9.0, fiberPer100g: 0.0, caloriesPer100g: 202.0, unitName: 'פרוסה', unitWeight: 30.0, dailyGoal: 0.0 },
  { name: 'פרי', proteinPer100g: 0.0, carbsPer100g: 25.0, fatPer100g: 0.0, fiberPer100g: 4.0, caloriesPer100g: 100.0, unitName: 'יחידה', unitWeight: 100.0, dailyGoal: null },
  { name: 'אבוקדו', proteinPer100g: 2.0, carbsPer100g: 8.5, fatPer100g: 14.5, fiberPer100g: 6.7, caloriesPer100g: 160.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'חטיף חלבון', proteinPer100g: 20.0, carbsPer100g: 3.0, fatPer100g: 4.5, fiberPer100g: 1.0, caloriesPer100g: 140.0, unitName: 'יחידה', unitWeight: 100.0, dailyGoal: null },
  { name: 'pills', proteinPer100g: 0.0, carbsPer100g: 0.0, fatPer100g: 0.0, fiberPer100g: 0.0, caloriesPer100g: 0.0, unitName: 'pill', unitWeight: 1.0, dailyGoal: 1 },
  { name: 'ירק מכל צבע', proteinPer100g: 0.0, carbsPer100g: 0.0, fatPer100g: 0.0, fiberPer100g: 0.0, caloriesPer100g: 0.0, unitName: 'סלט', unitWeight: 1.0, dailyGoal: null },
  { name: 'צפתית', proteinPer100g: 12.0, carbsPer100g: 6.0, fatPer100g: 5.0, fiberPer100g: 0, caloriesPer100g: 117.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'עדשים כתומות', proteinPer100g: 8.0, carbsPer100g: 20.0, fatPer100g: 0.0, fiberPer100g: 8.0, caloriesPer100g: 120.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: 0.0 },
  { name: 'הרינג', proteinPer100g: 14.0, carbsPer100g: 0.0, fatPer100g: 12.0, fiberPer100g: 0.0, caloriesPer100g: 170.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'פסטרמה', proteinPer100g: 15.0, carbsPer100g: 6.0, fatPer100g: 3.0, fiberPer100g: 0.0, caloriesPer100g: 111.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'סלק מבושל', proteinPer100g: 1.6, carbsPer100g: 10, fatPer100g: 0.0, fiberPer100g: 2, caloriesPer100g: 44, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'חומוס', proteinPer100g: 6.0, carbsPer100g: 14.5, fatPer100g: 2.3, fiberPer100g: 6.2, caloriesPer100g: 110.0, unitName: '100 גרם', unitWeight: 100.0, dailyGoal: null },
  { name: 'טריפל בורגר', proteinPer100g: 38.0, carbsPer100g: 31.0, fatPer100g: 23.5, fiberPer100g: 0.0, caloriesPer100g: 490.0, unitName: 'יחידה', unitWeight: 100.0, dailyGoal: null },
  { name: 'כוס קפה', proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 0, fiberPer100g: 0.0, caloriesPer100g: 80, unitName: 'יחידה', unitWeight: 100, dailyGoal: null },
  { name: 'ציפס', proteinPer100g: 5.0, carbsPer100g: 34.0, fatPer100g: 15.2, fiberPer100g: 0.0, caloriesPer100g: 294.0, unitName: 'יחידה', unitWeight: 100.0, dailyGoal: null },
];

export function mergeMissingDefaultFoods(existingFoods: FoodItem[]): FoodItem[] {
  const existingNames = new Set(existingFoods.map((f) => f.name));
  const result = [...existingFoods];
  let nextIndex = existingFoods.length;

  for (const raw of RAW_DEFAULT_FOODS) {
    if (!existingNames.has(raw.name)) {
      result.push({
        id: crypto.randomUUID(),
        ...raw,
        orderIndex: nextIndex++,
      });
    }
  }
  return result;
}

export function createDefaultHabits(): HabitTask[] {
  const todayKey = getLogicalDayKey();
  return [
    {
      id: crypto.randomUUID(),
      name: 'Strength Workout',
      orderIndex: 0,
      isCompleted: false,
      lastCompletedDateString: todayKey,
      isTimerType: false,
      timerMinutes: 25,
    },
    {
      id: crypto.randomUUID(),
      name: 'Study Time Countdown',
      orderIndex: 1,
      isCompleted: false,
      lastCompletedDateString: todayKey,
      isTimerType: true,
      timerMinutes: 25,
    },
    {
      id: crypto.randomUUID(),
      name: 'Cycle Workout',
      orderIndex: 2,
      isCompleted: false,
      lastCompletedDateString: todayKey,
      isTimerType: false,
      timerMinutes: 25,
    },
    {
      id: crypto.randomUUID(),
      name: 'Work / Dev',
      orderIndex: 3,
      isCompleted: false,
      lastCompletedDateString: todayKey,
      isTimerType: false,
      timerMinutes: 25,
    },
    {
      id: crypto.randomUUID(),
      name: 'Mindfulness Yoga',
      orderIndex: 4,
      isCompleted: false,
      lastCompletedDateString: todayKey,
      isTimerType: false,
      timerMinutes: 25,
    },
  ];
}
