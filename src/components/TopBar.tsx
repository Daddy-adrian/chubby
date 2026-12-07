import React from 'react';

interface TopBarProps {
  title: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({ title, leading, trailing }) => {
  return (
    <header
      className="sticky top-0 z-30 safe-top"
      style={{
        backgroundColor: 'rgba(197, 213, 200, 0.92)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      <div className="mx-auto flex h-13 max-w-lg items-center justify-between px-4">
        <div className="flex min-w-[72px] items-center justify-start">
          {leading}
        </div>
        <h1
          className="truncate text-center text-[18px] font-bold tracking-tight"
          style={{ color: '#2b2d42' }}
        >
          {title}
        </h1>
        <div className="flex min-w-[72px] items-center justify-end gap-2">
          {trailing}
        </div>
      </div>
    </header>
  );
};
