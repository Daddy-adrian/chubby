import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Plus,
  X,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { TopBar } from '../components/TopBar';
import { ProgressBar } from '../components/ProgressBar';
import type { FoodItem } from '../types/models';
import { formatCompactNumber, parseDecimalInput } from '../utils/numbers';

interface GoalRowProps {
  food: FoodItem;
  consumedUnits: number;
  isReordering: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onLogUnits: (food: FoodItem, units: number) => void;
}

const GoalTrackerRow: React.FC<GoalRowProps> = ({
  food,
  consumedUnits,
  isReordering,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onLogUnits,
}) => {
  const [unitInput, setUnitInput] = useState('1');

  const handleAdd = () => {
    const parsed = parseDecimalInput(unitInput);
    if (parsed === null || parsed <= 0) return;
    onLogUnits(food, parsed);
    setUnitInput('1');
  };

  return (
    <div className="compact-row-card flex items-center justify-between gap-2 px-3 py-2.5">
      {isReordering && (
        <div className="flex items-center gap-1 pr-1" style={{ color: '#6c7a89' }}>
          <GripVertical className="h-4 w-4 shrink-0 opacity-60" />
          <div className="flex flex-col">
            <button
              type="button"
              onClick={onMoveUp}
              disabled={!canMoveUp}
              aria-label={`Move ${food.name} up`}
              className="rounded p-0.5 disabled:opacity-25"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={!canMoveDown}
              aria-label={`Move ${food.name} down`}
              className="rounded p-0.5 disabled:opacity-25"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p
          dir="auto"
          className="truncate text-[14px] font-semibold"
          style={{ color: '#2b2d42' }}
        >
          {food.name}: {formatCompactNumber(consumedUnits)} /{' '}
          {formatCompactNumber(food.dailyGoal ?? 0)} {food.unitName}
        </p>
      </div>

      {!isReordering && (
        <div className="flex shrink-0 items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={unitInput}
            onChange={(e) => setUnitInput(e.target.value)}
            aria-label={`Units for ${food.name}`}
            className="ios-input text-center"
            style={{
              width: '54px',
              padding: '5px 6px',
              borderRadius: '10px',
            }}
          />
          <button
            type="button"
            onClick={handleAdd}
            aria-label={`Log ${food.name}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-xs transition-transform active:scale-95"
            style={{ backgroundColor: '#76c893' }}
          >
            <Plus className="h-5 w-5" strokeWidth={2.6} />
          </button>
        </div>
      )}
    </div>
  );
};

export const DashboardView: React.FC = () => {
  const {
    profile,
    foods,
    todayEntries,
    logDailyEntry,
    deleteDailyEntry,
    saveAndResetDay,
    reorderFoods,
  } = useAppStore();

  const [isReordering, setIsReordering] = useState(false);
  const [selectedFoodId, setSelectedFoodId] = useState('');
  const [quantityInput, setQuantityInput] = useState('100');

  const [isAdHocOpen, setIsAdHocOpen] = useState(false);
  const [adHocName, setAdHocName] = useState('');
  const [adHocCalories, setAdHocCalories] = useState('');
  const [adHocProtein, setAdHocProtein] = useState('');
  const [resetToast, setResetToast] = useState<string | null>(null);

  const totals = useMemo(() => {
    return todayEntries.reduce(
      (acc, e) => ({
        calories: acc.calories + e.calories,
        protein: acc.protein + e.protein,
        carbs: acc.carbs + e.carbs,
        fat: acc.fat + e.fat,
        fiber: acc.fiber + e.fiber,
        hasAdHoc: acc.hasAdHoc || e.isAdHoc,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, hasAdHoc: false }
    );
  }, [todayEntries]);

  const targetCalories = profile?.targetCalories ?? 1800;
  const targetProtein = profile?.targetProtein ?? 180;
  const targetCarbs = profile?.targetCarbs ?? (targetCalories * 0.4) / 4;
  const targetFat = profile?.targetFat ?? (targetCalories * 0.3) / 9;
  const targetFiber = profile?.targetFiber ?? 25;

  const unitsConsumedMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const food of foods) {
      const grams = todayEntries
        .filter((e) => !e.isAdHoc && e.foodItemName === food.name)
        .reduce((sum, e) => sum + e.consumedGrams, 0);
      const units = grams / Math.max(1.0, food.unitWeight);
      map.set(food.id, units);
    }
    return map;
  }, [foods, todayEntries]);

  const activeGoalFoods = useMemo(() => {
    return foods
      .filter((f) => {
        if (f.dailyGoal === null || f.dailyGoal <= 0) return false;
        const consumed = unitsConsumedMap.get(f.id) ?? 0;
        return consumed < f.dailyGoal;
      })
      .sort((a, b) => {
        if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
        const aSpecial = a.name === 'Omega 3 & Creatine' ? 1 : 0;
        const bSpecial = b.name === 'Omega 3 & Creatine' ? 1 : 0;
        if (aSpecial !== bSpecial) return aSpecial - bSpecial;
        return a.name.localeCompare(b.name);
      });
  }, [foods, unitsConsumedMap]);

  const sortedFoodsByName = useMemo(
    () => [...foods].sort((a, b) => a.name.localeCompare(b.name)),
    [foods]
  );

  const selectedFood = useMemo(
    () => foods.find((f) => f.id === selectedFoodId) ?? null,
    [foods, selectedFoodId]
  );

  const handleSelectFood = (id: string) => {
    setSelectedFoodId(id);
    const found = foods.find((f) => f.id === id);
    if (found) {
      setQuantityInput(found.unitName.trim() === '' ? '100' : '1');
    }
  };

  const handleLogGoalUnits = async (food: FoodItem, units: number) => {
    const totalGrams = units * Math.max(1.0, food.unitWeight);
    const mult = totalGrams / 100;
    await logDailyEntry({
      foodItemId: food.id,
      foodItemName: food.name,
      isAdHoc: false,
      adHocName: '',
      consumedGrams: totalGrams,
      protein: food.proteinPer100g * mult,
      carbs: food.carbsPer100g * mult,
      fat: food.fatPer100g * mult,
      fiber: food.fiberPer100g * mult,
      calories: food.caloriesPer100g * mult,
    });
  };

  const handleLogSelectedFood = async () => {
    if (!selectedFood) return;
    const val = parseDecimalInput(quantityInput);
    if (val === null || val <= 0) return;
    const hasUnit = selectedFood.unitName.trim().length > 0;
    const totalGrams = hasUnit
      ? val * Math.max(1.0, selectedFood.unitWeight)
      : val;
    const mult = totalGrams / 100;
    await logDailyEntry({
      foodItemId: selectedFood.id,
      foodItemName: selectedFood.name,
      isAdHoc: false,
      adHocName: '',
      consumedGrams: totalGrams,
      protein: selectedFood.proteinPer100g * mult,
      carbs: selectedFood.carbsPer100g * mult,
      fat: selectedFood.fatPer100g * mult,
      fiber: selectedFood.fiberPer100g * mult,
      calories: selectedFood.caloriesPer100g * mult,
    });
    setSelectedFoodId('');
    setQuantityInput('100');
  };

  const handleLogAdHoc = async () => {
    const name = adHocName.trim();
    const cal = parseDecimalInput(adHocCalories);
    const prot = parseDecimalInput(adHocProtein) ?? 0;
    if (!name || cal === null) return;

    await logDailyEntry({
      foodItemId: null,
      foodItemName: null,
      isAdHoc: true,
      adHocName: name,
      consumedGrams: 0,
      protein: prot,
      carbs: 0,
      fat: 0,
      fiber: 0,
      calories: cal,
    });
    setAdHocName('');
    setAdHocCalories('');
    setAdHocProtein('');
    setIsAdHocOpen(false);
  };

  const handleMoveGoalFood = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeGoalFoods.length) return;
    const reordered = [...activeGoalFoods];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const activeIds = new Set(reordered.map((f) => f.id));
    const restIds = foods
      .filter((f) => !activeIds.has(f.id))
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((f) => f.id);
    await reorderFoods([...reordered.map((f) => f.id), ...restIds]);
  };

  const handleSaveAndReset = async () => {
    await saveAndResetDay();
    setResetToast('Day saved & reset!');
    window.setTimeout(() => setResetToast(null), 2600);
  };

  return (
    <div className="min-h-dvh">
      <TopBar
        title="Dashboard"
        leading={
          activeGoalFoods.length > 0 || isReordering ? (
            <button
              type="button"
              onClick={() => setIsReordering((v) => !v)}
              className="text-[15px] font-semibold"
              style={{ color: '#00b894' }}
            >
              {isReordering ? 'Done' : 'Reorder'}
            </button>
          ) : null
        }
      />

      <main className="main-scroll-padding mx-auto flex max-w-lg flex-col gap-5 px-4 pt-2">
        {/* 1. Today's Summary Card */}
        <section className="soft-card flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-bold" style={{ color: '#2b2d42' }}>
              Today&apos;s Summary
            </h2>
            {totals.hasAdHoc && (
              <span
                className="text-[13px] font-bold"
                style={{ color: '#d63031' }}
              >
                ⚠️ Appx
              </span>
            )}
          </div>

          {/* Calories */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-semibold" style={{ color: '#2b2d42' }}>
                Calories 🔥
              </span>
              <span className="font-bold" style={{ color: '#2b2d42' }}>
                {Math.trunc(totals.calories)} / {Math.trunc(targetCalories)} kcal
              </span>
            </div>
            <ProgressBar
              value={totals.calories}
              max={targetCalories}
              color="#76c893"
            />
          </div>

          {/* Protein */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-semibold" style={{ color: '#2b2d42' }}>
                Protein 🥩
              </span>
              <span className="font-bold" style={{ color: '#2b2d42' }}>
                {Math.trunc(totals.protein)} / {Math.trunc(targetProtein)}g
              </span>
            </div>
            <ProgressBar
              value={totals.protein}
              max={targetProtein}
              color="#ffb5a7"
            />
          </div>

          <hr className="border-t border-black/8" />

          {/* 3-column Macro Row */}
          <div className="grid grid-cols-3 gap-2 text-center text-[14px] font-bold">
            <div style={{ color: '#a8dadc' }}>
              C: {Math.trunc(totals.carbs)} / {Math.trunc(targetCarbs)}g
            </div>
            <div style={{ color: '#b3d89c' }}>
              F: {Math.trunc(totals.fat)} / {Math.trunc(targetFat)}g
            </div>
            <div style={{ color: '#81c784' }}>
              Fib: {Math.trunc(totals.fiber)} / {Math.trunc(targetFiber)}g
            </div>
          </div>
        </section>

        {/* 2. Daily Goals Tracker */}
        {activeGoalFoods.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2
              className="px-1 text-[15px] font-bold"
              style={{ color: '#2b2d42' }}
            >
              Daily Goals Tracker
            </h2>
            <div className="flex flex-col gap-2">
              {activeGoalFoods.map((food, idx) => (
                <GoalTrackerRow
                  key={food.id}
                  food={food}
                  consumedUnits={unitsConsumedMap.get(food.id) ?? 0}
                  isReordering={isReordering}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < activeGoalFoods.length - 1}
                  onMoveUp={() => handleMoveGoalFood(idx, -1)}
                  onMoveDown={() => handleMoveGoalFood(idx, 1)}
                  onLogUnits={handleLogGoalUnits}
                />
              ))}
            </div>
          </section>
        )}

        {/* 3. Log Food Section */}
        <section className="flex flex-col gap-2.5">
          <h2
            className="px-1 text-[15px] font-bold"
            style={{ color: '#2b2d42' }}
          >
            Log Food
          </h2>

          {!isAdHocOpen ? (
            <>
              <select
                value={selectedFoodId}
                onChange={(e) => handleSelectFood(e.target.value)}
                aria-label="Choose a food"
                className="ios-select"
                dir="auto"
              >
                <option value="">Choose a food...</option>
                {sortedFoodsByName.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              {selectedFood && (
                <div
                  className="flex flex-col gap-3 bg-white p-4 shadow-xs"
                  style={{ borderRadius: '16px' }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="log-food-qty"
                      dir="auto"
                      className="text-[15px] font-semibold"
                      style={{ color: '#2b2d42' }}
                    >
                      {selectedFood.unitName.trim()
                        ? `${selectedFood.unitName}:`
                        : 'Grams:'}
                    </label>
                    <input
                      id="log-food-qty"
                      type="text"
                      inputMode="decimal"
                      value={quantityInput}
                      onChange={(e) => setQuantityInput(e.target.value)}
                      className="ios-input w-28 text-right"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleLogSelectedFood}
                    dir="auto"
                    className="w-full rounded-xl py-3 text-[15px] font-bold text-white transition-transform active:scale-[0.99]"
                    style={{ backgroundColor: '#76c893' }}
                  >
                    Log {selectedFood.name}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsAdHocOpen(true)}
                className="w-full py-3 text-[15px] font-semibold transition-opacity active:opacity-80"
                style={{
                  backgroundColor: 'rgba(108, 122, 137, 0.15)',
                  color: '#2b2d42',
                  borderRadius: '12px',
                }}
              >
                Outside of Menu Food
              </button>
            </>
          ) : (
            <div
              className="flex flex-col gap-3 bg-white p-4 shadow-xs"
              style={{ borderRadius: '16px' }}
            >
              <input
                type="text"
                dir="auto"
                placeholder="Food Name (Temporary)"
                value={adHocName}
                onChange={(e) => setAdHocName(e.target.value)}
                className="ios-input w-full"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Calories"
                  value={adHocCalories}
                  onChange={(e) => setAdHocCalories(e.target.value)}
                  className="ios-input w-full"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Protein (g)"
                  value={adHocProtein}
                  onChange={(e) => setAdHocProtein(e.target.value)}
                  className="ios-input w-full"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdHocOpen(false);
                    setAdHocName('');
                    setAdHocCalories('');
                    setAdHocProtein('');
                  }}
                  className="flex-1 rounded-xl py-2.5 text-[15px] font-bold text-white"
                  style={{ backgroundColor: '#d63031' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleLogAdHoc}
                  disabled={!adHocName.trim() || parseDecimalInput(adHocCalories) === null}
                  className="flex-[1.5] rounded-xl py-2.5 text-[15px] font-bold text-white disabled:opacity-45"
                  style={{ backgroundColor: '#76c893' }}
                >
                  Log Temporary Item
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 4. Today's Logs Section */}
        <section className="flex flex-col gap-2.5">
          <h2
            className="px-1 text-[15px] font-bold"
            style={{ color: '#2b2d42' }}
          >
            Today&apos;s Logs
          </h2>

          {todayEntries.length === 0 ? (
            <p
              className="px-1 py-2 text-[14px]"
              style={{ color: '#6c7a89' }}
            >
              No items logged yet today.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {todayEntries.map((entry) => {
                const displayName = entry.isAdHoc
                  ? entry.adHocName
                  : entry.foodItemName ?? 'Unknown Food';
                return (
                  <div
                    key={entry.id}
                    className="compact-row-card flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        dir="auto"
                        className="truncate text-[15px] font-bold"
                        style={{ color: '#2b2d42' }}
                      >
                        {displayName}
                      </p>
                      {!entry.isAdHoc && (
                        <p
                          className="text-[12px] font-medium"
                          style={{ color: '#6c7a89' }}
                        >
                          {entry.consumedGrams.toFixed(1)}g
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: '#6c7a89' }}
                      >
                        P {Math.trunc(entry.protein)} C {Math.trunc(entry.calories)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteDailyEntry(entry.id)}
                        aria-label={`Delete ${displayName}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-white transition-transform active:scale-90"
                        style={{ backgroundColor: '#d63031' }}
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2.8} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {resetToast && (
            <p
              className="text-center text-[13px] font-bold"
              style={{ color: '#00b894' }}
            >
              {resetToast}
            </p>
          )}

          <button
            type="button"
            onClick={handleSaveAndReset}
            className="mt-2 w-full py-3.5 text-[16px] font-bold text-white shadow-sm transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: '#00b894',
              borderRadius: '24px',
            }}
          >
            Save &amp; Reset Day
          </button>
        </section>
      </main>
    </div>
  );
};
