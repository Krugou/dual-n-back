import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { Voice } from './audio';
import { drawChart } from './chart';
import {
  accuracy, averageResponse, combine, emptyTally, generateTrials, judge, LETTERS, MAX_N, MIN_N, nextLevel, record,
  type Outcome, type Stream, type Tally, type Trial,
} from './engine';
import { formatDate, formatNumber, formatPercent, isLanguage, setLanguage, t, type Key } from './i18n';
import {
  INTERVALS, LENGTHS, loadHistory, loadSettings, saveHistory, saveSettings, type SessionRecord, type Settings,
} from './storage';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const LIT_MS = 500;
/** End of every trial, reserved for showing the outcome. */
const FEEDBACK_MS = 500;
const COUNTDOWN_S = 3;
const STREAMS: Stream[] = ['position', 'audio'];

type Screen = 'setup' | 'play' | 'summary';
type Phase = 'idle' | 'countdown' | 'trial' | 'feedback' | 'paused';
type PadState = 'idle' | 'waiting' | 'pressed' | Exclude<Outcome, 'none'>;

const settings: Settings = loadSettings();
let history: SessionRecord[] = loadHistory();
const voice = new Voice();
let screen: Screen = 'setup';

const cells = Array.from({ length: 9 }, () => document.createElement('i'));
$('grid').append(...cells);
const pads: Record<Stream, HTMLElement> = { position: $('pad-position'), audio: $('pad-audio') };

// ---------- Session ----------

let phase: Phase = 'idle';
let trials: Trial[] = [];
let level = settings.n;
let index = 0;
let shownAt = 0;
let countdown = 0;
let responses: Record<Stream, number | null> = { position: null, audio: null };
let tallies: Record<Stream, Tally> = { position: emptyTally(), audio: emptyTally() };
let padStates: Record<Stream, PadState> = { position: 'idle', audio: 'idle' };
let stepTimer = 0;
let lightTimer = 0;
/** Invalidates async work belonging to a session that has since ended. */
let run = 0;

function clearTimers(): void {
  clearTimeout(stepTimer);
  clearTimeout(lightTimer);
}

function clearStimulus(): void {
  cells.forEach((c) => c.classList.remove('lit'));
  $('letter').textContent = '';
}

function setPad(stream: Stream, state: PadState): void {
  padStates[stream] = state;
  const pad = pads[stream];
  pad.dataset.state = state;
  const word: Partial<Record<PadState, Key>> = { pressed: 'pressed', hit: 'hit', miss: 'miss', false: 'false' };
  const key = word[state];
  pad.querySelector('.pad-result')!.textContent = key ? t(key) : '';
}

function renderPlay(): void {
  const status =
    phase === 'countdown' ? t('getReady', { s: countdown })
    : phase === 'paused' ? t('paused')
    : phase === 'idle' ? ''
    : `N = ${level} · ${t('trial', { i: Math.min(index + 1, trials.length), total: trials.length })}` +
      (index < level ? ` · ${t('memorise')}` : '');
  $('status').textContent = status;
  STREAMS.forEach((s) => setPad(s, padStates[s]));
  $('audio-note').textContent =
    voice.muted ? t('mutedNote') : voice.useTones && settings.sound === 'voice' ? t('tonesNote') : '';
}

async function startSession(): Promise<void> {
  const id = ++run;
  clearTimers();
  level = settings.n;
  trials = generateTrials(level, settings.length);
  tallies = { position: emptyTally(), audio: emptyTally() };
  index = 0;
  $('paused').hidden = true;
  show('play');
  beginCountdown();
  await voice.prepare(settings.sound === 'tones');
  if (id === run) renderPlay();
}

function beginCountdown(): void {
  clearStimulus();
  padStates = { position: 'waiting', audio: 'waiting' };
  phase = 'countdown';
  countdown = COUNTDOWN_S;
  const tick = () => {
    renderPlay();
    stepTimer = window.setTimeout(() => (--countdown > 0 ? tick() : presentTrial()), 1000);
  };
  tick();
}

