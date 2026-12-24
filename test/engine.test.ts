import { describe, expect, it } from 'vitest';
import {
  accuracy, averageResponse, CELLS, emptyTally, generateTrials, judge, LETTERS, nextLevel, record, type Tally,
} from '../src/engine';

const tally = (hits: number, misses: number, falseAlarms: number): Tally => ({ hits, misses, falseAlarms, hitTime: hits * 500 });

describe('generateTrials', () => {
  it('flags exactly the trials that match N back, with the planned number of targets', () => {
    for (let n = 1; n <= 9; n++) {
      for (const scored of [20, 30, 40, 50]) {
        const trials = generateTrials(n, scored);
        expect(trials).toHaveLength(n + scored);
        trials.forEach((t, i) => {
          expect(t.position).toBeGreaterThanOrEqual(0);
          expect(t.position).toBeLessThan(CELLS);
          expect(LETTERS[t.letter]).toBeDefined();
          const back = trials[i - n];
          expect(t.positionMatch).toBe(!!back && back.position === t.position);
          expect(t.audioMatch).toBe(!!back && back.letter === t.letter);
        });
        expect(trials.filter((t) => t.positionMatch)).toHaveLength(scored * 0.3);
        expect(trials.filter((t) => t.audioMatch)).toHaveLength(scored * 0.3);
        expect(trials.filter((t) => t.audioMatch && t.positionMatch)).toHaveLength(scored * 0.1);
      }
    }
  });
});

describe('scoring', () => {
  it('judges all four outcomes', () => {
    expect(judge(true, 400)).toBe('hit');
    expect(judge(true, null)).toBe('miss');
    expect(judge(false, 400)).toBe('false');
    expect(judge(false, null)).toBe('none');
  });

  it('averages response time over hits only', () => {
    const t = emptyTally();
    record(t, 'hit', 400);
    record(t, 'hit', 600);
    record(t, 'false', 5000);
    record(t, 'none', null);
    expect(averageResponse(t)).toBe(500);
    expect(accuracy(t)).toBeCloseTo(2 / 3);
    expect(averageResponse(emptyTally())).toBeNull();
  });

  it('scores a player who never responds at zero', () => {
    expect(accuracy(tally(0, 6, 0))).toBe(0);
  });
});

describe('nextLevel', () => {
  it('steps up only when both streams reach 80%', () => {
    expect(nextLevel(2, tally(4, 1, 0), tally(4, 0, 1))).toBe(3);
    expect(nextLevel(2, tally(6, 0, 0), tally(3, 3, 0))).toBe(2);
  });
  it('steps down below 50% overall and holds at 50%', () => {
    expect(nextLevel(3, tally(2, 4, 0), tally(2, 4, 0))).toBe(2);
    expect(nextLevel(3, tally(3, 3, 0), tally(3, 3, 0))).toBe(3);
  });
  it('stays within 1 to 9', () => {
    expect(nextLevel(1, tally(0, 6, 0), tally(0, 6, 0))).toBe(1);
    expect(nextLevel(9, tally(6, 0, 0), tally(6, 0, 0))).toBe(9);
  });
});
