import { useState } from 'react';
import { X } from 'lucide-react';
import { useAppStore } from './context/AppStoreContext';
import type { TabKey } from './types/models';
import { BottomTabBar } from './components/BottomTabBar';
import { DashboardView } from './views/DashboardView';
import { CalculatorView } from './views/CalculatorView';
import { FoodsView } from './views/FoodsView';
import { HabitsView } from './views/HabitsView';
import { ProfileView } from './views/ProfileView';

export function App() {
  const { isReady, profile, activeReminder, dismissReminder } = useAppStore();
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  if (!isReady) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        style={{ backgroundColor: '#C5D5C8' }}
      >
        <div className="soft-card px-6 py-4 text-[15px] font-bold" style={{ color: '#2b2d42' }}>
          Loading MacroTracker...
        </div>
      </div>
    );
  }

  if (!profile) {
    return <ProfileView isOnboarding />;
  }

  return (
    <div className="min-h-dvh" style={{ backgroundColor: '#C5D5C8' }}>
      {activeReminder && (
        <div
          role="status"
          className="fixed top-3 left-1/2 z-50 flex w-[min(440px,calc(100vw-24px))] -translate-x-1/2 items-start justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-lg safe-top"
        >
          <div>
            <p className="text-[14px] font-bold" style={{ color: '#2b2d42' }}>
              {activeReminder.title}
            </p>
            <p className="text-[13px]" style={{ color: '#6c7a89' }}>
              {activeReminder.body}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissReminder}
            aria-label="Dismiss reminder"
            className="rounded-full p-1"
            style={{ color: '#6c7a89' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'dashboard' && <DashboardView />}
      {activeTab === 'calculator' && <CalculatorView />}
      {activeTab === 'foods' && <FoodsView />}
      {activeTab === 'habits' && <HabitsView />}
      {activeTab === 'profile' && <ProfileView />}

      <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}

export default App;
