import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  BodyMetricsLog,
  DailyEntry,
  DailyHistory,
  DatabaseSnapshot,
  FoodItem,
  HabitTask,
  UserProfile,
  WorkoutEntry,
} from '../types/models';
import {
  eraseAllStorageData,
  exportDatabaseSnapshot,
  importDatabaseSnapshot,
  loadAllData,
  loadScalarState,
  requestPersistentStorage,
  saveCollection,
  saveScalarState,
} from '../storage/database';
import {
  createDefaultHabits,
  createDefaultProfile,
  createInitialBodyMetricsLog,
  mergeMissingDefaultFoods,
} from '../storage/seeder';
import { getLogicalDayKey, isDateInTodayWith4AMCutoff } from '../utils/dateCutoff';

export interface ReminderBanner {
  id: string;
  title: string;
  body: string;
}

interface AppStoreContextValue {
  isReady: boolean;
  profile: UserProfile | null;
  foods: FoodItem[];
  metricsLogs: BodyMetricsLog[];
  dailyEntries: DailyEntry[];
  dailyHistories: DailyHistory[];
  workoutEntries: WorkoutEntry[];
  habits: HabitTask[];
  todayEntries: DailyEntry[];
  todayWorkouts: WorkoutEntry[];
  dailySteps: number;
  studyTimerSecondsLeft: number;
  studyTimerRunning: boolean;
  activeReminder: ReminderBanner | null;
  dismissReminder: () => void;

  // Profile & Metrics
  saveProfile: (profile: UserProfile) => Promise<void>;

  // Foods
  addFood: (food: Omit<FoodItem, 'id' | 'orderIndex'>) => Promise<void>;
  updateFood: (food: FoodItem) => Promise<void>;
  deleteFood: (id: string) => Promise<void>;
  reorderFoods: (orderedIds: string[]) => Promise<void>;
  importFoodsBulk: (items: FoodItem[]) => Promise<void>;

  // Daily Entries & Day Reset
  logDailyEntry: (entry: Omit<DailyEntry, 'id' | 'timestamp'>) => Promise<void>;
  deleteDailyEntry: (id: string) => Promise<void>;
  saveAndResetDay: () => Promise<void>;

  // Workouts & Steps
  addWorkout: (name: string, caloriesBurned: number) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;
  setDailyStepsValue: (steps: number) => void;

  // Habits & Study Timer
  toggleHabitCompleted: (id: string) => Promise<void>;
  renameHabit: (id: string, name: string) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  addCustomHabit: () => Promise<void>;
  reorderHabits: (orderedIds: string[]) => Promise<void>;
  updateTimerMinutes: (habitId: string, minutes: number) => Promise<void>;
  toggleStudyTimer: () => void;
  resetTodayHabits: () => Promise<void>;

  // Data Management
  eraseAllData: () => Promise<void>;
  exportBackup: () => Promise<DatabaseSnapshot>;
  importBackup: (snapshot: DatabaseSnapshot) => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isReady, setIsReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [metricsLogs, setMetricsLogs] = useState<BodyMetricsLog[]>([]);
  const [dailyEntries, setDailyEntries] = useState<DailyEntry[]>([]);
  const [dailyHistories, setDailyHistories] = useState<DailyHistory[]>([]);
  const [workoutEntries, setWorkoutEntries] = useState<WorkoutEntry[]>([]);
  const [habits, setHabits] = useState<HabitTask[]>([]);

  const [dailySteps, setDailySteps] = useState<number>(0);
  const [studyTimerSecondsLeft, setStudyTimerSecondsLeft] = useState<number>(1500);
  const [studyTimerRunning, setStudyTimerRunning] = useState<boolean>(false);
  const [activeReminder, setActiveReminder] = useState<ReminderBanner | null>(null);

