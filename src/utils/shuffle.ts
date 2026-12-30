export const VISUAL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

/**
 * Deterministic FNV-1a hash + Mulberry32 + Fisher-Yates shuffle.
 * Keeps option positions fair across A/B/C/D without flickering on re-render,
 * and produces a fresh order whenever the seed salt increments (e.g. on retry).
 */
export function shuffleWithSeed<T>(items: readonly T[], seedStr: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const nextRand = () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
