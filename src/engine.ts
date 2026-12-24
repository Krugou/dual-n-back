export const LETTERS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'] as const;
export const CELLS = 9;
export const MIN_N = 1;
export const MAX_N = 9;
export const STEP_UP_AT = 0.8;
export const STEP_DOWN_BELOW = 0.5;

export type Stream = 'position' | 'audio';
export type Outcome = 'hit' | 'miss' | 'false' | 'none';
export type Rng = () => number;

export interface Trial {
  position: number;
  letter: number;
  /** Whether each stream matches the trial N back. Always false for the first N trials. */
  positionMatch: boolean;
  audioMatch: boolean;
}

export interface Tally {
  hits: number;
  misses: number;
  falseAlarms: number;
  /** Sum of response times for hits, in ms. */
  hitTime: number;
}

export const emptyTally = (): Tally => ({ hits: 0, misses: 0, falseAlarms: 0, hitTime: 0 });

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

/** A value in [0, size), avoiding `exclude` when given. */
function pick(size: number, rng: Rng, exclude?: number): number {
  if (exclude === undefined) return Math.floor(rng() * size);
  const value = Math.floor(rng() * (size - 1));
  return value >= exclude ? value + 1 : value;
}

/**
 * Builds `n` lead-in trials plus `scored` trials. Of the scored trials, 20% match on
 * position only, 20% on audio only and 10% on both; the rest match on neither.
 */
export function generateTrials(n: number, scored: number, rng: Rng = Math.random): Trial[] {
  const single = Math.round(scored * 0.2);
  const both = Math.round(scored * 0.1);
  const plan = shuffle(
    Array.from({ length: scored }, (_, i) => ({
      positionMatch: i < single + both,
      audioMatch: i >= single && i < single * 2 + both,
    })),
    rng,
  );

  const trials: Trial[] = [];
  for (let i = 0; i < n + scored; i++) {
    const back = trials[i - n];
    const kind = plan[i - n];
    if (!back || !kind) {
      trials.push({
        position: pick(CELLS, rng),
        letter: pick(LETTERS.length, rng),
        positionMatch: false,
        audioMatch: false,
      });
      continue;
    }
    trials.push({
      ...kind,
      position: kind.positionMatch ? back.position : pick(CELLS, rng, back.position),
      letter: kind.audioMatch ? back.letter : pick(LETTERS.length, rng, back.letter),
    });
  }
  return trials;
}

/** `responseTime` is null when the player did not respond. */
export function judge(isMatch: boolean, responseTime: number | null): Outcome {
  if (responseTime === null) return isMatch ? 'miss' : 'none';
  return isMatch ? 'hit' : 'false';
}

export function record(tally: Tally, outcome: Outcome, responseTime: number | null): void {
  if (outcome === 'hit') {
    tally.hits++;
    tally.hitTime += responseTime ?? 0;
  } else if (outcome === 'miss') tally.misses++;
  else if (outcome === 'false') tally.falseAlarms++;
}

export const combine = (a: Tally, b: Tally): Tally => ({
  hits: a.hits + b.hits,
  misses: a.misses + b.misses,
  falseAlarms: a.falseAlarms + b.falseAlarms,
  hitTime: a.hitTime + b.hitTime,
});

/** Correct rejections are left out, so never responding scores 0 rather than ~70%. */
export function accuracy(t: Tally): number {
  const total = t.hits + t.misses + t.falseAlarms;
  return total === 0 ? 1 : t.hits / total;
}

export const averageResponse = (t: Tally): number | null => (t.hits ? t.hitTime / t.hits : null);

export function nextLevel(n: number, position: Tally, audio: Tally): number {
  if (accuracy(position) >= STEP_UP_AT && accuracy(audio) >= STEP_UP_AT) return Math.min(MAX_N, n + 1);
  if (accuracy(combine(position, audio)) < STEP_DOWN_BELOW) return Math.max(MIN_N, n - 1);
  return n;
}
