import { MAX_N, MIN_N, type Tally } from './engine';
import { detectLanguage, isLanguage, type Language } from './i18n';

export const INTERVALS = [2000, 2500, 3000, 3500, 4000];
export const LENGTHS = [20, 30, 40, 50];

export interface Settings {
  n: number;
  interval: number;
  length: number;
  adaptive: boolean;
  sound: 'voice' | 'tones';
  muted: boolean;
  language: Language;
}

export interface SessionRecord {
  at: number;
  n: number;
  position: Tally;
  audio: Tally;
}

const SETTINGS_KEY = 'dual-n-back:settings';
const HISTORY_KEY = 'dual-n-back:history';
const HISTORY_LIMIT = 500;

const defaults = { n: 2, interval: 3000, length: 20, adaptive: true, sound: 'voice', muted: false };

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Storage can be blocked or full; the game still works without it. */
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* keep playing without persistence */
  }
}

const isLevel = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= MIN_N && (v as number) <= MAX_N;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function isTally(v: unknown): v is Tally {
  const t = v as Tally | null;
  return !!t && isCount(t.hits) && isCount(t.misses) && isCount(t.falseAlarms) && isCount(t.hitTime);
}

function isRecord(v: unknown): v is SessionRecord {
  const r = v as SessionRecord | null;
  return !!r && isCount(r.at) && isLevel(r.n) && isTally(r.position) && isTally(r.audio);
}

export function loadSettings(): Settings {
  const s = (read(SETTINGS_KEY) ?? {}) as Partial<Settings>;
  return {
    n: isLevel(s.n) ? s.n : defaults.n,
    interval: INTERVALS.includes(s.interval!) ? s.interval! : defaults.interval,
    length: LENGTHS.includes(s.length!) ? s.length! : defaults.length,
    adaptive: typeof s.adaptive === 'boolean' ? s.adaptive : defaults.adaptive,
    sound: s.sound === 'tones' ? 'tones' : 'voice',
    muted: s.muted === true,
    language: isLanguage(s.language) ? s.language : detectLanguage(),
  };
}

export const saveSettings = (settings: Settings): void => write(SETTINGS_KEY, settings);

export function loadHistory(): SessionRecord[] {
  const h = read(HISTORY_KEY);
  return Array.isArray(h) ? h.filter(isRecord) : [];
}

export const saveHistory = (history: SessionRecord[]): void => write(HISTORY_KEY, history.slice(-HISTORY_LIMIT));
