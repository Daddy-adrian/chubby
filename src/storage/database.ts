import type {
  BodyMetricsLog,
  DailyEntry,
  DailyHistory,
  DatabaseSnapshot,
  FoodItem,
  HabitTask,
  PersistedScalarState,
  UserProfile,
  WorkoutEntry,
} from '../types/models';
import { getLogicalDayKey } from '../utils/dateCutoff';

const DB_NAME = 'MacroTrackerDB';
const DB_VERSION = 1;

export type StoreName =
  | 'profiles'
  | 'foods'
  | 'metricsLogs'
  | 'dailyEntries'
  | 'dailyHistories'
  | 'workoutEntries'
  | 'habits';

const ALL_STORES: StoreName[] = [
  'profiles',
  'foods',
  'metricsLogs',
  'dailyEntries',
  'dailyHistories',
  'workoutEntries',
  'habits',
];

const LS_PREFIX = 'macrotracker_';

const SCALAR_KEYS = {
  lastHabitsDate: `${LS_PREFIX}lastHabitsDate`,
  studyTimerSecondsLeft: `${LS_PREFIX}studyTimerSecondsLeft`,
  studyTimerRunning: `${LS_PREFIX}studyTimerRunning`,
  lastTimerActiveDate: `${LS_PREFIX}lastTimerActiveDate`,
  dailySteps: `${LS_PREFIX}dailySteps`,
  lastStepsDate: `${LS_PREFIX}lastStepsDate`,
  hasBeenInitialized: `${LS_PREFIX}hasBeenInitialized`,
} as const;

function lsCollectionKey(store: StoreName): string {
  return `${LS_PREFIX}col_${store}`;
}

export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore storage persistence errors on unsupported browsers
  }
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const storeName of ALL_STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function readLocalCollection<T>(store: StoreName): T[] | null {
  try {
    const raw = localStorage.getItem(lsCollectionKey(store));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function writeLocalCollection<T>(store: StoreName, items: T[]): void {
  try {
    localStorage.setItem(lsCollectionKey(store), JSON.stringify(items));
  } catch {
    // Ignore quota errors; IDB will still persist
  }
}

export async function loadCollection<T extends { id: string }>(
  store: StoreName
): Promise<T[]> {
  const db = await openIDB();
  if (db) {
    try {
      const items = await new Promise<T[]>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result as T[]);
        req.onerror = () => reject(req.error);
      });
      if (items.length > 0) {
        writeLocalCollection(store, items);
        return items;
      }
      // If IDB is empty, check localStorage fallback (e.g. if IDB was cleared or first mirror)
      const fallback = readLocalCollection<T>(store);
      if (fallback && fallback.length > 0) {
        await saveCollection(store, fallback);
        return fallback;
      }
      return [];
    } catch {
      return readLocalCollection<T>(store) ?? [];
    }
  }
  return readLocalCollection<T>(store) ?? [];
}

