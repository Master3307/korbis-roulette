import { neighbourPlan } from './neighbours';
import { WHEEL_ORDER } from './roulette';

describe('neighbourPlan (smart 2·2 neighbour calls)', () => {
  it('finds "17 with neighbours" when 2 25 17 34 6 are all in the pool', () => {
    const p = neighbourPlan([6, 34, 17, 25, 2, 11]);
    expect(p.calls).toEqual([{ center: 17, covers: [2, 25, 17, 34, 6], missing: [] }]);
    expect(p.singles).toEqual([11]);
    expect(p.coveredBy.get(25)).toBe(0);
  });

  it('still shows a call when 4 of the 5 pockets are in the pool', () => {
    const p = neighbourPlan([2, 25, 17, 34]);
    // two windows tie; the one that starts first on the wheel wins
    expect(p.calls).toEqual([{ center: 25, covers: [21, 2, 25, 17, 34], missing: [21] }]);
    expect(p.singles).toEqual([]);
  });

  it('shows a call for 3 of 5, but not for 2 of 5', () => {
    expect(neighbourPlan([2, 17, 6]).calls.length).toBe(1);
    expect(neighbourPlan([2, 6]).calls).toEqual([]);
    expect(neighbourPlan([2, 6]).singles).toEqual([2, 6]);
  });

  it('works across the 0 / 26 wrap-around of the wheel', () => {
    const p = neighbourPlan([3, 26, 0, 32, 15]);
    expect(p.calls).toEqual([{ center: 0, covers: [3, 26, 0, 32, 15], missing: [] }]);
    expect(p.singles).toEqual([]);
  });

  it('cuts a long stretch into several non-overlapping calls', () => {
    const run = WHEEL_ORDER.slice(1, 12); // 11 pockets in a row
    const p = neighbourPlan(run);
    expect(p.calls.map((c) => c.center)).toEqual([WHEEL_ORDER[3], WHEEL_ORDER[8]]);
    const covered = p.calls.flatMap((c) => c.covers);
    expect(new Set(covered).size).toBe(covered.length);
  });

  it('every pool number is either covered once or a single', () => {
    const pool = [17, 5, 32, 0, 8, 23, 11, 36, 2, 25, 14, 9, 1, 30, 4, 19, 6, 27, 13, 34, 21, 15, 22, 3];
    const p = neighbourPlan(pool);
    const covered = p.calls.flatMap((c) => c.covers.filter((n) => pool.includes(n)));
    expect([...covered, ...p.singles].sort((a, b) => a - b)).toEqual([...pool].sort((a, b) => a - b));
  });

  it('handles an empty pool and a pool of 36', () => {
    expect(neighbourPlan([])).toEqual({ calls: [], singles: [], coveredBy: new Map() });
    const all36 = WHEEL_ORDER.filter((n) => n !== 0);
    const p = neighbourPlan(all36);
    expect(p.calls.length).toBe(7);
    expect(p.singles.length).toBe(1);
  });
});