  // Refs for synchronous access inside timers / visibility listeners
  const habitsRef = useRef<HabitTask[]>(habits);
  habitsRef.current = habits;
  const timerRunningRef = useRef<boolean>(studyTimerRunning);
  timerRunningRef.current = studyTimerRunning;
  const timerSecondsRef = useRef<number>(studyTimerSecondsLeft);
  timerSecondsRef.current = studyTimerSecondsLeft;
  const firedRemindersRef = useRef<Set<string>>(new Set());

  const markTimerHabitCompleted = useCallback(async () => {
    const todayKey = getLogicalDayKey();
    const updated = habitsRef.current.map((h) =>
      h.isTimerType
        ? { ...h, isCompleted: true, lastCompletedDateString: todayKey }
        : h
    );
    habitsRef.current = updated;
    setHabits(updated);
    await saveCollection('habits', updated);
  }, []);

  const syncDayAndTimer = useCallback(async (loadedHabits?: HabitTask[]) => {
    const currentHabits = loadedHabits ?? habitsRef.current;
    const scalar = loadScalarState();
    const todayKey = getLogicalDayKey();

    // Check daily steps 4AM rollover
    if (scalar.lastStepsDate !== todayKey) {
      setDailySteps(0);
      saveScalarState({ dailySteps: 0, lastStepsDate: todayKey });
    } else {
      setDailySteps(scalar.dailySteps);
    }

    // Check habits 4AM rollover
    if (scalar.lastHabitsDate !== todayKey) {
      const timerHabit = currentHabits.find((h) => h.isTimerType);
      const resetSeconds = (timerHabit?.timerMinutes ?? 25) * 60;
      const resetHabits = currentHabits.map((h) => ({
        ...h,
        isCompleted: false,
      }));
      habitsRef.current = resetHabits;
      setHabits(resetHabits);
      setStudyTimerSecondsLeft(resetSeconds);
      setStudyTimerRunning(false);
      timerSecondsRef.current = resetSeconds;
      timerRunningRef.current = false;

      saveScalarState({
        lastHabitsDate: todayKey,
        studyTimerSecondsLeft: resetSeconds,
        studyTimerRunning: false,
        lastTimerActiveDate: Date.now(),
      });
      await saveCollection('habits', resetHabits);
      return;
    }

    // Same logical day: reconcile elapsed study timer if it was running
    if (scalar.studyTimerRunning) {
      const elapsedSec = Math.max(
        0,
        Math.floor((Date.now() - scalar.lastTimerActiveDate) / 1000)
      );
      const remaining = Math.max(0, scalar.studyTimerSecondsLeft - elapsedSec);

      if (remaining <= 0) {
        setStudyTimerSecondsLeft(0);
        setStudyTimerRunning(false);
        timerSecondsRef.current = 0;
        timerRunningRef.current = false;
        saveScalarState({
          studyTimerSecondsLeft: 0,
          studyTimerRunning: false,
          lastTimerActiveDate: Date.now(),
        });
        const updated = currentHabits.map((h) =>
          h.isTimerType
            ? { ...h, isCompleted: true, lastCompletedDateString: todayKey }
            : h
        );
        habitsRef.current = updated;
        setHabits(updated);
        await saveCollection('habits', updated);
      } else {
        setStudyTimerSecondsLeft(remaining);
        setStudyTimerRunning(true);
        timerSecondsRef.current = remaining;
        timerRunningRef.current = true;
        saveScalarState({
          studyTimerSecondsLeft: remaining,
          studyTimerRunning: true,
          lastTimerActiveDate: Date.now(),
        });
      }
    } else {
      setStudyTimerSecondsLeft(scalar.studyTimerSecondsLeft);
      setStudyTimerRunning(false);
      timerSecondsRef.current = scalar.studyTimerSecondsLeft;
      timerRunningRef.current = false;
    }
  }, []);

