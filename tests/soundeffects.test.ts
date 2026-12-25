import { describe, expect, it } from 'vitest';
import { takesOf } from '../src/audio/bank';
import { PITCH_SPREAD_CENTS, SOUND_NAMES, STINGER_NAMES } from '../src/audio/effects';
import { LOOPS, LOOP_PAD } from '../src/audio/loops';
import { MOODS } from '../src/audio/music';

const DATA = import.meta.glob<string>('../src/audio/files/*.mp3', { eager: true, query: '?inline', import: 'default' });
const bytes = new Map(Object.entries(DATA).map(([path, url]) => [path.split('/').pop()!, Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))]));
const files = [...bytes.keys()];

/** An MP3's length in seconds, from its frames (44.1 kHz, 1152 samples each). */
function seconds(file: string): number {
  const b = bytes.get(file)!;
  const RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  let at = b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) : 0;
  let frames = 0;
  while (at + 4 <= b.length && b[at] === 0xff && (b[at + 1] & 0xfe) === 0xfa) {
    at += Math.floor((144000 * RATES[b[at + 2] >> 4]) / 44100) + ((b[at + 2] >> 1) & 1);
    frames += 1;
  }
  return (frames * 1152) / 44100;
}

describe('the baked audio', () => {
  it('has a file for every effect, stinger and mood, and no stray ones', () => {
    const names = [...SOUND_NAMES, ...STINGER_NAMES, ...MOODS];
    for (const n of names) expect(takesOf(n).length, n).toBeGreaterThan(0);
    const known = new Set(names.flatMap((n) => takesOf(n)));
    expect(known.size).toBe(files.length);
  });

  it('has several takes of every sound that repeats in a fight', () => {
    for (const n of Object.keys(PITCH_SPREAD_CENTS)) expect(takesOf(n).length, n).toBeGreaterThan(1);
  });

  it('keeps effects short and the endings longer', () => {
    for (const f of files.filter((x) => SOUND_NAMES.some((n) => x === `${n}.mp3` || x.startsWith(`${n}-`)))) expect(seconds(f), f).toBeLessThan(7.5);
    for (const n of STINGER_NAMES) expect(seconds(`${n}.mp3`), n).toBeGreaterThan(8);
  });

  it('gives every loop its full length plus the padding on both sides', () => {
    for (const m of MOODS) {
      const { sec, entries } = LOOPS[m];
      expect(seconds(`${m}.mp3`), m).toBeGreaterThanOrEqual(sec + LOOP_PAD * 2);
      for (const e of entries) expect(e, m).toBeLessThan(sec);
    }
  });

  it('stays small enough to download on a phone', () => {
    const size = files.reduce((n, f) => n + bytes.get(f)!.length, 0);
    expect(size).toBeLessThan(9_000_000);
  });
});
