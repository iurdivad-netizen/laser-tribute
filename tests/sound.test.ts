import { describe, expect, it } from 'vitest';
import { takesOf } from '../src/audio/bank';
import { FAR_CUTOFF_HZ, MAX_VOICES, SETTINGS_KEY, Sound, leadIn, type StorageLike } from '../src/audio/sound';
import { VOLUME } from '../src/audio/mapping';
import { fakeAudio, fakeLoader, fileOf, noStore, readySound, settle } from './fakeaudio';

class FakeStorage implements StorageLike {
  data: Record<string, string> = {};
  getItem(k: string) { return this.data[k] ?? null; }
  setItem(k: string, v: string) { this.data[k] = v; }
}

const throwing: StorageLike = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); },
};

describe('locked, muted and missing audio', () => {
  it('does nothing before the first unlock', async () => {
    const audio = fakeAudio();
    const sound = new Sound(() => audio.ctx, noStore, Math.random, fakeLoader);
    await settle();
    sound.play('rifle');
    expect(audio.sources.length + audio.gains.length).toBe(0);
  });

  it('plays one take of the sound after unlock', async () => {
    const { sound, effects } = await readySound();
    sound.play('rifle');
    expect(effects()).toHaveLength(1);
    expect(fileOf(effects()[0])).toMatch(/^rifle-\d$/);
  });

  it('stays silent, without failing, while a sound is still loading or its file is missing', async () => {
    const audio = fakeAudio();
    const sound = new Sound(() => audio.ctx, noStore, Math.random, () => Promise.reject(new Error('offline')));
    sound.unlock();
    sound.play('rifle');
    await settle();
    sound.play('rifle');
    expect(audio.sources).toHaveLength(0);
  });

  it('muted starts nothing and silences what is playing; toggling back restores sound', async () => {
    const { sound, effects, gains } = await readySound();
    expect(sound.toggleMute()).toBe('Sound off');
    expect(gains[1].gain.at(1)).toBeCloseTo(0, 5); // the sfx group
    sound.play('rifle');
    expect(effects()).toHaveLength(0);
    expect(sound.toggleMute()).toBe('Sound on');
    expect(gains[1].gain.at(1)).toBeCloseTo(0.5, 5);
    sound.play('click');
    expect(effects()).toHaveLength(1);
  });

  it('with no audio engine every call is a silent no-op', () => {
    const sound = new Sound(() => null, noStore);
    expect(() => {
      sound.unlock();
      sound.play('explosion');
      sound.stinger('victory');
      sound.toggleMute();
      sound.changeVolume(0.1);
    }).not.toThrow();
  });

  it('unlock creates the context once and resumes a suspended one', () => {
    const { ctx } = fakeAudio();
    ctx.state = 'suspended';
    let created = 0;
    const sound = new Sound(() => { created += 1; return ctx; }, noStore);
    sound.unlock();
    sound.unlock();
    expect(created).toBe(1);
    expect(ctx.resumed).toBeGreaterThanOrEqual(1);
  });
});

describe('volume', () => {
  it('gives the sound its own level and the group the player\'s', async () => {
    const { sound, effects, gains } = await readySound();
    sound.play('rifle', 0.7);
    expect(effects()[0].target!.gain!.value).toBe(0.7);
    expect(gains[1].gain.at(1)).toBeCloseTo(0.5, 5);
    sound.changeVolume(0.3);
    expect(gains[1].gain.at(1)).toBeCloseTo(0.8, 5);
  });

  it('changeVolume steps by 0.1, clamps to 0 and 1 and reports the percentage', async () => {
    const { sound } = await readySound();
    expect(sound.changeVolume(0.1)).toBe('Volume 60%');
    expect(sound.volume).toBeCloseTo(0.6, 5);
    expect(sound.changeVolume(0.7)).toBe('Volume 100%');
    expect(sound.volume).toBe(1);
    expect(sound.changeVolume(-2)).toBe('Volume 0%');
    expect(sound.volume).toBe(0);
  });

  it('volume zero starts nothing', async () => {
    const { sound, effects } = await readySound();
    sound.changeVolume(-1);
    sound.play('explosion');
    expect(effects()).toHaveLength(0);
  });
});

