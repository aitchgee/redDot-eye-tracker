const SETTINGS_KEY = 'reddot_settings_v1';
const HISTORY_KEY = 'reddot_history_v1';

export const DEFAULT_SETTINGS = {
  pattern: 'figure8',
  speed: 1.0,
  dotSize: 22,
  dotCount: 1,
  duration: 120, // seconds; 0 = unlimited
  theme: 'oled', // 'oled' | 'dark' | 'light' | 'warm'
  trail: true,
  pinpoint: true,
  glow: true,
  sound: true,
  haptics: true
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors (e.g., private browsing quota)
  }
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toLocalDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function recordSession({ modeLabel, durationSec, completed }) {
  if (durationSec < 5) return loadHistory();
  const history = loadHistory();
  const now = new Date();
  const entry = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now.toISOString(),
    dateKey: toLocalDateKey(now),
    modeLabel,
    durationSec: Math.round(durationSec),
    completed: Boolean(completed)
  };
  const updated = [entry, ...history].slice(0, 100);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function computeStats(history) {
  const totalSessions = history.length;
  const totalSeconds = history.reduce((sum, item) => sum + (item.durationSec || 0), 0);

  const uniqueDays = new Set(history.map((item) => item.dateKey).filter(Boolean));
  let streak = 0;

  if (uniqueDays.size > 0) {
    const cursor = new Date();
    const todayKey = toLocalDateKey(cursor);
    if (!uniqueDays.has(todayKey)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (uniqueDays.has(toLocalDateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  return {
    totalSessions,
    totalMinutes: Math.round(totalSeconds / 60),
    totalSeconds,
    streak
  };
}
