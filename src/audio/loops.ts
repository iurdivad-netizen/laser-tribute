import type { Mood } from './music';

const bars = (n: number, bpm: number) => (n * 4 * 60) / bpm;

/**
 * The exact length of each looping track in seconds, and the places it may start from: the openings of its sections,
 * so a fight never begins in the middle of a phrase. The studio script composes to the same lengths.
 */
export const LOOPS: Record<Mood, { sec: number; entries: number[] }> = {
  calm: { sec: 64, entries: [0, 16, 32, 48] },
  action: { sec: bars(32, 138), entries: [0, bars(8, 138), bars(24, 138)] },
  planet: { sec: bars(24, 72), entries: [0, bars(8, 72), bars(16, 72)] },
  base: { sec: bars(20, 80), entries: [0, bars(4, 80), bars(10, 80)] },
};
/** Each loop's file starts this long before the loop does and ends this long after it: MP3 blurs the edges of a file. */
export const LOOP_PAD = 0.25;
