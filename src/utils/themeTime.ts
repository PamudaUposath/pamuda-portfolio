import type { CloudTheme } from '../types';

const STORAGE_KEY = 'cloudverse-theme';

/** Accepts today's names and those of older links and visits, when there was also a sunrise view. */
function parseTheme(value: string | null): CloudTheme | null {
  if (value === 'night') return 'night';
  return value === 'day' || value === 'daylight' || value === 'sunrise' ? 'daylight' : null;
}

function readSavedTheme() {
  try {
    return parseTheme(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null; // Storage is blocked
  }
}

export function saveTheme(theme: CloudTheme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed
  }
}

/** Day from 06:00 to 18:00 in Colombo, wherever the visitor is. */
export function getColomboTheme(now = new Date()): CloudTheme {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', hourCycle: 'h23' }).format(now));
  return hour >= 6 && hour < 18 ? 'daylight' : 'night';
}

/** A link's `?theme=` wins, then the visitor's last choice, then the time in Colombo. */
export function getInitialTheme(): CloudTheme {
  return parseTheme(new URLSearchParams(window.location.search).get('theme')) ?? readSavedTheme() ?? getColomboTheme();
}
