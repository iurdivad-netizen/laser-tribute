import { describe, expect, it, vi } from 'vitest';
import { SOUND_NAMES, STINGER_NAMES } from '../src/audio/effects';
import { Music } from '../src/audio/music';
import { fileOf, readySound } from './fakeaudio';

const eleven = () => 11;

describe('playing a stinger', () => {
  it('is not a mission effect', () => {
    for (const name of STINGER_NAMES) expect(SOUND_NAMES as readonly string[]).not.toContain(name);
  });

  it('plays its file on the interface group once unlocked', async () => {
    for (const name of STINGER_NAMES) {
      const { sound, effects, gains } = await readySound();
      sound.stinger(name);
      expect(effects().map(fileOf)).toEqual([name]);
      expect(effects()[0].target!.target).toBe(gains[2]);
    }
  });

  it('does nothing when muted or at volume zero', async () => {
    const m = await readySound();
    m.sound.toggleMute();
    m.sound.stinger('victory');
    expect(m.effects()).toHaveLength(0);
    const q = await readySound();
    q.sound.changeVolume(-1);
    q.sound.stinger('defeat');
    expect(q.effects()).toHaveLength(0);
  });

  it('ignores a second stinger while one is playing, and plays again once it is over', async () => {
    const { sound, ctx, effects } = await readySound(undefined, undefined, eleven);
    sound.stinger('victory');
    sound.stinger('defeat');
    expect(effects()).toHaveLength(1);
    ctx.currentTime = 11.1;
    sound.stinger('defeat');
    expect(effects()).toHaveLength(2);
  });

  it('ducks the music for a stinger and for the sounds that take the stage, and for no other', async () => {
    const duck = vi.spyOn(Music.prototype, 'duck');
    const { sound } = await readySound(undefined, undefined, eleven);
    sound.play('explosion');
    expect(duck).not.toHaveBeenCalled();
    sound.play('win');
    sound.stinger('victory');
    expect(duck.mock.calls).toEqual([[11], [11]]);
    duck.mockRestore();
  });
});