describe('playing', () => {
  it('drops sounds beyond the voice limit and plays again once earlier ones have finished', async () => {
    const { sound, ctx, effects } = await readySound();
    for (let i = 0; i < MAX_VOICES + 8; i++) sound.play('explosion');
    expect(effects()).toHaveLength(MAX_VOICES);
    ctx.currentTime = 10;
    sound.play('explosion');
    expect(effects()).toHaveLength(MAX_VOICES + 1);
  });

  it('never plays the same take twice running, whatever the dice say', async () => {
    for (const dice of [0, 0.5, 0.999]) {
      const { sound, effects } = await readySound(() => dice);
      for (let i = 0; i < 6; i++) sound.play('step');
      const heard = effects().map(fileOf);
      for (let i = 1; i < heard.length; i++) expect(heard[i]).not.toBe(heard[i - 1]);
    }
  });

  it('waits for the delay', async () => {
    const { sound, ctx, effects } = await readySound();
    ctx.currentTime = 3;
    sound.play('hit', 1, 250);
    expect(effects()[0].started).toBeCloseTo(3.25, 6);
  });

  it('muffles a fight out of sight, but not a quiet footstep or a cue', async () => {
    const { sound, effects, filters } = await readySound();
    sound.play('rifle', VOLUME.far);
    expect(filters).toHaveLength(1);
    expect(filters[0]).toMatchObject({ type: 'lowpass', frequency: { value: FAR_CUTOFF_HZ } });
    expect(effects()[0].target).toBe(filters[0]);
    sound.play('step', VOLUME.step);
    sound.play('heal', VOLUME.far);
    expect(filters).toHaveLength(1);
  });

  it('skips the silence the format puts before a sound, but never eats into a slow start', () => {
    const buffer = (data: number[]) => ({ duration: 1, sampleRate: 100, getChannelData: () => Float32Array.from(data) });
    expect(leadIn(buffer([0, 0, 0, 0.5, 0.5, 0.5, 0.5]))).toBeCloseTo(0.03, 6);
    expect(leadIn(buffer(Array(50).fill(0)))).toBe(0);
  });
});

describe('settings persistence', () => {
  it('saves mute and volume, and a new Sound restores them', () => {
    const storage = new FakeStorage();
    const sound = new Sound(() => null, storage);
    sound.toggleMute();
    sound.changeVolume(0.2);
    const saved = JSON.parse(storage.data[SETTINGS_KEY]);
    expect(saved.muted).toBe(true);
    expect(saved.volume).toBeCloseTo(0.7, 5);
    const again = new Sound(() => null, storage);
    expect(again.muted).toBe(true);
    expect(again.volume).toBeCloseTo(0.7, 5);
  });

  it('uses defaults when storage throws, and still works', () => {
    const sound = new Sound(() => null, throwing);
    expect(sound.muted).toBe(false);
    expect(sound.volume).toBe(0.5);
    expect(() => { sound.toggleMute(); sound.changeVolume(0.1); }).not.toThrow();
    expect(sound.muted).toBe(true);
  });

  it('uses defaults for corrupt or out-of-range stored values', () => {
    const s1 = new FakeStorage();
    s1.data[SETTINGS_KEY] = '{not json';
    expect(new Sound(() => null, s1)).toMatchObject({ muted: false, volume: 0.5 });
    const s2 = new FakeStorage();
    s2.data[SETTINGS_KEY] = JSON.stringify({ muted: 'yes', volume: 7 });
    expect(new Sound(() => null, s2)).toMatchObject({ muted: false, volume: 0.5 });
    const s3 = new FakeStorage();
    s3.data[SETTINGS_KEY] = JSON.stringify({ muted: true, volume: 0.3 });
    expect(new Sound(() => null, s3)).toMatchObject({ muted: true, volume: 0.3 });
  });

  it('works without any storage', () => {
    const sound = new Sound(() => null, null);
    expect(() => sound.toggleMute()).not.toThrow();
  });
});

describe('master bus', () => {
  it('routes every sound through its group, the master and a limiter before the speakers', async () => {
    const { sound, ctx, gains, limiters, effects } = await readySound();
    const [master, sfx, ui] = gains;
    expect(master.target).toBe(limiters[0]);
    expect(limiters[0].target).toBe(ctx.destination);
    expect(sfx.target).toBe(master);
    expect(ui.target).toBe(master);
    sound.play('click');
    sound.play('rifle');
    expect(effects().map((s) => s.target!.target)).toEqual([ui, sfx]);
  });

  it('knows a file for each sound it is asked for', () => {
    expect(takesOf('hit').length).toBeGreaterThan(1);
    expect(takesOf('nothing')).toEqual([]);
  });
});
