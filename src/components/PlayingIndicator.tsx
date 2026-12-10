import React from 'react';
import { Pause, Play } from 'lucide-react';

export const PlayingBars: React.FC<{
  active?: boolean;
  tone?: 'violet' | 'white';
  className?: string;
}> = ({ active = true, tone = 'violet', className = '' }) => {
  const barColor =
    tone === 'white'
      ? 'bg-white'
      : 'bg-violet-600 dark:bg-violet-400';

  return (
    <span
      className={`inline-flex items-end gap-[2px] h-3.5 shrink-0 ${className}`}
      aria-hidden="true"
    >
      <span
        className={`w-[3px] h-3 rounded-sm ${barColor} ${
          active ? 'synora-eq-bar' : 'scale-y-50 opacity-70 origin-bottom'
        }`}
      />
      <span
        className={`w-[3px] h-3.5 rounded-sm ${barColor} ${
          active ? 'synora-eq-bar synora-eq-bar-2' : 'scale-y-75 opacity-70 origin-bottom'
        }`}
      />
      <span
        className={`w-[3px] h-2.5 rounded-sm ${barColor} ${
          active ? 'synora-eq-bar synora-eq-bar-3' : 'scale-y-40 opacity-70 origin-bottom'
        }`}
      />
    </span>
  );
};

export const TrackPlayButton: React.FC<{
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onTogglePause: () => void;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'primary' | 'soft';
  playTitle?: string;
  pauseTitle?: string;
  className?: string;
}> = ({
  isCurrent,
  isPlaying,
  onPlay,
  onTogglePause,
  size = 'md',
  variant = 'primary',
  playTitle = 'Reproduzir',
  pauseTitle = 'Pausar',
  className = '',
}) => {
  const padClass =
    size === 'xs'
      ? 'p-1 rounded'
      : size === 'sm'
      ? 'p-1.5 rounded-lg'
      : 'p-2 rounded-lg';

  const iconClass =
    size === 'xs'
      ? 'w-3 h-3'
      : size === 'sm'
      ? 'w-3.5 h-3.5'
      : 'w-4 h-4';

  const activeNow = isCurrent && isPlaying;

  const stateClass = activeNow
    ? 'bg-violet-500 hover:bg-violet-400 text-white ring-2 ring-violet-300 dark:ring-violet-400/70 shadow-md shadow-violet-600/30'
    : isCurrent
    ? 'bg-violet-600/20 hover:bg-violet-600 text-violet-700 dark:text-violet-200 hover:text-white ring-2 ring-violet-500/60'
    : variant === 'soft'
    ? 'bg-violet-600/15 text-violet-600 dark:text-violet-300 hover:bg-violet-600 hover:text-white'
    : 'bg-violet-600 hover:bg-violet-500 text-white';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (isCurrent) onTogglePause();
        else onPlay();
      }}
      aria-pressed={isCurrent}
      aria-label={activeNow ? pauseTitle : playTitle}
      title={activeNow ? pauseTitle : playTitle}
      className={`${padClass} ${stateClass} transition-all cursor-pointer shrink-0 ${className}`}
    >
      {activeNow ? (
        <Pause className={iconClass} />
      ) : (
        <Play className={iconClass} />
      )}
    </button>
  );
};