function presentTrial(): void {
  const trial = trials[index];
  if (!trial) return finishSession();
  phase = 'trial';
  responses = { position: null, audio: null };
  const state = index < level ? 'waiting' : 'idle';
  padStates = { position: state, audio: state };
  clearStimulus();
  renderPlay();
  cells[trial.position]!.classList.add('lit');
  voice.play(trial.letter);
  if (voice.muted) $('letter').textContent = LETTERS[trial.letter]!;
  shownAt = performance.now();
  lightTimer = window.setTimeout(clearStimulus, LIT_MS);
  stepTimer = window.setTimeout(closeTrial, settings.interval - FEEDBACK_MS);
}

function respond(stream: Stream): void {
  if (phase !== 'trial' || index < level || responses[stream] !== null) return;
  responses[stream] = performance.now() - shownAt;
  setPad(stream, 'pressed');
}

function closeTrial(): void {
  const trial = trials[index]!;
  phase = 'feedback';
  if (index >= level) {
    for (const stream of STREAMS) {
      const outcome = judge(stream === 'position' ? trial.positionMatch : trial.audioMatch, responses[stream]);
      record(tallies[stream], outcome, responses[stream]);
      setPad(stream, outcome === 'none' ? 'idle' : outcome);
    }
  }
  stepTimer = window.setTimeout(() => {
    index++;
    presentTrial();
  }, FEEDBACK_MS);
}

function pause(): void {
  if (phase === 'idle' || phase === 'paused') return;
  clearTimers();
  // A trial shown in feedback is already scored; any other replays from its start.
  if (phase === 'feedback') index++;
  phase = 'paused';
  voice.stop();
  clearStimulus();
  padStates = { position: 'waiting', audio: 'waiting' };
  renderPlay();
  $('paused').hidden = false;
  $('resume').focus();
}

function resume(): void {
  if (phase !== 'paused') return;
  $('paused').hidden = true;
  if (index >= trials.length) finishSession();
  else beginCountdown();
}

function endSession(): void {
  run++;
  clearTimers();
  voice.stop();
  clearStimulus();
  phase = 'idle';
  $('status').textContent = '';
}

function finishSession(): void {
  endSession();
  history.push({ at: Date.now(), n: level, position: tallies.position, audio: tallies.audio });
  saveHistory(history);
  if (settings.adaptive) {
    settings.n = nextLevel(level, tallies.position, tallies.audio);
    saveSettings(settings);
  }
  show('summary');
  $('summary-title').focus();
}

function quit(): void {
  endSession();
  show('setup');
}

// ---------- Screens ----------

