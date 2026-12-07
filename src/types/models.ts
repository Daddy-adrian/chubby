export type GoalType = 'Cut' | 'Maintain' | 'Mass';
export type ActivityLevel = 1.2 | 1.375 | 1.55 | 1.725;

export interface UserProfile {
  id: string;
  weightKg: number;
  heightCm: number;
  age: number;
  isMale: boolean;
  goal: GoalType;
  activityLevel: ActivityLevel;
  smartNotificationsEnabled: boolean;
  usualWorkoutTime: string | null; // "HH:mm"
  waistCm: number | null;
  bmr: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number | null;
  targetFat: number | null;
  targetFiber: number | null;
}

export interface FoodItem {
  id: string;
  name: string;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
  caloriesPer100g: number;
  unitName: string;
  unitWeight: number;
  dailyGoal: number | null;
  orderIndex: number;
}

export interface BodyMetricsLog {
  id: string;
  date: string; // ISO timestamp
  weightKg: number;
  waistCm: number | null;
}

export interface DailyEntry {
  id: string;
  timestamp: string; // ISO timestamp
  foodItemId: string | null;
  foodItemName: string | null;
  isAdHoc: boolean;
  adHocName: string;
  consumedGrams: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  calories: number;
}

export interface DailyHistory {
  id: string;
  dateSaved: string; // ISO timestamp
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  containsAdHoc: boolean;
}

export interface WorkoutEntry {
  id: string;
  timestamp: string; // ISO timestamp
  name: string;
  caloriesBurned: number;
}

export interface HabitTask {
  id: string;
  name: string;
  orderIndex: number;
  isCompleted: boolean;
  lastCompletedDateString: string;
  isTimerType: boolean;
  timerMinutes: number;
}

export interface PersistedScalarState {
  lastHabitsDate: string;
  studyTimerSecondsLeft: number;
  studyTimerRunning: boolean;
  lastTimerActiveDate: number;
  dailySteps: number;
  lastStepsDate: string;
  hasBeenInitialized: boolean;
}

export interface DatabaseSnapshot {
  version: number;
  exportedAt: string;
  profiles: UserProfile[];
  foods: FoodItem[];
  metricsLogs: BodyMetricsLog[];
  dailyEntries: DailyEntry[];
  dailyHistories: DailyHistory[];
  workoutEntries: WorkoutEntry[];
  habits: HabitTask[];
  scalarState: PersistedScalarState;
}

export type TabKey = 'dashboard' | 'calculator' | 'foods' | 'habits' | 'profile';