  // Initial load & seeding
  useEffect(() => {
    let cancelled = false;
    async function init() {
      await requestPersistentStorage();
      const loaded = await loadAllData();
      if (cancelled) return;

      let profiles = loaded.profiles;
      let loadedFoods = loaded.foods;
      let loadedMetrics = loaded.metricsLogs;
      let loadedHabits = loaded.habits;
      const todayKey = getLogicalDayKey();

      if (!loaded.scalarState.hasBeenInitialized) {
        const nowIso = new Date().toISOString();
        if (profiles.length === 0) {
          profiles = [createDefaultProfile()];
          await saveCollection('profiles', profiles);
        }
        if (loadedMetrics.length === 0) {
          loadedMetrics = [createInitialBodyMetricsLog(nowIso)];
          await saveCollection('metricsLogs', loadedMetrics);
        }
        loadedFoods = mergeMissingDefaultFoods(loadedFoods);
        await saveCollection('foods', loadedFoods);

        if (loadedHabits.length === 0) {
          loadedHabits = createDefaultHabits();
          await saveCollection('habits', loadedHabits);
        }

        const timerHabit = loadedHabits.find((h) => h.isTimerType);
        const initialTimerSec = (timerHabit?.timerMinutes ?? 25) * 60;
        saveScalarState({
          hasBeenInitialized: true,
          lastHabitsDate: todayKey,
          lastStepsDate: todayKey,
          dailySteps: 0,
          studyTimerSecondsLeft: initialTimerSec,
          studyTimerRunning: false,
          lastTimerActiveDate: Date.now(),
        });
      }

      // Check URL ?steps=<number> for optional iOS Shortcut integration
      try {
        const params = new URLSearchParams(window.location.search);
        const stepsParam = params.get('steps');
        if (stepsParam !== null) {
          const parsedSteps = Math.max(0, Math.floor(Number(stepsParam)));
          if (Number.isFinite(parsedSteps)) {
            saveScalarState({
              dailySteps: parsedSteps,
              lastStepsDate: todayKey,
            });
            params.delete('steps');
            const qs = params.toString();
            const newUrl =
              window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash;
            window.history.replaceState({}, '', newUrl);
          }
        }
      } catch {
        // ignore URL parsing errors
      }

      if (cancelled) return;

      setProfile(profiles[0] ?? null);
      setFoods(loadedFoods);
      setMetricsLogs(loadedMetrics);
      setDailyEntries(loaded.dailyEntries);
      setDailyHistories(loaded.dailyHistories);
      setWorkoutEntries(loaded.workoutEntries);
      habitsRef.current = loadedHabits;
      setHabits(loadedHabits);

      await syncDayAndTimer(loadedHabits);
      if (!cancelled) setIsReady(true);
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [syncDayAndTimer]);

  // Listen for visibilitychange & window focus for background/reopen resilience
  useEffect(() => {
    if (!isReady) return;
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void syncDayAndTimer();
      }
    };
    const handleFocus = () => {
      void syncDayAndTimer();
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isReady, syncDayAndTimer]);

  // 1-second study timer tick
  useEffect(() => {
    if (!studyTimerRunning) return;
    const interval = window.setInterval(() => {
      const next = Math.max(0, timerSecondsRef.current - 1);
      timerSecondsRef.current = next;
      setStudyTimerSecondsLeft(next);

      if (next <= 0) {
        timerRunningRef.current = false;
        setStudyTimerRunning(false);
        saveScalarState({
          studyTimerSecondsLeft: 0,
          studyTimerRunning: false,
          lastTimerActiveDate: Date.now(),
        });
        void markTimerHabitCompleted();
      } else {
        saveScalarState({
          studyTimerSecondsLeft: next,
          studyTimerRunning: true,
          lastTimerActiveDate: Date.now(),
        });
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [studyTimerRunning, markTimerHabitCompleted]);

  // Derived today entries & workouts using 4:00 AM cutoff
  const todayEntries = useMemo(
    () =>
      dailyEntries
        .filter((e) => isDateInTodayWith4AMCutoff(e.timestamp))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [dailyEntries]
  );

  const todayWorkouts = useMemo(
    () =>
      workoutEntries
        .filter((w) => isDateInTodayWith4AMCutoff(w.timestamp))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [workoutEntries]
  );

  // Smart Reminders scheduler (in-app banner + Web Notification when granted)
  useEffect(() => {
    if (!isReady || !profile?.smartNotificationsEnabled) return;

    const triggerReminder = (key: string, title: string, body: string) => {
      if (firedRemindersRef.current.has(key)) return;
      firedRemindersRef.current.add(key);
      setActiveReminder({ id: key, title, body });
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body });
        }
      } catch {
        // Ignore if Notifications constructor is restricted
      }
    };

    const checkReminders = () => {
      const now = new Date();
      const dayKey = getLogicalDayKey(now);
      const hours = now.getHours();
      const mins = now.getMinutes();

      // Water checks at 09:00, 12:00, 15:00, 18:00, 21:00
      const waterHours = [9, 12, 15, 18, 21];
      for (const h of waterHours) {
        if (hours === h && mins === 0) {
          triggerReminder(
            `water-${dayKey}-${h}`,
            'Hydration Check 💧',
            'Time to drink a glass of water and stay hydrated.'
          );
        }
      }

      // Pre-workout fuel 1 hour before usualWorkoutTime
      if (profile.usualWorkoutTime) {
        const [whStr, wmStr] = profile.usualWorkoutTime.split(':');
        const wh = Number(whStr);
        const wm = Number(wmStr);
        if (Number.isFinite(wh) && Number.isFinite(wm)) {
          const targetTotalMins = ((wh * 60 + wm - 60) + 1440) % 1440;
          const nowTotalMins = hours * 60 + mins;
          if (nowTotalMins === targetTotalMins) {
            triggerReminder(
              `preworkout-${dayKey}`,
              'Pre-Workout Fuel 🍌',
              'Your workout is in 1 hour. Grab some carbs and protein!'
            );
          }
        }
      }

      // 6-hour food logging inactivity reminder
      if (todayEntries.length > 0) {
        const lastLoggedMs = new Date(todayEntries[0].timestamp).getTime();
        const sixHoursMs = 6 * 60 * 60 * 1000;
        if (Date.now() - lastLoggedMs >= sixHoursMs) {
          triggerReminder(
            `eat-${dayKey}-${Math.floor(lastLoggedMs / 60000)}`,
            'Time to Eat! 🍽️',
            'It has been 6 hours since your last logged meal.'
          );
        }
      }
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 60_000);
    return () => window.clearInterval(id);
  }, [isReady, profile, todayEntries]);

  const dismissReminder = useCallback(() => setActiveReminder(null), []);

  // --- Mutations ---
  const saveProfile = useCallback(
    async (updatedProfile: UserProfile) => {
      setProfile(updatedProfile);
      await saveCollection('profiles', [updatedProfile]);

      const newLog: BodyMetricsLog = {
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        weightKg: updatedProfile.weightKg,
        waistCm: updatedProfile.waistCm,
      };
      const nextLogs = [newLog, ...metricsLogs];
      setMetricsLogs(nextLogs);
      await saveCollection('metricsLogs', nextLogs);
    },
    [metricsLogs]
  );

  const addFood = useCallback(
    async (food: Omit<FoodItem, 'id' | 'orderIndex'>) => {
      const maxOrder = foods.reduce((max, f) => Math.max(max, f.orderIndex), -1);
      const newFood: FoodItem = {
        ...food,
        id: crypto.randomUUID(),
        orderIndex: maxOrder + 1,
      };
      const next = [...foods, newFood];
      setFoods(next);
      await saveCollection('foods', next);
    },
    [foods]
  );

  const updateFood = useCallback(
    async (food: FoodItem) => {
      const next = foods.map((f) => (f.id === food.id ? food : f));
      setFoods(next);
      await saveCollection('foods', next);
    },
    [foods]
  );

  const deleteFood = useCallback(
    async (id: string) => {
      const next = foods.filter((f) => f.id !== id);
      setFoods(next);
      await saveCollection('foods', next);
    },
    [foods]
  );

  const reorderFoods = useCallback(
    async (orderedIds: string[]) => {
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      const next = foods.map((f) => {
        const idx = orderMap.get(f.id);
        return idx !== undefined ? { ...f, orderIndex: idx } : f;
      });
      setFoods(next);
      await saveCollection('foods', next);
    },
    [foods]
  );

  const importFoodsBulk = useCallback(
    async (items: FoodItem[]) => {
      const next = [...foods, ...items];
      setFoods(next);
      await saveCollection('foods', next);
    },
    [foods]
  );

  const logDailyEntry = useCallback(
    async (entry: Omit<DailyEntry, 'id' | 'timestamp'>) => {
      const newEntry: DailyEntry = {
        ...entry,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      };
      const next = [newEntry, ...dailyEntries];
      setDailyEntries(next);
      await saveCollection('dailyEntries', next);
    },
    [dailyEntries]
  );

  const deleteDailyEntry = useCallback(
    async (id: string) => {
      const next = dailyEntries.filter((e) => e.id !== id);
      setDailyEntries(next);
      await saveCollection('dailyEntries', next);
    },
    [dailyEntries]
  );

  const saveAndResetDay = useCallback(async () => {
    const todayIds = new Set(todayEntries.map((e) => e.id));
    if (todayEntries.length > 0) {
      const history: DailyHistory = {
        id: crypto.randomUUID(),
        dateSaved: new Date().toISOString(),
        totalCalories: todayEntries.reduce((s, e) => s + e.calories, 0),
        totalProtein: todayEntries.reduce((s, e) => s + e.protein, 0),
        totalCarbs: todayEntries.reduce((s, e) => s + e.carbs, 0),
        totalFat: todayEntries.reduce((s, e) => s + e.fat, 0),
        totalFiber: todayEntries.reduce((s, e) => s + e.fiber, 0),
        containsAdHoc: todayEntries.some((e) => e.isAdHoc),
      };
      const nextHistories = [history, ...dailyHistories];
      setDailyHistories(nextHistories);
      await saveCollection('dailyHistories', nextHistories);

      const remainingEntries = dailyEntries.filter((e) => !todayIds.has(e.id));
      setDailyEntries(remainingEntries);
      await saveCollection('dailyEntries', remainingEntries);
    }

    // Reset all habits and timer
    const timerHabit = habitsRef.current.find((h) => h.isTimerType);
    const resetSeconds = (timerHabit?.timerMinutes ?? 25) * 60;
    const resetHabits = habitsRef.current.map((h) => ({
      ...h,
      isCompleted: false,
    }));
    habitsRef.current = resetHabits;
    setHabits(resetHabits);
    setStudyTimerSecondsLeft(resetSeconds);
    setStudyTimerRunning(false);
    timerSecondsRef.current = resetSeconds;
    timerRunningRef.current = false;

    saveScalarState({
      studyTimerSecondsLeft: resetSeconds,
      studyTimerRunning: false,
      lastTimerActiveDate: Date.now(),
    });
    await saveCollection('habits', resetHabits);
  }, [todayEntries, dailyEntries, dailyHistories]);

  const addWorkout = useCallback(
    async (name: string, caloriesBurned: number) => {
      const entry: WorkoutEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        name: name.trim() || 'Main Workout',
        caloriesBurned,
      };
      const next = [entry, ...workoutEntries];
      setWorkoutEntries(next);
      await saveCollection('workoutEntries', next);
    },
    [workoutEntries]
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      const next = workoutEntries.filter((w) => w.id !== id);
      setWorkoutEntries(next);
      await saveCollection('workoutEntries', next);
    },
    [workoutEntries]
  );

  const setDailyStepsValue = useCallback((steps: number) => {
    const safeSteps = Math.max(0, Math.floor(Number.isFinite(steps) ? steps : 0));
    const todayKey = getLogicalDayKey();
    setDailySteps(safeSteps);
    saveScalarState({
      dailySteps: safeSteps,
      lastStepsDate: todayKey,
    });
  }, []);

  const toggleHabitCompleted = useCallback(async (id: string) => {
    const todayKey = getLogicalDayKey();
    const next = habitsRef.current.map((h) =>
      h.id === id
        ? {
            ...h,
            isCompleted: !h.isCompleted,
            lastCompletedDateString: !h.isCompleted ? todayKey : h.lastCompletedDateString,
          }
        : h
    );
    habitsRef.current = next;
    setHabits(next);
    await saveCollection('habits', next);
  }, []);

  const renameHabit = useCallback(async (id: string, name: string) => {
    const next = habitsRef.current.map((h) => (h.id === id ? { ...h, name } : h));
    habitsRef.current = next;
    setHabits(next);
    await saveCollection('habits', next);
  }, []);

  const deleteHabit = useCallback(async (id: string) => {
    const next = habitsRef.current
      .filter((h) => h.id !== id)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((h, idx) => ({ ...h, orderIndex: idx }));
    habitsRef.current = next;
    setHabits(next);
    await saveCollection('habits', next);
  }, []);

  const addCustomHabit = useCallback(async () => {
    if (habitsRef.current.length >= 8) return;
    const todayKey = getLogicalDayKey();
    const newHabit: HabitTask = {
      id: crypto.randomUUID(),
      name: 'New Habit',
      orderIndex: habitsRef.current.length,
      isCompleted: false,
      lastCompletedDateString: todayKey,
      isTimerType: false,
      timerMinutes: 25,
    };
    const next = [...habitsRef.current, newHabit];
    habitsRef.current = next;
    setHabits(next);
    await saveCollection('habits', next);
  }, []);

  const reorderHabits = useCallback(async (orderedIds: string[]) => {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    const next = habitsRef.current
      .map((h) => ({
        ...h,
        orderIndex: orderMap.get(h.id) ?? h.orderIndex,
      }))
      .sort((a, b) => a.orderIndex - b.orderIndex);
    habitsRef.current = next;
    setHabits(next);
    await saveCollection('habits', next);
  }, []);

  const updateTimerMinutes = useCallback(async (habitId: string, minutes: number) => {
    const safeMins = Math.max(1, Math.min(300, Math.round(minutes)));
    const next = habitsRef.current.map((h) =>
      h.id === habitId ? { ...h, timerMinutes: safeMins } : h
    );
    habitsRef.current = next;
    setHabits(next);
    const newSeconds = safeMins * 60;
    timerSecondsRef.current = newSeconds;
    timerRunningRef.current = false;
    setStudyTimerSecondsLeft(newSeconds);
    setStudyTimerRunning(false);
    saveScalarState({
      studyTimerSecondsLeft: newSeconds,
      studyTimerRunning: false,
      lastTimerActiveDate: Date.now(),
    });
    await saveCollection('habits', next);
  }, []);

  const toggleStudyTimer = useCallback(() => {
    if (timerRunningRef.current) {
      timerRunningRef.current = false;
      setStudyTimerRunning(false);
      saveScalarState({
        studyTimerSecondsLeft: timerSecondsRef.current,
        studyTimerRunning: false,
        lastTimerActiveDate: Date.now(),
      });
    } else {
      let startSec = timerSecondsRef.current;
      if (startSec <= 0) {
        const timerHabit = habitsRef.current.find((h) => h.isTimerType);
        startSec = (timerHabit?.timerMinutes ?? 25) * 60;
        timerSecondsRef.current = startSec;
        setStudyTimerSecondsLeft(startSec);
      }
      timerRunningRef.current = true;
      setStudyTimerRunning(true);
      saveScalarState({
        studyTimerSecondsLeft: startSec,
        studyTimerRunning: true,
        lastTimerActiveDate: Date.now(),
      });
    }
  }, []);

  const resetTodayHabits = useCallback(async () => {
    const timerHabit = habitsRef.current.find((h) => h.isTimerType);
    const resetSeconds = (timerHabit?.timerMinutes ?? 25) * 60;
    const resetHabits = habitsRef.current.map((h) => ({
      ...h,
      isCompleted: false,
    }));
    habitsRef.current = resetHabits;
    setHabits(resetHabits);
    timerSecondsRef.current = resetSeconds;
    timerRunningRef.current = false;
    setStudyTimerSecondsLeft(resetSeconds);
    setStudyTimerRunning(false);
    saveScalarState({
      studyTimerSecondsLeft: resetSeconds,
      studyTimerRunning: false,
      lastTimerActiveDate: Date.now(),
    });
    await saveCollection('habits', resetHabits);
  }, []);

  const eraseAllData = useCallback(async () => {
    await eraseAllStorageData();
    setProfile(null);
    setFoods([]);
    setMetricsLogs([]);
    setDailyEntries([]);
    setDailyHistories([]);
    setWorkoutEntries([]);
    habitsRef.current = [];
    setHabits([]);
    setDailySteps(0);
    setStudyTimerSecondsLeft(1500);
    setStudyTimerRunning(false);
    timerSecondsRef.current = 1500;
    timerRunningRef.current = false;
  }, []);

  const exportBackup = useCallback(async () => {
    return exportDatabaseSnapshot();
  }, []);

  const importBackup = useCallback(
    async (snapshot: DatabaseSnapshot) => {
      await importDatabaseSnapshot(snapshot);
      const loaded = await loadAllData();
      setProfile(loaded.profiles[0] ?? null);
      setFoods(loaded.foods);
      setMetricsLogs(loaded.metricsLogs);
      setDailyEntries(loaded.dailyEntries);
      setDailyHistories(loaded.dailyHistories);
      setWorkoutEntries(loaded.workoutEntries);
      habitsRef.current = loaded.habits;
      setHabits(loaded.habits);
      await syncDayAndTimer(loaded.habits);
    },
    [syncDayAndTimer]
  );

  const value = useMemo<AppStoreContextValue>(
    () => ({
      isReady,
      profile,
      foods,
      metricsLogs,
      dailyEntries,
      dailyHistories,
      workoutEntries,
      habits,
      todayEntries,
      todayWorkouts,
      dailySteps,
      studyTimerSecondsLeft,
      studyTimerRunning,
      activeReminder,
      dismissReminder,
      saveProfile,
      addFood,
      updateFood,
      deleteFood,
      reorderFoods,
      importFoodsBulk,
      logDailyEntry,
      deleteDailyEntry,
      saveAndResetDay,
      addWorkout,
      deleteWorkout,
      setDailyStepsValue,
      toggleHabitCompleted,
      renameHabit,
      deleteHabit,
      addCustomHabit,
      reorderHabits,
      updateTimerMinutes,
      toggleStudyTimer,
      resetTodayHabits,
      eraseAllData,
      exportBackup,
      importBackup,
    }),
    [
      isReady,
      profile,
      foods,
      metricsLogs,
      dailyEntries,
      dailyHistories,
      workoutEntries,
      habits,
      todayEntries,
      todayWorkouts,
      dailySteps,
      studyTimerSecondsLeft,
      studyTimerRunning,
      activeReminder,
      dismissReminder,
      saveProfile,
      addFood,
      updateFood,
      deleteFood,
      reorderFoods,
      importFoodsBulk,
      logDailyEntry,
      deleteDailyEntry,
      saveAndResetDay,
      addWorkout,
      deleteWorkout,
      setDailyStepsValue,
      toggleHabitCompleted,
      renameHabit,
      deleteHabit,
      addCustomHabit,
      reorderHabits,
      updateTimerMinutes,
      toggleStudyTimer,
      resetTodayHabits,
      eraseAllData,
      exportBackup,
      importBackup,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
  );
};

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