function show(next: Screen): void {
  screen = next;
  document.body.dataset.screen = next;
  for (const id of ['setup', 'play', 'summary'] as const) $(id).hidden = id !== next;
  if (next === 'setup') renderSetup();
  if (next === 'summary') renderSummary();
  if (next !== 'play') renderHistory();
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function field<T extends string | number | boolean>(
  name: string, label: Key, hint: Key | null, options: { value: T; label: string }[], value: T, onPick: (v: T) => void,
): HTMLElement {
  const set = element('fieldset');
  const legend = element('legend', '', t(label));
  const row = element('div', 'options');
  options.forEach((option, i) => {
    const wrap = element('label');
    const input = element('input');
    input.type = 'radio';
    input.name = name;
    input.id = `${name}-${i}`;
    input.checked = option.value === value;
    input.onchange = () => {
      onPick(option.value);
      saveSettings(settings);
    };
    wrap.append(input, element('span', '', option.label));
    row.append(wrap);
  });
  set.append(legend, row);
  if (hint) {
    const note = element('p', 'hint', t(hint));
    note.id = `${name}-hint`;
    set.setAttribute('aria-describedby', note.id);
    set.append(note);
  }
  return set;
}

function renderIntro(): void {
  $('intro').textContent = t('intro', { n: settings.n });
}

function renderSetup(): void {
  renderIntro();
  const levels = Array.from({ length: MAX_N - MIN_N + 1 }, (_, i) => MIN_N + i);
  $('fields').replaceChildren(
    field('n', 'level', 'levelHint', levels.map((v) => ({ value: v, label: String(v) })), settings.n, (v) => {
      settings.n = v;
      renderIntro();
    }),
    field('adaptive', 'adaptive', 'adaptiveHint',
      [{ value: true, label: t('on') }, { value: false, label: t('off') }], settings.adaptive, (v) => (settings.adaptive = v)),
    field('interval', 'pace', null,
      INTERVALS.map((v) => ({ value: v, label: formatNumber(v / 1000, 1) })), settings.interval, (v) => (settings.interval = v)),
    field('length', 'length', 'lengthHint',
      LENGTHS.map((v) => ({ value: v, label: String(v) })), settings.length, (v) => (settings.length = v)),
    field('sound', 'sound', null,
      [{ value: 'voice' as const, label: t('voice') }, { value: 'tones' as const, label: t('tones') }],
      settings.sound, (v) => (settings.sound = v)),
  );
}

function tableRow(tag: 'th' | 'td', values: string[]): HTMLTableRowElement {
  const tr = element('tr');
  values.forEach((value, i) => {
    const cell = element(i === 0 ? 'th' : tag, '', value);
    if (cell.tagName === 'TH') cell.setAttribute('scope', tag === 'th' ? 'col' : 'row');
    tr.append(cell);
  });
  return tr;
}

function renderSummary(): void {
  const last = history.at(-1);
  if (!last) return;
  const overall = combine(last.position, last.audio);
  $('score').textContent = formatPercent(accuracy(overall));
  $('score-level').textContent = `N = ${last.n}`;
  const next = settings.n;
  $('verdict').textContent = settings.adaptive ? t(next > last.n ? 'up' : next < last.n ? 'down' : 'same', { n: next }) : '';

  const columns = [last.position, last.audio, overall];
  const response = (tally: Tally) => {
    const ms = averageResponse(tally);
    return ms === null ? '–' : t('seconds', { s: formatNumber(ms / 1000, 2) });
  };
  const head = element('thead');
  head.append(tableRow('th', ['', t('position'), t('audio'), t('overall')]));
  const body = element('tbody');
  body.append(
    tableRow('td', [t('accuracy'), ...columns.map((c) => formatPercent(accuracy(c)))]),
    tableRow('td', [t('hits'), ...columns.map((c) => String(c.hits))]),
    tableRow('td', [t('misses'), ...columns.map((c) => String(c.misses))]),
    tableRow('td', [t('falseAlarms'), ...columns.map((c) => String(c.falseAlarms))]),
    tableRow('td', [t('response'), ...columns.map(response)]),
  );
  $('breakdown').replaceChildren(head, body);
}

const chartResize = new ResizeObserver((entries) => {
  for (const entry of entries) drawChart(entry.target as HTMLElement, history);
});

function renderHistory(): void {
  chartResize.disconnect();
  const host = document.querySelector<HTMLElement>(`#${screen} [data-history]`);
  if (!host) return;
  host.replaceChildren(element('h2', '', t('progression')));
  if (!history.length) {
    host.append(element('p', 'empty', t('noHistory')));
    return;
  }

  const chart = element('div', 'chart');
  const scroller = element('div', 'sessions');
  scroller.tabIndex = 0;
  scroller.setAttribute('role', 'region');
  scroller.setAttribute('aria-label', t('sessions'));
  const table = element('table');
  const head = element('thead');
  head.append(tableRow('th', ['#', t('date'), 'N', t('position'), t('audio')]));
  const body = element('tbody');
  for (let i = history.length - 1; i >= 0; i--) {
    const s = history[i]!;
    body.append(tableRow('td', [
      String(i + 1), formatDate(s.at), String(s.n), formatPercent(accuracy(s.position)), formatPercent(accuracy(s.audio)),
    ]));
  }
  table.append(head, body);
  scroller.append(table);
  host.append(chart, scroller);

  if (screen === 'setup') {
    const clear = element('button', 'clear', t('clear'));
    clear.type = 'button';
    let armed = false;
    clear.onclick = () => {
      if (!armed) {
        armed = true;
        clear.textContent = t('clearConfirm');
        return;
      }
      history = [];
      saveHistory(history);
      renderHistory();
    };
    clear.onblur = () => {
      armed = false;
      clear.textContent = t('clear');
    };
    host.append(clear);
  }
  chartResize.observe(chart);
}

// ---------- Input ----------

function renderMute(): void {
  document.body.toggleAttribute('data-muted', voice.muted);
  $('mute-label').textContent = t(voice.muted ? 'unmute' : 'mute');
}

function toggleMute(): void {
  settings.muted = voice.muted = !voice.muted;
  if (voice.muted) voice.stop();
  saveSettings(settings);
  renderMute();
  if (screen === 'play') renderPlay();
}

function applyLanguage(): void {
  voice.language = settings.language;
  setLanguage(settings.language);
  document.querySelectorAll<HTMLElement>('[data-language]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.language === settings.language)));
  renderMute();
  if (screen === 'play') renderPlay();
  else show(screen);
}

document.querySelectorAll<HTMLElement>('[data-language]').forEach((button) => {
  button.onclick = () => {
    const next = button.dataset.language;
    if (!isLanguage(next) || next === settings.language) return;
    // The spoken alphabet would change under the player mid-trial.
    pause();
    settings.language = next;
    saveSettings(settings);
    applyLanguage();
  };
});

for (const stream of STREAMS) {
  // pointerdown rather than click, so response times are not inflated by the release.
  pads[stream].addEventListener('pointerdown', (e) => {
    if (e.button === 0) respond(stream);
  });
  // Assistive tech and keyboard activation send a click with no pointer.
  pads[stream].addEventListener('click', (e) => {
    if (e.detail === 0) respond(stream);
  });
}

$('settings').addEventListener('submit', (e) => {
  e.preventDefault();
  void startSession();
});
$('again').onclick = () => void startSession();
$('to-settings').onclick = () => show('setup');
$('pause').onclick = pause;
$('resume').onclick = resume;
$('quit').onclick = quit;
$('mute').onclick = toggleMute;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

/** The typed letter, or the physical key's letter on non-Latin layouts. */
function keyName(e: KeyboardEvent): string {
  const key = e.key.toLowerCase();
  return key.length === 1 && key > '\u024f' && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : key;
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const key = keyName(e);
  if (key === 'm') return toggleMute();

  // Let a focused button handle its own Space or Enter, except during play.
  const target = e.target as HTMLElement;
  const onButton = target instanceof HTMLButtonElement;
  if ((key === ' ' || key === 'enter') && onButton && !(screen === 'play' && phase !== 'paused')) return;

  if (screen === 'play') {
    if (phase === 'paused') {
      if (key === ' ' || key === 'escape') {
        e.preventDefault();
        resume();
      } else if (key === 'q') quit();
      return;
    }
    if (key === 'a') respond('position');
    else if (key === 'l') respond('audio');
    else if (key === ' ' || key === 'escape') {
      e.preventDefault();
      pause();
    }
    return;
  }

  if (key === ' ') {
    e.preventDefault();
    void startSession();
  } else if (screen === 'summary' && key === 'escape') {
    show('setup');
  } else if (screen === 'setup' && /^[1-9]$/.test(key)) {
    settings.n = Number(key);
    saveSettings(settings);
    renderSetup();
  }
});

voice.muted = settings.muted;
applyLanguage();
