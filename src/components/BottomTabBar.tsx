import React from 'react';
import {
  PieChart,
  Flame,
  ClipboardList,
  CheckSquare,
  User,
} from 'lucide-react';
import type { TabKey } from '../types/models';

interface BottomTabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string; Icon: React.FC<{ className?: string; strokeWidth?: number }> }[] = [
  { key: 'dashboard', label: 'Dashboard', Icon: PieChart },
  { key: 'calculator', label: 'Calculator', Icon: Flame },
  { key: 'foods', label: 'My Foods', Icon: ClipboardList },
  { key: 'habits', label: 'Habits', Icon: CheckSquare },
  { key: 'profile', label: 'Profile', Icon: User },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <nav
      aria-label="Main Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 safe-bottom"
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderTop: '1px solid rgba(43, 45, 66, 0.08)',
      }}
    >
      <div className="mx-auto flex max-w-lg items-center justify-around px-1 pt-2 pb-1.5">
        {TABS.map(({ key, label, Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectTab(key)}
              aria-current={isActive ? 'page' : undefined}
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-0.5 transition-colors"
              style={{
                color: isActive ? '#76c893' : '#6c7a89',
              }}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 1.9} />
              <span
                className="truncate text-[10px] leading-tight"
                style={{ fontWeight: isActive ? 700 : 500 }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
