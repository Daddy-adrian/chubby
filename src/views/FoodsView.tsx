import React, { useMemo, useRef, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { TopBar } from '../components/TopBar';
import { ModalDialog } from '../components/ModalDialog';
import type { FoodItem } from '../types/models';
import { parseDecimalInput, parseFoodsCSV } from '../utils/numbers';

interface FoodFormState {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  unitName: string;
  unitWeight: string;
  dailyGoal: string;
}

const EMPTY_FORM: FoodFormState = {
  name: '',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  fiber: '',
  unitName: '',
  unitWeight: '100',
  dailyGoal: '',
};

export const FoodsView: React.FC = () => {
  const { foods, addFood, updateFood, deleteFood, importFoodsBulk } =
    useAppStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [form, setForm] = useState<FoodFormState>(EMPTY_FORM);

  const sortedFoods = useMemo(
    () => [...foods].sort((a, b) => a.name.localeCompare(b.name)),
    [foods]
  );

  const openAddSheet = () => {
    setEditingFood(null);
    setForm(EMPTY_FORM);
    setSheetOpen(true);
  };

  const openEditSheet = (food: FoodItem) => {
    setEditingFood(food);
    setForm({
      name: food.name,
      calories: String(food.caloriesPer100g),
      protein: String(food.proteinPer100g),
      carbs: String(food.carbsPer100g),
      fat: String(food.fatPer100g),
      fiber: String(food.fiberPer100g),
      unitName: food.unitName,
      unitWeight: String(food.unitWeight),
      dailyGoal: food.dailyGoal !== null ? String(food.dailyGoal) : '',
    });
    setSheetOpen(true);
  };

  const canSave =
    form.name.trim().length > 0 &&
    form.protein.trim().length > 0 &&
    form.calories.trim().length > 0 &&
    parseDecimalInput(form.protein) !== null &&
    parseDecimalInput(form.calories) !== null;

  const handleSaveFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const caloriesPer100g = parseDecimalInput(form.calories) ?? 0;
    const proteinPer100g = parseDecimalInput(form.protein) ?? 0;
    const carbsPer100g = parseDecimalInput(form.carbs) ?? 0;
    const fatPer100g = parseDecimalInput(form.fat) ?? 0;
    const fiberPer100g = parseDecimalInput(form.fiber) ?? 0;
    const unitWeight = Math.max(1, parseDecimalInput(form.unitWeight) ?? 100);
    const parsedGoal = parseDecimalInput(form.dailyGoal);
    const dailyGoal =
      form.dailyGoal.trim() === '' || parsedGoal === null ? null : parsedGoal;

    if (editingFood) {
      await updateFood({
        ...editingFood,
        name: form.name.trim(),
        caloriesPer100g,
        proteinPer100g,
        carbsPer100g,
        fatPer100g,
        fiberPer100g,
        unitName: form.unitName.trim(),
        unitWeight,
        dailyGoal,
      });
    } else {
      await addFood({
        name: form.name.trim(),
        caloriesPer100g,
        proteinPer100g,
        carbsPer100g,
        fatPer100g,
        fiberPer100g,
        unitName: form.unitName.trim(),
        unitWeight,
        dailyGoal,
      });
    }

    setSheetOpen(false);
  };

  const handleCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      let text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
      if (text.includes('\uFFFD')) {
        try {
          text = new TextDecoder('windows-1255').decode(buffer);
        } catch {
          // keep UTF-8 result
        }
      }
      const parsed = parseFoodsCSV(text, foods.length);
      if (parsed.length > 0) {
        await importFoodsBulk(parsed);
        setImportMessage(`Successfully imported ${parsed.length} foods!`);
      } else {
        setImportMessage('No valid rows found in CSV.');
      }
      window.setTimeout(() => setImportMessage(null), 4000);
    } catch {
      setImportMessage('Failed to read CSV file.');
      window.setTimeout(() => setImportMessage(null), 4000);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-dvh">
      <TopBar
        title="My Foods"
        trailing={
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,text/csv"
              onChange={handleCSVUpload}
              className="hidden"
              aria-label="Import CSV file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Import CSV"
              title="Import CSV"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 shadow-xs transition-transform active:scale-95"
              style={{ color: '#00b894' }}
            >
              <Download className="h-4.5 w-4.5" strokeWidth={2.3} />
            </button>
            <button
              type="button"
              onClick={openAddSheet}
              aria-label="Add Food"
              title="Add Food"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white shadow-xs transition-transform active:scale-95"
              style={{ backgroundColor: '#76c893' }}
            >
              <Plus className="h-5 w-5" strokeWidth={2.6} />
            </button>
          </div>
        }
      />

      <main className="main-scroll-padding mx-auto flex max-w-lg flex-col gap-3 px-4 pt-2">
        {importMessage && (
          <div
            className="rounded-2xl bg-white px-4 py-3 text-center text-[14px] font-bold shadow-xs"
            style={{ color: '#00b894' }}
          >
            {importMessage}
          </div>
        )}

        {sortedFoods.length === 0 ? (
          <div className="soft-card text-center">
            <p className="text-[15px]" style={{ color: '#6c7a89' }}>
              No foods yet. Tap + to add one or import a CSV.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sortedFoods.map((food) => (
              <div
                key={food.id}
                className="compact-row-card flex items-center justify-between gap-2 px-3.5 py-3"
              >
                <button
                  type="button"
                  onClick={() => openEditSheet(food)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p
                    dir="auto"
                    className="truncate text-[15px] font-bold"
                    style={{ color: '#2b2d42' }}
                  >
                    {food.name}
                  </p>
                  <p
                    className="mt-0.5 text-[12px] font-medium"
                    style={{ color: '#6c7a89' }}
                  >
                    {Math.trunc(food.caloriesPer100g)} kcal |{' '}
                    {Math.trunc(food.proteinPer100g)}p |{' '}
                    {Math.trunc(food.carbsPer100g)}c |{' '}
                    {Math.trunc(food.fatPer100g)}f per 100g
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deleteFood(food.id)}
                  aria-label={`Delete ${food.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors active:bg-red-50"
                  style={{ color: '#d63031' }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Add / Edit Food Modal Sheet */}
      <ModalDialog
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        ariaLabelledBy="food-sheet-title"
        variant="sheet"
        lightDismiss
      >
        <form
          onSubmit={handleSaveFood}
          className="flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[28px] bg-[#f4f7f5] shadow-xl safe-bottom"
        >
          {/* Sheet Header */}
          <div className="flex items-center justify-between border-b border-black/8 bg-white px-4 py-3.5">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="text-[15px] font-semibold"
              style={{ color: '#d63031' }}
            >
              Cancel
            </button>
            <h1
              id="food-sheet-title"
              className="text-[16px] font-bold"
              style={{ color: '#2b2d42' }}
            >
              {editingFood ? 'Edit Food' : 'Add Food'}
            </h1>
            <button
              type="submit"
              disabled={!canSave}
              className="text-[15px] font-bold disabled:opacity-35"
              style={{ color: '#00b894' }}
            >
              Save
            </button>
          </div>

          {/* Sheet Form Content */}
          <div className="flex flex-col gap-4 overflow-y-auto p-4">
            {/* Section 1: Food Name */}
            <div className="soft-card flex flex-col gap-2">
              <label
                htmlFor="food-name-input"
                className="text-[13px] font-bold uppercase tracking-wide"
                style={{ color: '#6c7a89' }}
              >
                Food Name
              </label>
              <input
                id="food-name-input"
                type="text"
                dir="auto"
                placeholder="E.g., Tahini, Chicken, Rice"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="ios-input w-full"
                autoFocus
              />
            </div>

            {/* Section 2: Macros per 100g */}
            <div className="soft-card flex flex-col gap-2.5">
              <span
                className="text-[13px] font-bold uppercase tracking-wide"
                style={{ color: '#6c7a89' }}
              >
                Macros per 100g
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Calories (kcal)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.calories}
                    onChange={(e) =>
                      setForm({ ...form, calories: e.target.value })
                    }
                    className="ios-input w-full"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Protein (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.protein}
                    onChange={(e) =>
                      setForm({ ...form, protein: e.target.value })
                    }
                    className="ios-input w-full"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Carbs (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.carbs}
                    onChange={(e) =>
                      setForm({ ...form, carbs: e.target.value })
                    }
                    className="ios-input w-full"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Fat (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.fat}
                    onChange={(e) => setForm({ ...form, fat: e.target.value })}
                    className="ios-input w-full"
                  />
                </label>
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Fiber (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.fiber}
                    onChange={(e) =>
                      setForm({ ...form, fiber: e.target.value })
                    }
                    className="ios-input w-full"
                  />
                </label>
              </div>
            </div>

            {/* Section 3: Unit & Tracking (Optional) */}
            <div className="soft-card flex flex-col gap-2.5">
              <span
                className="text-[13px] font-bold uppercase tracking-wide"
                style={{ color: '#6c7a89' }}
              >
                Unit &amp; Tracking (Optional)
              </span>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                  Unit Name
                </span>
                <input
                  type="text"
                  dir="auto"
                  placeholder="e.g., slice, spoon"
                  value={form.unitName}
                  onChange={(e) =>
                    setForm({ ...form, unitName: e.target.value })
                  }
                  className="ios-input w-full"
                />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Unit Weight (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="100"
                    value={form.unitWeight}
                    onChange={(e) =>
                      setForm({ ...form, unitWeight: e.target.value })
                    }
                    className="ios-input w-full"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold" style={{ color: '#2b2d42' }}>
                    Daily Goal (units)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Optional"
                    value={form.dailyGoal}
                    onChange={(e) =>
                      setForm({ ...form, dailyGoal: e.target.value })
                    }
                    className="ios-input w-full"
                  />
                </label>
              </div>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
