export const LANGUAGES = ['en', 'fi'] as const;
export type Language = (typeof LANGUAGES)[number];

const en = {
  mute: 'Mute',
  unmute: 'Unmute',
  pause: 'Pause',
  language: 'Language',
  intro:
    'Each trial lights one square and speaks one letter. Respond when either is the same as N trials back (N = {n}). Both can match at once.',
  introPosition: 'the square matches',
  introAudio: 'the letter matches',
  level: 'N level',
  levelHint: 'How many trials back to compare',
  adaptive: 'Adaptive',
  adaptiveHint: 'Up at 80% in both streams, down below 50% overall',
  on: 'On',
  off: 'Off',
  pace: 'Seconds per trial',
  length: 'Trials',
  lengthHint: 'Plus N lead-in trials',
  sound: 'Sound',
  voice: 'Letters',
  tones: 'Tones',
  start: 'Start',
  space: 'Space',
  progression: 'N level by session',
  noHistory: 'Finish a session and your N level will be charted here.',
  clear: 'Clear history',
  clearConfirm: 'Delete all sessions?',
  position: 'Position',
  audio: 'Audio',
  positionMatch: 'Position match',
  audioMatch: 'Audio match',
  hit: 'Hit',
  miss: 'Missed',
  false: 'False alarm',
  pressed: 'Pressed',
  getReady: 'Starting in {s}',
  memorise: 'Memorise',
  trial: 'Trial {i} of {total}',
  paused: 'Paused',
  pausedHint: 'The current trial will replay when you resume.',
  resume: 'Resume',
  quit: 'Quit without saving',
  mutedNote: 'Muted: letters are shown here',
  tonesNote: 'Speech is unavailable, so each letter is a tone',
  session: 'Session complete',
  accuracy: 'Accuracy',
  hits: 'Hits',
  misses: 'Missed',
  falseAlarms: 'False alarms',
  response: 'Avg. response',
  overall: 'Overall',
  up: 'Up to {n}-back next.',
  down: 'Down to {n}-back next.',
  same: 'Staying at {n}-back.',
  again: 'Next session',
  settings: 'Settings',
  date: 'Date',
  gridLabel: '3 by 3 grid',
  seconds: '{s} s',
  chartLabel: 'N level over your last {count} sessions. The table below lists them.',
  sessions: 'Sessions',
};

export type Key = keyof typeof en;

const fi: Record<Key, string> = {
  mute: 'Mykistä',
  unmute: 'Poista mykistys',
  pause: 'Tauko',
  language: 'Kieli',
  intro:
    'Joka kierroksella syttyy yksi ruutu ja kuuluu yksi kirjain. Vastaa, kun jompikumpi on sama kuin N kierrosta sitten (N = {n}). Molemmat voivat täsmätä yhtä aikaa.',
  introPosition: 'ruutu täsmää',
  introAudio: 'kirjain täsmää',
  level: 'N-taso',
  levelHint: 'Kuinka monen kierroksen taakse verrataan',
  adaptive: 'Mukautuva',
  adaptiveHint: 'Nousee, kun molemmat ovat vähintään 80 %, laskee, kun kokonaistulos on alle 50 %',
  on: 'Päällä',
  off: 'Pois',
  pace: 'Sekuntia kierrosta kohti',
  length: 'Kierroksia',
  lengthHint: 'Lisäksi N aloituskierrosta',
  sound: 'Ääni',
  voice: 'Kirjaimet',
  tones: 'Sävelet',
  start: 'Aloita',
  space: 'Välilyönti',
  progression: 'N-taso harjoituksittain',
  noHistory: 'Kun olet tehnyt yhden harjoituksen, N-tasosi kehitys näkyy tässä.',
  clear: 'Tyhjennä historia',
  clearConfirm: 'Poistetaanko kaikki?',
  position: 'Sijainti',
  audio: 'Ääni',
  positionMatch: 'Sama sijainti',
  audioMatch: 'Sama ääni',
  hit: 'Osuma',
  miss: 'Ohi meni',
  false: 'Väärä hälytys',
  pressed: 'Painettu',
  getReady: 'Alkaa: {s}',
  memorise: 'Paina mieleen',
  trial: 'Kierros {i}/{total}',
  paused: 'Tauko',
  pausedHint: 'Nykyinen kierros toistetaan, kun jatkat.',
  resume: 'Jatka',
  quit: 'Lopeta tallentamatta',
  mutedNote: 'Mykistetty: kirjaimet näkyvät tässä',
  tonesNote: 'Puhe ei ole käytettävissä, joten kirjaimet kuuluvat sävelinä',
  session: 'Harjoitus valmis',
  accuracy: 'Tarkkuus',
  hits: 'Osumat',
  misses: 'Ohi menneet',
  falseAlarms: 'Väärät hälytykset',
  response: 'Vasteaika (ka.)',
  overall: 'Yhteensä',
  up: 'Seuraavaksi noustaan tasolle {n}.',
  down: 'Seuraavaksi lasketaan tasolle {n}.',
  same: 'Jatketaan tasolla {n}.',
  again: 'Seuraava harjoitus',
  settings: 'Asetukset',
  date: 'Päivä',
  gridLabel: '3 × 3 -ruudukko',
  seconds: '{s} s',
  chartLabel: 'N-taso viimeisten harjoitusten ajalta ({count}). Harjoitukset on lueteltu alla olevassa taulukossa.',
  sessions: 'Harjoitukset',
};

const dictionaries: Record<Language, Record<Key, string>> = { en, fi };
let language: Language = 'en';

export const isLanguage = (v: unknown): v is Language => LANGUAGES.includes(v as Language);

/** First supported language in the browser's preference order. */
export function detectLanguage(): Language {
  for (const tag of navigator.languages ?? []) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return 'en';
}

export const currentLanguage = (): Language => language;

export function t(key: Key, values: Record<string, string | number> = {}): string {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** Switches language and refreshes all static text marked with `data-i18n`. */
export function setLanguage(next: Language): void {
  language = next;
  document.documentElement.lang = next;
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n as Key)));
  document
    .querySelectorAll<HTMLElement>('[data-i18n-label]')
    .forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel as Key)));
}

export const formatNumber = (value: number, digits = 0): string =>
  new Intl.NumberFormat(language, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

export const formatPercent = (value: number): string =>
  new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(value);

export const formatDate = (at: number): string =>
  new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(at);
