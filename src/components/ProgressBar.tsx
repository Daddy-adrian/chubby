import React from 'react';

interface ProgressBarProps {
  value: number;
  max: number;
  color: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value, max, color }) => {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div
      className="w-full overflow-hidden"
      style={{
        height: '10px',
        borderRadius: '5px',
        backgroundColor: '#f0f3f5',
      }}
    >
      <div
        style={{
          height: '100%',
          width: `${pct}%`,
          borderRadius: '5px',
          backgroundColor: color,
          transition: 'width 0.8s ease-in-out',
        }}
      />
    </div>
  );
};
