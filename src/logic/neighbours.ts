import { WHEEL_ORDER } from './roulette';

/** Casino standard: a number with 2 neighbours on each side = 5 pockets. */
export const NB_SIDE = 2;

export interface NeighbourCall {
  /** The number you announce ("17 mit Nachbarn"). */
  center: number;
  /** The pockets it covers, in wheel order (left … center … right). */
  covers: number[];
  /** Covered pockets that are NOT in the pool (extra chips). */
  missing: number[];
}

export interface NeighbourPlan {
  calls: NeighbourCall[];
  /** Pool numbers not covered by a call, ascending. */
  singles: number[];
  /** number -> index of the call that covers it (pool numbers only). */
  coveredBy: Map<number, number>;
}

/** A call needs at least this many of its 5 pockets in the pool. */
export const NB_MIN = 3;

/**
 * Smart neighbour detection: which pool numbers can be played as
 * "X mit Nachbarn" (X plus `side` neighbours left and right on the wheel)?
 * A block of 2·side+1 pockets counts when at least NB_MIN of them are in the
 * pool – the rest are shown as "missing" (the ball lands in that area anyway).
 * Blocks with the most pool numbers win; blocks never overlap.
 */
export function neighbourPlan(pool: readonly number[], side = NB_SIDE): NeighbourPlan {
  const inPool = new Set(pool);
  const block = 2 * side + 1;
  const W = WHEEL_ORDER.length;
  const taken = new Set<number>();
  const found: { at: number; covers: number[] }[] = [];

  for (let want = block; want >= Math.min(NB_MIN, block); want--) {
    for (let at = 0; at < W; at++) {
      const covers = Array.from({ length: block }, (_, d) => WHEEL_ORDER[(at + d) % W]);
      if (covers.some((n) => taken.has(n))) continue;
      if (covers.filter((n) => inPool.has(n)).length !== want) continue;
      covers.forEach((n) => taken.add(n));
      found.push({ at, covers });
    }
  }

  found.sort((a, b) => a.at - b.at);
  const coveredBy = new Map<number, number>();
  const calls = found.map(({ covers }, i) => {
    covers.forEach((n) => inPool.has(n) && coveredBy.set(n, i));
    return { center: covers[side], covers, missing: covers.filter((n) => !inPool.has(n)) };
  });
  const singles = [...inPool].filter((n) => !coveredBy.has(n)).sort((a, b) => a - b);
  return { calls, singles, coveredBy };
}
