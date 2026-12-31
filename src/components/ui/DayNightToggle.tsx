import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { CloudTheme } from '../../types';

interface DayNightToggleProps {
  theme: CloudTheme;
  onChange: (theme: CloudTheme) => void;
  className?: string;
}

/** One switch for the whole world. Off is day, on is night. */
export const DayNightToggle: React.FC<DayNightToggleProps> = ({ theme, onChange, className = '' }) => {
  const isNight = theme === 'night';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isNight}
      aria-label="Night view"
      title={isNight ? 'Switch to day' : 'Switch to night'}
      onClick={() => onChange(isNight ? 'daylight' : 'night')}
      className={`inline-flex items-center gap-2 px-2 py-1.5 rounded-xl text-xs font-semibold glass-panel bg-slate-950/70 hover:bg-slate-800 text-slate-200 hover:text-white border border-white/10 transition shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`relative flex items-center justify-between w-11 h-5 px-1 rounded-full transition-colors duration-300 motion-reduce:transition-none ${isNight ? 'bg-indigo-900' : 'bg-sky-600'}`}
      >
        <Sun className="w-3 h-3 text-white/70" />
        <Moon className="w-3 h-3 text-white/70" />
        <span
          className={`absolute top-0.5 left-0.5 flex items-center justify-center w-4 h-4 rounded-full bg-white shadow transition-transform duration-300 motion-reduce:transition-none ${isNight ? 'translate-x-6' : ''}`}
        >
          {isNight ? <Moon className="w-3 h-3 text-indigo-700" /> : <Sun className="w-3 h-3 text-amber-600" />}
        </span>
      </span>
      <span className="w-8 text-left md:max-xl:hidden">{isNight ? 'Night' : 'Day'}</span>
    </button>
  );
};
