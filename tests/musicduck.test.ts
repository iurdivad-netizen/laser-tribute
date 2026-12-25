import { describe, expect, it } from 'vitest';
import { DUCK_DEPTH, MUSIC_GAIN, Music } from '../src/audio/music';
import { fakeAudio } from './fakeaudio';

function make() {
  const { ctx, gains } = fakeAudio();
  const music = new Music(ctx, {}, () => Promise.resolve(null));
  music.setLevel(0.5);
  return { music, out: gains[0].gain, at: (t: number) => { ctx.currentTime = t; } };
}
const FULL = 0.5 * MUSIC_GAIN;

describe('ducking', () => {
  it('dips the music for the stinger and brings it back', () => {
    const { music, out, at } = make();
    at(10);
    music.duck(3);
    expect(out.at(9.9)).toBeCloseTo(FULL, 4);
    expect(out.at(11)).toBeCloseTo(FULL * DUCK_DEPTH, 4);
    expect(out.at(12.9)).toBeCloseTo(FULL * DUCK_DEPTH, 4);
    expect(out.at(16)).toBeCloseTo(FULL, 3);
  });

  it('stays silent when muted during a duck: the old recovery must not bring the music back', () => {
    const { music, out, at } = make();
    at(10);
    music.duck(3.2);
    at(11);
    music.setLevel(0);
    for (const t of [11.5, 12, 13.3, 14.5, 15, 20]) expect(out.at(t), `t=${t}`).toBeLessThan(0.001);
  });

  it('keeps the duck going at a new level, and recovers to that level', () => {
    const { music, out, at } = make();
    at(10);
    music.duck(3.2);
    at(11);
    music.setLevel(0.1);
    expect(out.at(12)).toBeCloseTo(0.1 * MUSIC_GAIN * DUCK_DEPTH, 4);
    expect(out.at(17)).toBeCloseTo(0.1 * MUSIC_GAIN, 3);
  });

  it('a short duck inside a long one does not end it early', () => {
    const { music, out, at } = make();
    at(10);
    music.duck(8);
    at(11);
    music.duck(1);
    expect(out.at(17.9)).toBeCloseTo(FULL * DUCK_DEPTH, 4);
  });

  it('sets the level at once when no duck is playing, and does not revive a finished one', () => {
    const { music, out, at } = make();
    at(10);
    music.duck(1);
    at(20);
    music.setLevel(0.2);
    expect(out.at(20.5)).toBeCloseTo(0.2 * MUSIC_GAIN, 5);
    expect(out.at(30)).toBeCloseTo(0.2 * MUSIC_GAIN, 5);
  });
});
