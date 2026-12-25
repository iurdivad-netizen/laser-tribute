import { describe, expect, it } from 'vitest';
import { BUSES, BUS_GAIN, BUS_OF, PITCH_SPREAD_CENTS, SOUND_NAMES } from '../src/audio/effects';
import { readySound } from './fakeaudio';

describe('pitch variation', () => {
  it('a rifle shot is detuned by the random number: low end, middle and high end', async () => {
    const spread = PITCH_SPREAD_CENTS.rifle!;
    for (const [dice, cents] of [[0, -spread], [0.5, 0], [1, spread]]) {
      const { sound, effects } = await readySound(() => dice);
      sound.play('rifle');
      expect(effects()[0].playbackRate.value).toBeCloseTo(2 ** (cents / 1200), 6);
    }
  });

  it('cues and jingles are never detuned, whatever the dice say', async () => {
    const { sound, effects } = await readySound(() => 1);
    for (const name of ['click', 'error', 'win', 'lose', 'alert', 'pickup', 'heal', 'scan', 'crit', 'reload', 'empty'] as const) {
      expect(PITCH_SPREAD_CENTS[name]).toBeUndefined();
      sound.play(name);
      expect(effects().at(-1)!.playbackRate.value, name).toBe(1);
    }
  });

  it('keeps every spread within a semitone', () => {
    for (const v of Object.values(PITCH_SPREAD_CENTS)) expect(v!).toBeLessThanOrEqual(100);
  });
});

describe('mix groups', () => {
  it('has one gain per group, at the group level times the player\'s volume', async () => {
    const { gains } = await readySound();
    expect(gains.slice(1, 3).map((g) => g.gain.at(1))).toEqual(BUSES.map((b) => expect.closeTo(BUS_GAIN[b] * 0.5, 5)));
  });

  it('puts every sound in exactly one group', () => {
    for (const name of SOUND_NAMES) expect(BUSES).toContain(BUS_OF[name]);
  });
});