export async function saveCollection<T extends { id: string }>(
  store: StoreName,
  items: T[]
): Promise<void> {
  // Always mirror synchronously to localStorage first so abrupt tab kills on iOS never lose writes
  writeLocalCollection(store, items);

  const db = await openIDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      const objStore = tx.objectStore(store);
      objStore.clear();
      for (const item of items) {
        objStore.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadScalarState(): PersistedScalarState {
  const todayKey = getLogicalDayKey();
  const readStr = (k: string, fallback: string) => {
    try {
      return localStorage.getItem(k) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const readNum = (k: string, fallback: number) => {
    const raw = readStr(k, '');
    const n = Number(raw);
    return raw !== '' && Number.isFinite(n) ? n : fallback;
  };
  const readBool = (k: string, fallback: boolean) => {
    const raw = readStr(k, '');
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  };

  let dailySteps = readNum(SCALAR_KEYS.dailySteps, 0);
  let lastStepsDate = readStr(SCALAR_KEYS.lastStepsDate, todayKey);
  if (lastStepsDate !== todayKey) {
    dailySteps = 0;
    lastStepsDate = todayKey;
    try {
      localStorage.setItem(SCALAR_KEYS.dailySteps, '0');
      localStorage.setItem(SCALAR_KEYS.lastStepsDate, todayKey);
    } catch {
      // ignore
    }
  }

  return {
    lastHabitsDate: readStr(SCALAR_KEYS.lastHabitsDate, todayKey),
    studyTimerSecondsLeft: readNum(SCALAR_KEYS.studyTimerSecondsLeft, 1500),
    studyTimerRunning: readBool(SCALAR_KEYS.studyTimerRunning, false),
    lastTimerActiveDate: readNum(SCALAR_KEYS.lastTimerActiveDate, Date.now()),
    dailySteps,
    lastStepsDate,
    hasBeenInitialized: readBool(SCALAR_KEYS.hasBeenInitialized, false),
  };
}

export function saveScalarState(partial: Partial<PersistedScalarState>): void {
  try {
    if (partial.lastHabitsDate !== undefined) {
      localStorage.setItem(SCALAR_KEYS.lastHabitsDate, partial.lastHabitsDate);
    }
    if (partial.studyTimerSecondsLeft !== undefined) {
      localStorage.setItem(
        SCALAR_KEYS.studyTimerSecondsLeft,
        String(partial.studyTimerSecondsLeft)
      );
    }
    if (partial.studyTimerRunning !== undefined) {
      localStorage.setItem(
        SCALAR_KEYS.studyTimerRunning,
        String(partial.studyTimerRunning)
      );
    }
    if (partial.lastTimerActiveDate !== undefined) {
      localStorage.setItem(
        SCALAR_KEYS.lastTimerActiveDate,
        String(partial.lastTimerActiveDate)
      );
    }
    if (partial.dailySteps !== undefined) {
      localStorage.setItem(SCALAR_KEYS.dailySteps, String(partial.dailySteps));
    }
    if (partial.lastStepsDate !== undefined) {
      localStorage.setItem(SCALAR_KEYS.lastStepsDate, partial.lastStepsDate);
    }
    if (partial.hasBeenInitialized !== undefined) {
      localStorage.setItem(
        SCALAR_KEYS.hasBeenInitialized,
        String(partial.hasBeenInitialized)
      );
    }
  } catch {
    // ignore storage errors
  }
}

export async function loadAllData(): Promise<{
  profiles: UserProfile[];
  foods: FoodItem[];
  metricsLogs: BodyMetricsLog[];
  dailyEntries: DailyEntry[];
  dailyHistories: DailyHistory[];
  workoutEntries: WorkoutEntry[];
  habits: HabitTask[];
  scalarState: PersistedScalarState;
}> {
  const [
    profiles,
    foods,
    metricsLogs,
    dailyEntries,
    dailyHistories,
    workoutEntries,
    habits,
  ] = await Promise.all([
    loadCollection<UserProfile>('profiles'),
    loadCollection<FoodItem>('foods'),
    loadCollection<BodyMetricsLog>('metricsLogs'),
    loadCollection<DailyEntry>('dailyEntries'),
    loadCollection<DailyHistory>('dailyHistories'),
    loadCollection<WorkoutEntry>('workoutEntries'),
    loadCollection<HabitTask>('habits'),
  ]);

  const scalarState = loadScalarState();

  return {
    profiles,
    foods,
    metricsLogs,
    dailyEntries,
    dailyHistories,
    workoutEntries,
    habits,
    scalarState,
  };
}

export async function eraseAllStorageData(): Promise<void> {
  await Promise.all(ALL_STORES.map((store) => saveCollection(store, [])));
  const todayKey = getLogicalDayKey();
  saveScalarState({
    lastHabitsDate: todayKey,
    studyTimerSecondsLeft: 1500,
    studyTimerRunning: false,
    lastTimerActiveDate: Date.now(),
    dailySteps: 0,
    lastStepsDate: todayKey,
    // Keep hasBeenInitialized = true so reloading after Erase All Data stays in SetupView
    hasBeenInitialized: true,
  });
}

export async function exportDatabaseSnapshot(): Promise<DatabaseSnapshot> {
  const all = await loadAllData();
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...all,
  };
}

export async function importDatabaseSnapshot(
  snapshot: DatabaseSnapshot
): Promise<void> {
  if (!snapshot || typeof snapshot !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  await Promise.all([
    saveCollection('profiles', Array.isArray(snapshot.profiles) ? snapshot.profiles : []),
    saveCollection('foods', Array.isArray(snapshot.foods) ? snapshot.foods : []),
    saveCollection(
      'metricsLogs',
      Array.isArray(snapshot.metricsLogs) ? snapshot.metricsLogs : []
    ),
    saveCollection(
      'dailyEntries',
      Array.isArray(snapshot.dailyEntries) ? snapshot.dailyEntries : []
    ),
    saveCollection(
      'dailyHistories',
      Array.isArray(snapshot.dailyHistories) ? snapshot.dailyHistories : []
    ),
    saveCollection(
      'workoutEntries',
      Array.isArray(snapshot.workoutEntries) ? snapshot.workoutEntries : []
    ),
    saveCollection('habits', Array.isArray(snapshot.habits) ? snapshot.habits : []),
  ]);

  if (snapshot.scalarState) {
    saveScalarState({
      ...snapshot.scalarState,
      hasBeenInitialized: true,
    });
  } else {
    saveScalarState({ hasBeenInitialized: true });
  }
}
