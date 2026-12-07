import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Ruler, Scale, Upload } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { TopBar } from '../components/TopBar';
import { ModalDialog } from '../components/ModalDialog';
import type { ActivityLevel, DatabaseSnapshot, GoalType, UserProfile } from '../types/models';
import { calculateRecommendedTargets, parseDecimalInput } from '../utils/numbers';
import { formatShortDate } from '../utils/dateCutoff';

interface ProfileViewProps {
  isOnboarding?: boolean;
}

const ACTIVITY_OPTIONS: { label: string; value: ActivityLevel }[] = [
  { label: 'Sedentary (1.2)', value: 1.2 },
  { label: 'Lightly Active (1.375)', value: 1.375 },
  { label: 'Moderately Active (1.55)', value: 1.55 },
  { label: 'Very Active (1.725)', value: 1.725 },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  isOnboarding = false,
}) => {
  const {
    profile,
    metricsLogs,
    saveProfile,
    eraseAllData,
    exportBackup,
    importBackup,
  } = useAppStore();

  const [isMale, setIsMale] = useState<boolean>(profile?.isMale ?? true);
  const [weightStr, setWeightStr] = useState<string>(
    profile ? String(profile.weightKg) : '76'
  );
  const [waistStr, setWaistStr] = useState<string>(
    profile?.waistCm !== null && profile?.waistCm !== undefined
      ? String(profile.waistCm)
      : ''
  );
  const [heightStr, setHeightStr] = useState<string>(
    profile ? String(profile.heightCm) : '172'
  );
  const [ageStr, setAgeStr] = useState<string>(
    profile ? String(profile.age) : '28'
  );
  const [goal, setGoal] = useState<GoalType>(profile?.goal ?? 'Maintain');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? 1.2
  );
  const [smartNotificationsEnabled, setSmartNotificationsEnabled] =
    useState<boolean>(profile?.smartNotificationsEnabled ?? false);
  const [usualWorkoutTime, setUsualWorkoutTime] = useState<string>(
    profile?.usualWorkoutTime ?? '20:00'
  );

  const [hasEditedSliders, setHasEditedSliders] = useState<boolean>(
    Boolean(profile)
  );
  const [calStr, setCalStr] = useState<string>(
    profile ? String(Math.round(profile.targetCalories)) : '1800'
  );
  const [protStr, setProtStr] = useState<string>(
    profile ? String(Math.round(profile.targetProtein)) : '180'
  );
  const [carbsStr, setCarbsStr] = useState<string>(
    profile?.targetCarbs !== null && profile?.targetCarbs !== undefined
      ? String(Math.round(profile.targetCarbs))
      : ''
  );
  const [fatStr, setFatStr] = useState<string>(
    profile?.targetFat !== null && profile?.targetFat !== undefined
      ? String(Math.round(profile.targetFat))
      : ''
  );
  const [fiberStr, setFiberStr] = useState<string>(
    profile?.targetFiber !== null && profile?.targetFiber !== undefined
      ? String(Math.round(profile.targetFiber))
      : ''
  );

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [eraseConfirmOpen, setEraseConfirmOpen] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const weight = parseDecimalInput(weightStr) ?? 0;
  const height = parseDecimalInput(heightStr) ?? 0;
  const age = parseDecimalInput(ageStr) ?? 0;
  const specsValid = weight > 0 && height > 0 && age > 0;

  const recommended = useMemo(() => {
    if (!specsValid) return null;
    return calculateRecommendedTargets(
      weight,
      height,
      age,
      isMale,
      goal,
      activityLevel
    );
  }, [specsValid, weight, height, age, isMale, goal, activityLevel]);

  // Keep targets synced to recommended values when user hasn't manually edited
  useEffect(() => {
    if (!hasEditedSliders && recommended) {
      setCalStr(String(Math.round(recommended.targetCalories)));
      setProtStr(String(Math.round(recommended.targetProtein)));
      setCarbsStr(String(Math.round(recommended.targetCarbs)));
      setFatStr(String(Math.round(recommended.targetFat)));
      setFiberStr(String(Math.round(recommended.targetFiber)));
    }
  }, [hasEditedSliders, recommended]);

  // Populate blank optional macro targets from recommended on initial load if profile had null
  useEffect(() => {
    if (profile && recommended) {
      if (carbsStr === '') {
        setCarbsStr(String(Math.round((profile.targetCalories * 0.4) / 4)));
      }
      if (fatStr === '') {
        setFatStr(String(Math.round((profile.targetCalories * 0.3) / 9)));
      }
      if (fiberStr === '') {
        setFiberStr('25');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleManualTargetEdit = (
    setter: React.Dispatch<React.SetStateAction<string>>,
    val: string
  ) => {
    setHasEditedSliders(true);
    setter(val);
  };

  const handleResetRecommended = () => {
    setHasEditedSliders(false);
    if (recommended) {
      setCalStr(String(Math.round(recommended.targetCalories)));
      setProtStr(String(Math.round(recommended.targetProtein)));
      setCarbsStr(String(Math.round(recommended.targetCarbs)));
      setFatStr(String(Math.round(recommended.targetFat)));
      setFiberStr(String(Math.round(recommended.targetFiber)));
    }
  };

  const handleToggleReminders = async (enabled: boolean) => {
    setSmartNotificationsEnabled(enabled);
    if (enabled && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore if denied or unsupported
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specsValid || !recommended) return;

    const waistVal = parseDecimalInput(waistStr);
    const updated: UserProfile = {
      id: profile?.id ?? crypto.randomUUID(),
      weightKg: weight,
      heightCm: height,
      age: Math.round(age),
      isMale,
      goal,
      activityLevel,
      smartNotificationsEnabled,
      usualWorkoutTime: usualWorkoutTime || '20:00',
      waistCm: waistStr.trim() === '' ? null : waistVal,
      bmr: recommended.bmr,
      targetCalories: parseDecimalInput(calStr) ?? recommended.targetCalories,
      targetProtein: parseDecimalInput(protStr) ?? recommended.targetProtein,
      targetCarbs: parseDecimalInput(carbsStr) ?? recommended.targetCarbs,
      targetFat: parseDecimalInput(fatStr) ?? recommended.targetFat,
      targetFiber: parseDecimalInput(fiberStr) ?? recommended.targetFiber,
    };

    await saveProfile(updated);
    if (!isOnboarding) {
      setStatusMessage('Profile Updated Successfully!');
      window.setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleExportJSON = async () => {
    const snapshot = await exportBackup();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `macrotracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Backup exported!');
    window.setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DatabaseSnapshot;
      await importBackup(parsed);
      setStatusMessage('Backup restored successfully!');
      window.setTimeout(() => setStatusMessage(null), 3000);
    } catch {
      setStatusMessage('Invalid backup JSON file.');
      window.setTimeout(() => setStatusMessage(null), 3000);
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const sortedMetricsLogs = useMemo(
    () =>
      [...metricsLogs].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [metricsLogs]
  );

  return (
    <div className="min-h-dvh">
      <TopBar
        title={isOnboarding ? 'Setup Profile' : 'Update Profile'}
        trailing={
          !isOnboarding ? (
            <button
              type="button"
              onClick={() => setEraseConfirmOpen(true)}
              className="whitespace-nowrap text-[13px] font-bold"
              style={{ color: '#d63031' }}
            >
              Erase All Data
            </button>
          ) : null
        }
      />

      <main
        className={`mx-auto flex max-w-lg flex-col gap-4 px-4 pt-2 ${
          isOnboarding ? 'pb-10 safe-bottom' : 'main-scroll-padding'
        }`}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          {/* 1. Physical Specs (Metric) */}
          <section className="soft-card flex flex-col gap-3">
            <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
              Physical Specs (Metric)
            </h2>

            {/* Segmented Control */}
            <div
              className="grid grid-cols-2 rounded-xl p-1"
              style={{ backgroundColor: '#eef2f0' }}
            >
              <button
                type="button"
                onClick={() => setIsMale(true)}
                className="rounded-lg py-2 text-[14px] font-bold transition-all"
                style={{
                  backgroundColor: isMale ? '#ffffff' : 'transparent',
                  color: isMale ? '#2b2d42' : '#6c7a89',
                  boxShadow: isMale ? '0 2px 5px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                Male
              </button>
              <button
                type="button"
                onClick={() => setIsMale(false)}
                className="rounded-lg py-2 text-[14px] font-bold transition-all"
                style={{
                  backgroundColor: !isMale ? '#ffffff' : 'transparent',
                  color: !isMale ? '#2b2d42' : '#6c7a89',
                  boxShadow: !isMale ? '0 2px 5px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                Female
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Weight (kg)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightStr}
                  onChange={(e) => setWeightStr(e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Waist (cm)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Optional"
                  value={waistStr}
                  onChange={(e) => setWaistStr(e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Height (cm)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={heightStr}
                  onChange={(e) => setHeightStr(e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Age
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={ageStr}
                  onChange={(e) => setAgeStr(e.target.value)}
                  className="ios-input w-full"
                />
              </label>
            </div>
          </section>

          {/* 2. Lifestyle & Goal */}
          <section className="soft-card flex flex-col gap-3">
            <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
              Lifestyle &amp; Goal
            </h2>

            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                Goal
              </span>
              <div
                className="grid grid-cols-3 rounded-xl p-1"
                style={{ backgroundColor: '#eef2f0' }}
              >
                {(['Cut', 'Maintain', 'Mass'] as GoalType[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGoal(g)}
                    className="rounded-lg py-2 text-[14px] font-bold transition-all"
                    style={{
                      backgroundColor: goal === g ? '#ffffff' : 'transparent',
                      color: goal === g ? '#2b2d42' : '#6c7a89',
                      boxShadow: goal === g ? '0 2px 5px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                Activity Level
              </span>
              <select
                value={activityLevel}
                onChange={(e) =>
                  setActivityLevel(Number(e.target.value) as ActivityLevel)
                }
                className="ios-select"
              >
                {ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* 3. Smart Reminders */}
          <section className="soft-card flex flex-col gap-3">
            <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
              Smart Reminders (Water, Food, Pre-Workout)
            </h2>

            <label className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-medium" style={{ color: '#2b2d42' }}>
                Enable Smart Reminders
              </span>
              <input
                type="checkbox"
                checked={smartNotificationsEnabled}
                onChange={(e) => handleToggleReminders(e.target.checked)}
                className="h-5 w-5 accent-[#76c893]"
              />
            </label>

            {smartNotificationsEnabled && (
              <label className="flex items-center justify-between gap-3 border-t border-black/8 pt-2.5">
                <span className="text-[14px] font-semibold" style={{ color: '#6c7a89' }}>
                  Usual Workout Time
                </span>
                <input
                  type="time"
                  value={usualWorkoutTime}
                  onChange={(e) => setUsualWorkoutTime(e.target.value)}
                  className="ios-input"
                  style={{ padding: '6px 10px' }}
                />
              </label>
            )}
          </section>

          {/* 4. Calculations */}
          {recommended && (
            <section className="soft-card flex flex-col gap-2">
              <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
                Calculations
              </h2>
              <div className="flex items-center justify-between text-[15px]">
                <span style={{ color: '#6c7a89' }}>BMR (Mifflin-St Jeor)</span>
                <span className="font-bold" style={{ color: '#2b2d42' }}>
                  {Math.round(recommended.bmr)} kcal
                </span>
              </div>
              <div className="flex items-center justify-between text-[15px]">
                <span style={{ color: '#6c7a89' }}>TDEE (Daily Burn)</span>
                <span className="font-bold" style={{ color: '#00b894' }}>
                  {Math.round(recommended.tdee)} kcal
                </span>
              </div>
            </section>
          )}

          {/* 5. Daily Targets */}
          <section className="soft-card flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
                Daily Targets
              </h2>
              {hasEditedSliders && (
                <button
                  type="button"
                  onClick={handleResetRecommended}
                  className="text-[13px] font-bold"
                  style={{ color: '#00b894' }}
                >
                  Reset to Recommended
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Calories (kcal)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={calStr}
                  onChange={(e) => handleManualTargetEdit(setCalStr, e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Protein (g)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={protStr}
                  onChange={(e) => handleManualTargetEdit(setProtStr, e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Carbs (g)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={carbsStr}
                  onChange={(e) => handleManualTargetEdit(setCarbsStr, e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Fat (g)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={fatStr}
                  onChange={(e) => handleManualTargetEdit(setFatStr, e.target.value)}
                  className="ios-input w-full"
                />
              </label>
              <label className="col-span-2 flex flex-col gap-1">
                <span className="text-[13px] font-semibold" style={{ color: '#6c7a89' }}>
                  Fiber (g)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={fiberStr}
                  onChange={(e) => handleManualTargetEdit(setFiberStr, e.target.value)}
                  className="ios-input w-full"
                />
              </label>
            </div>
          </section>

          {statusMessage && (
            <p
              className="text-center text-[14px] font-bold"
              style={{ color: '#00b894' }}
            >
              {statusMessage}
            </p>
          )}

          {/* Save Button */}
          <button
            type="submit"
            disabled={!specsValid}
            className="w-full py-3.5 text-[16px] font-bold text-white shadow-sm transition-transform active:scale-[0.99] disabled:opacity-45"
            style={{
              backgroundColor: '#76c893',
              borderRadius: '24px',
            }}
          >
            {isOnboarding ? 'Save & Continue' : 'Update Profile'}
          </button>
        </form>

        {/* 6. Progress History */}
        {!isOnboarding && sortedMetricsLogs.length > 0 && (
          <section className="soft-card flex flex-col gap-2.5">
            <h2 className="text-[16px] font-bold" style={{ color: '#2b2d42' }}>
              📈 Progress History
            </h2>
            <div className="flex flex-col gap-2">
              {sortedMetricsLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl px-3 py-2"
                  style={{ backgroundColor: '#f7f9fa' }}
                >
                  <span
                    className="text-[13px] font-semibold"
                    style={{ color: '#6c7a89' }}
                  >
                    {formatShortDate(log.date)}
                  </span>
                  <div className="flex items-center gap-3 text-[14px] font-bold">
                    <span className="flex items-center gap-1" style={{ color: '#2b2d42' }}>
                      <Scale className="h-4 w-4" style={{ color: '#d63031' }} />
                      {log.weightKg.toFixed(1)} kg
                    </span>
                    {log.waistCm !== null && (
                      <span className="flex items-center gap-1" style={{ color: '#2b2d42' }}>
                        <Ruler className="h-4 w-4" style={{ color: '#00b894' }} />
                        {log.waistCm.toFixed(1)} cm
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 7. Data Backup */}
        {!isOnboarding && (
          <section className="soft-card flex flex-col gap-2.5">
            <h2 className="text-[15px] font-bold" style={{ color: '#2b2d42' }}>
              Data Backup
            </h2>
            <p className="text-[12px]" style={{ color: '#6c7a89' }}>
              Export or restore your local iPhone Safari storage as a JSON file.
            </p>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJSON}
              className="hidden"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJSON}
                className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[14px] font-bold text-white"
                style={{ backgroundColor: '#00b894' }}
              >
                <Download className="h-4 w-4" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[14px] font-bold"
                style={{
                  backgroundColor: 'rgba(108, 122, 137, 0.15)',
                  color: '#2b2d42',
                }}
              >
                <Upload className="h-4 w-4" />
                Import JSON
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Erase All Data Confirmation Dialog */}
      <ModalDialog
        open={eraseConfirmOpen}
        onClose={() => setEraseConfirmOpen(false)}
        ariaLabelledBy="erase-dialog-title"
        variant="center"
        lightDismiss
      >
        <div className="mx-4 w-[min(340px,90vw)] rounded-[24px] bg-white p-5 shadow-xl">
          <h1
            id="erase-dialog-title"
            className="text-[18px] font-bold"
            style={{ color: '#2b2d42' }}
          >
            Erase All Data?
          </h1>
          <p className="mt-2 text-[14px]" style={{ color: '#6c7a89' }}>
            This will permanently delete your profile, foods, daily logs,
            workouts, habits, and progress history. You will return to Setup
            Profile.
          </p>
          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              autoFocus
              onClick={() => setEraseConfirmOpen(false)}
              className="flex-1 rounded-xl py-2.5 text-[15px] font-bold"
              style={{ backgroundColor: '#f0f3f5', color: '#2b2d42' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                setEraseConfirmOpen(false);
                await eraseAllData();
              }}
              className="flex-1 rounded-xl py-2.5 text-[15px] font-bold text-white"
              style={{ backgroundColor: '#d63031' }}
            >
              Erase All
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
