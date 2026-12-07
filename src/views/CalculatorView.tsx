import React, { useMemo, useState } from 'react';
import { Pencil, Check, Trash2 } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { TopBar } from '../components/TopBar';
import { parseDecimalInput } from '../utils/numbers';

export const CalculatorView: React.FC = () => {
  const {
    profile,
    todayEntries,
    todayWorkouts,
    dailySteps,
    setDailyStepsValue,
    addWorkout,
    deleteWorkout,
  } = useAppStore();

  const [isEditingSteps, setIsEditingSteps] = useState(false);
  const [stepsDraft, setStepsDraft] = useState(String(dailySteps));

  const [workoutName, setWorkoutName] = useState('');
  const [workoutCalories, setWorkoutCalories] = useState('');

  const consumedCalories = useMemo(
    () => todayEntries.reduce((sum, e) => sum + e.calories, 0),
    [todayEntries]
  );

  const sedentaryBurned = useMemo(
    () => -((profile?.bmr ?? 1700) * 1.2),
    [profile?.bmr]
  );

  const stepsBurned = -(dailySteps * 0.04);

  const workoutsBurned = useMemo(
    () => -todayWorkouts.reduce((sum, w) => sum + w.caloriesBurned, 0),
    [todayWorkouts]
  );

  const netTotal =
    consumedCalories + sedentaryBurned + stepsBurned + workoutsBurned;
  const isSurplus = netTotal > 0;
  const formattedNet = `${netTotal > 0 ? '+' : ''}${Math.trunc(netTotal)} kcal`;

  const handleSaveSteps = () => {
    const parsed = parseDecimalInput(stepsDraft);
    if (parsed !== null && parsed >= 0) {
      setDailyStepsValue(Math.round(parsed));
    }
    setIsEditingSteps(false);
  };

  const handleAddWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    const cal = parseDecimalInput(workoutCalories);
    if (cal === null || cal <= 0) return;
    await addWorkout(workoutName.trim() || 'Main Workout', cal);
    setWorkoutName('');
    setWorkoutCalories('');
  };

  return (
    <div className="min-h-dvh">
      <TopBar title="Calculator" />

      <main className="main-scroll-padding mx-auto flex max-w-lg flex-col gap-5 px-4 pt-3">
        {/* Hero Net Calorie Balance */}
        <section className="flex flex-col items-center py-2 text-center">
          <span
            className="text-[15px] font-semibold"
            style={{ color: '#6c7a89' }}
          >
            Net Calorie Balance
          </span>
          <div
            className="mt-1 text-[40px] leading-tight font-extrabold tracking-tight"
            style={{ color: isSurplus ? '#d63031' : '#00b894' }}
          >
            {formattedNet}
          </div>
          <p
            className="mt-1 text-[14px] font-medium"
            style={{ color: '#6c7a89' }}
          >
            {isSurplus
              ? 'You are currently in a surplus.'
              : 'You are currently in a deficit.'}
          </p>
        </section>

        {/* Calorie Breakdown Card */}
        <section className="soft-card flex flex-col gap-3">
          <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
            Calorie Breakdown
          </h2>

          <div className="flex items-center justify-between text-[15px]">
            <span style={{ color: '#2b2d42' }}>🔥 Sedentary Burn</span>
            <span className="font-semibold" style={{ color: '#6c7a89' }}>
              {Math.trunc(sedentaryBurned)} kcal
            </span>
          </div>

          {/* Editable Steps Row */}
          <div className="flex items-center justify-between gap-2 text-[15px]">
            {!isEditingSteps ? (
              <button
                type="button"
                onClick={() => {
                  setStepsDraft(String(dailySteps));
                  setIsEditingSteps(true);
                }}
                className="flex items-center gap-1.5 text-left"
                style={{ color: '#2b2d42' }}
              >
                <span>👟 Steps ({dailySteps.toLocaleString()})</span>
                <Pencil className="h-3.5 w-3.5 opacity-60" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <span>👟</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={stepsDraft}
                  onChange={(e) => setStepsDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveSteps();
                  }}
                  aria-label="Daily steps"
                  className="ios-input w-28"
                  style={{ padding: '4px 8px' }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveSteps}
                  aria-label="Save steps"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: '#76c893' }}
                >
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>
            )}
            <span className="font-semibold" style={{ color: '#6c7a89' }}>
              {Math.trunc(stepsBurned)} kcal
            </span>
          </div>

          <div className="flex items-center justify-between text-[15px]">
            <span style={{ color: '#2b2d42' }}>
              💪 Workouts ({todayWorkouts.length})
            </span>
            <span className="font-semibold" style={{ color: '#6c7a89' }}>
              {Math.trunc(workoutsBurned)} kcal
            </span>
          </div>

          <div className="flex items-center justify-between text-[15px]">
            <span style={{ color: '#2b2d42' }}>🍔 Food Consumed</span>
            <span className="font-bold" style={{ color: '#00b894' }}>
              +{Math.trunc(consumedCalories)} kcal
            </span>
          </div>

          <hr className="border-t border-black/8" />

          <div className="flex items-center justify-between text-[16px] font-bold">
            <span style={{ color: '#2b2d42' }}>Net Total</span>
            <span style={{ color: isSurplus ? '#d63031' : '#00b894' }}>
              {formattedNet}
            </span>
          </div>
        </section>

        {/* Add Manual Workout Card */}
        <section className="soft-card flex flex-col gap-3">
          <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
            Add Manual Workout
          </h2>

          <form onSubmit={handleAddWorkout} className="flex flex-col gap-2.5">
            <input
              type="text"
              dir="auto"
              placeholder="Workout Name"
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
              className="ios-input w-full"
            />
            <input
              type="text"
              inputMode="decimal"
              placeholder="Calories Burned"
              value={workoutCalories}
              onChange={(e) => setWorkoutCalories(e.target.value)}
              className="ios-input w-full"
            />
            <button
              type="submit"
              disabled={
                parseDecimalInput(workoutCalories) === null ||
                (parseDecimalInput(workoutCalories) ?? 0) <= 0
              }
              className="mt-1 w-full rounded-xl py-3 text-[15px] font-bold text-white transition-transform active:scale-[0.99] disabled:opacity-45"
              style={{ backgroundColor: '#76c893' }}
            >
              Add Workout
            </button>
          </form>

          {todayWorkouts.length > 0 && (
            <div className="mt-2 flex flex-col gap-2 border-t border-black/8 pt-3">
              <span
                className="text-[13px] font-semibold"
                style={{ color: '#6c7a89' }}
              >
                Today&apos;s Workouts
              </span>
              {todayWorkouts.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl px-3 py-2"
                  style={{ backgroundColor: '#f7f9fa' }}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      dir="auto"
                      className="truncate text-[14px] font-semibold"
                      style={{ color: '#2b2d42' }}
                    >
                      {w.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="text-[13px] font-bold"
                      style={{ color: '#00b894' }}
                    >
                      -{Math.trunc(w.caloriesBurned)} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteWorkout(w.id)}
                      aria-label={`Delete ${w.name}`}
                      className="rounded-lg p-1"
                      style={{ color: '#d63031' }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
