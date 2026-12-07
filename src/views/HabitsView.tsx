import React, { useMemo, useState } from 'react';
import {
  Bike,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Laptop,
  Pause,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { TopBar } from '../components/TopBar';
import { ProgressBar } from '../components/ProgressBar';
import type { HabitTask } from '../types/models';
import { getFormattedLogicalDate } from '../utils/dateCutoff';
import { formatTimerMMSS, parseDecimalInput } from '../utils/numbers';

function getHabitBadge(name: string): {
  Icon: React.FC<{ className?: string }>;
  fg: string;
  bg: string;
} {
  const lower = name.toLowerCase();
  if (/strength|lift|weight/.test(lower)) {
    return { Icon: Dumbbell, fg: '#d63031', bg: 'rgba(255, 181, 167, 0.15)' };
  }
  if (/cycle|bike|bicycle/.test(lower)) {
    return { Icon: Bike, fg: '#00b894', bg: 'rgba(118, 200, 147, 0.15)' };
  }
  if (/work|dev|code|study/.test(lower)) {
    return { Icon: Laptop, fg: '#5e60ce', bg: 'rgba(94, 96, 206, 0.15)' };
  }
  if (/yoga|mind|meditat|breath/.test(lower)) {
    return { Icon: Sparkles, fg: '#f72585', bg: 'rgba(247, 37, 133, 0.15)' };
  }
  return { Icon: CheckCircle2, fg: '#00b894', bg: 'rgba(118, 200, 147, 0.15)' };
}

export const HabitsView: React.FC = () => {
  const {
    habits,
    studyTimerSecondsLeft,
    studyTimerRunning,
    toggleHabitCompleted,
    renameHabit,
    deleteHabit,
    addCustomHabit,
    reorderHabits,
    updateTimerMinutes,
    toggleStudyTimer,
    resetTodayHabits,
  } = useAppStore();

  const [isEditingList, setIsEditingList] = useState(false);
  const [editingTimerHabitId, setEditingTimerHabitId] = useState<string | null>(
    null
  );
  const [timerMinsDraft, setTimerMinsDraft] = useState('25');

  const sortedHabits = useMemo(
    () => [...habits].sort((a, b) => a.orderIndex - b.orderIndex),
    [habits]
  );

  const completedCount = useMemo(
    () => sortedHabits.filter((h) => h.isCompleted).length,
    [sortedHabits]
  );

  const todayFormatted = getFormattedLogicalDate();

  const handleMoveHabit = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sortedHabits.length) return;
    const copy = [...sortedHabits];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    await reorderHabits(copy.map((h) => h.id));
  };

  const handleSaveTimerMinutes = async (habit: HabitTask) => {
    const parsed = parseDecimalInput(timerMinsDraft);
    if (parsed !== null && parsed >= 1) {
      await updateTimerMinutes(habit.id, parsed);
    }
    setEditingTimerHabitId(null);
  };

  return (
    <div className="min-h-dvh">
      <TopBar
        title="Habits"
        trailing={
          <button
            type="button"
            onClick={() => setIsEditingList((v) => !v)}
            className="text-[15px] font-semibold"
            style={{ color: '#00b894' }}
          >
            {isEditingList ? 'Done' : 'Edit'}
          </button>
        }
      />

      <main className="main-scroll-padding mx-auto flex max-w-lg flex-col gap-4 px-4 pt-2">
        {!isEditingList ? (
          <>
            {/* Today's Progress Card */}
            <section className="soft-card flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2
                    className="text-[17px] font-bold"
                    style={{ color: '#2b2d42' }}
                  >
                    Today&apos;s Progress
                  </h2>
                  <p
                    className="text-[13px] font-medium"
                    style={{ color: '#6c7a89' }}
                  >
                    {todayFormatted}
                  </p>
                </div>
                <span
                  className="text-[15px] font-extrabold"
                  style={{ color: '#00b894' }}
                >
                  {completedCount} / {sortedHabits.length} Done
                </span>
              </div>
              <ProgressBar
                value={completedCount}
                max={Math.max(1, sortedHabits.length)}
                color="#76c893"
              />
            </section>

            {/* Habit Cards */}
            <section className="flex flex-col gap-2.5">
              {sortedHabits.map((habit) => {
                if (habit.isTimerType) {
                  const isEditingMins = editingTimerHabitId === habit.id;
                  const subtitle = habit.isCompleted
                    ? 'Goal reached! Excellent.'
                    : studyTimerRunning
                      ? 'Timer counting down...'
                      : 'Tap play to start';

                  return (
                    <div
                      key={habit.id}
                      className="habit-card flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: 'rgba(247, 160, 114, 0.15)',
                              color: '#f7a072',
                            }}
                          >
                            <BookOpen className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              dir="auto"
                              className="truncate text-[15px] font-bold"
                              style={{ color: '#2b2d42' }}
                            >
                              {habit.name}
                            </p>
                            <p
                              className="truncate text-[12px] font-medium"
                              style={{ color: '#6c7a89' }}
                            >
                              {subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className="rounded-full px-2.5 py-1 font-mono text-[13px] font-bold"
                            style={{
                              backgroundColor: 'rgba(247, 160, 114, 0.18)',
                              color: '#2b2d42',
                            }}
                          >
                            {formatTimerMMSS(studyTimerSecondsLeft)}
                          </span>
                          <button
                            type="button"
                            onClick={toggleStudyTimer}
                            aria-label={
                              studyTimerRunning ? 'Pause timer' : 'Start timer'
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-transform active:scale-95"
                            style={{ backgroundColor: '#f7a072' }}
                          >
                            {studyTimerRunning ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Play className="ml-0.5 h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTimerMinsDraft(String(habit.timerMinutes));
                              setEditingTimerHabitId(
                                isEditingMins ? null : habit.id
                              );
                            }}
                            aria-label="Edit timer minutes"
                            className="flex h-8 w-8 items-center justify-center rounded-full"
                            style={{
                              backgroundColor: '#f0f3f5',
                              color: '#6c7a89',
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleHabitCompleted(habit.id)}
                            aria-label={`Toggle ${habit.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors"
                            style={{
                              borderColor: habit.isCompleted
                                ? '#76c893'
                                : '#cfd6dc',
                              backgroundColor: habit.isCompleted
                                ? '#76c893'
                                : 'transparent',
                              color: '#ffffff',
                            }}
                          >
                            {habit.isCompleted && (
                              <Check className="h-4 w-4" strokeWidth={3} />
                            )}
                          </button>
                        </div>
                      </div>

                      {isEditingMins && (
                        <div className="flex items-center justify-between gap-2 border-t border-black/8 pt-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-[13px] font-semibold"
                              style={{ color: '#2b2d42' }}
                            >
                              Set Mins:
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={timerMinsDraft}
                              onChange={(e) =>
                                setTimerMinsDraft(e.target.value)
                              }
                              aria-label="Timer minutes"
                              className="ios-input w-20 text-center"
                              style={{ padding: '5px 8px' }}
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTimerHabitId(null)}
                              className="rounded-lg px-3 py-1.5 text-[13px] font-bold"
                              style={{
                                backgroundColor: '#f0f3f5',
                                color: '#6c7a89',
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveTimerMinutes(habit)}
                              className="rounded-lg px-3 py-1.5 text-[13px] font-bold text-white"
                              style={{ backgroundColor: '#76c893' }}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                const { Icon, fg, bg } = getHabitBadge(habit.name);
                return (
                  <div
                    key={habit.id}
                    className="habit-card flex items-center justify-between gap-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: bg, color: fg }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          dir="auto"
                          className="truncate text-[15px] font-bold"
                          style={{
                            color: '#2b2d42',
                            textDecoration: habit.isCompleted
                              ? 'line-through'
                              : 'none',
                            opacity: habit.isCompleted ? 0.65 : 1,
                          }}
                        >
                          {habit.name}
                        </p>
                        <p
                          className="text-[12px] font-medium"
                          style={{ color: '#6c7a89' }}
                        >
                          {habit.isCompleted
                            ? 'Completed'
                            : 'Tap circle to complete'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleHabitCompleted(habit.id)}
                      aria-label={`Toggle ${habit.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors"
                      style={{
                        borderColor: habit.isCompleted ? '#76c893' : '#cfd6dc',
                        backgroundColor: habit.isCompleted
                          ? '#76c893'
                          : 'transparent',
                        color: '#ffffff',
                      }}
                    >
                      {habit.isCompleted && (
                        <Check className="h-4 w-4" strokeWidth={3} />
                      )}
                    </button>
                  </div>
                );
              })}
            </section>

            {/* Reset Button */}
            <button
              type="button"
              onClick={resetTodayHabits}
              className="mt-1 w-full py-3.5 text-[15px] font-bold text-white shadow-xs transition-opacity active:opacity-85"
              style={{
                backgroundColor: '#6c7a89',
                borderRadius: '16px',
              }}
            >
              Reset Today&apos;s Habits
            </button>
          </>
        ) : (
          /* Edit Mode */
          <section className="flex flex-col gap-2.5">
            {sortedHabits.map((habit, idx) => (
              <div
                key={habit.id}
                className="habit-card flex items-center gap-2"
              >
                <div className="flex flex-col" style={{ color: '#6c7a89' }}>
                  <button
                    type="button"
                    onClick={() => handleMoveHabit(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${habit.name} up`}
                    className="rounded p-0.5 disabled:opacity-25"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveHabit(idx, 1)}
                    disabled={idx === sortedHabits.length - 1}
                    aria-label={`Move ${habit.name} down`}
                    className="rounded p-0.5 disabled:opacity-25"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>

                <input
                  type="text"
                  dir="auto"
                  value={habit.name}
                  onChange={(e) => renameHabit(habit.id, e.target.value)}
                  aria-label="Habit name"
                  className="ios-input min-w-0 flex-1"
                  style={{ padding: '8px 10px' }}
                />

                <button
                  type="button"
                  onClick={() => deleteHabit(habit.id)}
                  aria-label={`Delete ${habit.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ color: '#d63031' }}
                >
                  <Trash2 className="h-4.5 w-4.5" />
                </button>
              </div>
            ))}

            {sortedHabits.length < 8 && (
              <button
                type="button"
                onClick={addCustomHabit}
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-bold text-white shadow-xs transition-transform active:scale-[0.99]"
                style={{ backgroundColor: '#76c893' }}
              >
                <Plus className="h-5 w-5" strokeWidth={2.5} />
                Add Custom Habit
              </button>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
