import { describe, expect, it } from 'vitest';
import { App } from '../src/app';
import { CALM_DELAY_MS, FADES, MOODS, MUSIC_GAIN, Music, MoodTracker, type Mood } from '../src/audio/music';
import { LOOPS, LOOP_PAD } from '../src/audio/loops';
import { Sound, type BufferLike, type SoundPlayer } from '../src/audio/sound';
import { fakeAudio, fakeLoader, fileOf, noStore, readySound, settle } from './fakeaudio';
import { corridorRows, makeState } from './helpers';

describe('mood tracker', () => {
  it('starts calm and turns to action as soon as an enemy is seen', () => {
    const t = new MoodTracker();
    expect(t.update(false, 0)).toBe('calm');
    expect(t.update(true, 100)).toBe('action');
  });

  it('stays on action until the enemy has been out of sight for the delay', () => {
    const t = new MoodTracker();
    t.update(true, 1000);
    expect(t.update(false, 1000 + CALM_DELAY_MS - 1)).toBe('action');
    expect(t.update(false, 1000 + CALM_DELAY_MS)).toBe('calm');
  });

  it('seeing an enemy again restarts the delay', () => {
    const t = new MoodTracker();
    t.update(true, 0);
    t.update(false, CALM_DELAY_MS - 1);
    t.update(true, CALM_DELAY_MS);
    expect(t.update(false, CALM_DELAY_MS * 2 - 1)).toBe('action');
    expect(t.update(false, CALM_DELAY_MS * 2)).toBe('calm');
  });
});

describe('music engine', () => {
  const make = async (mood: Mood = 'calm') => {
    const audio = fakeAudio();
    const asked: Mood[] = [];
    const music = new Music(audio.ctx, {}, (m) => { asked.push(m); return fakeLoader(`${m}.mp3`).then((b) => audio.ctx.decodeAudioData(b)); });
    music.setMood(mood);
    await settle();
    return { ...audio, music, asked, go: async (m: Mood, t: number) => { audio.ctx.currentTime = t; music.setMood(m); await settle(); } };
  };

  it('loops exactly one bar-perfect stretch of each track, inside its padding', async () => {
    for (const m of MOODS) {
      const { sources } = await make(m);
      expect(sources).toHaveLength(1);
      expect(fileOf(sources[0])).toBe(m);
      expect(sources[0].loop).toBe(true);
      expect(sources[0].loopStart).toBe(LOOP_PAD);
      expect(sources[0].loopEnd - sources[0].loopStart).toBeCloseTo(LOOPS[m].sec, 6);
    }
  });

  it('fades the new mood in from silence and the old one out, then stops it', async () => {
    const { go, sources } = await make();
    await go('action', 20);
    const [calm, action] = sources;
    expect(action.target!.gain!.at(20)).toBe(0);
    expect(action.target!.gain!.at(20 + FADES.action)).toBeGreaterThan(0.9);
    expect(calm.target!.gain!.at(20 + FADES.action)).toBeLessThan(0.1);
    expect(calm.stopped).toBeGreaterThan(20 + FADES.action);
  });

  it('starts a mood from the opening of a section, another one each time', async () => {
    const { go, sources } = await make();
    for (let i = 0; i < 4; i++) {
      await go('action', 20 * i + 10);
      await go('calm', 20 * i + 20);
    }
    const starts = sources.filter((s) => fileOf(s) === 'action').map((s) => s.offset! - LOOP_PAD);
    const { entries } = LOOPS.action;
    expect(starts).toEqual([0, 1, 2, 0].map((i) => expect.closeTo(entries[i], 6)));
  });

  it('asks for a track once while it is in use, readies the action before a fight, and lets old tracks go', async () => {
    const { go, asked } = await make();
    expect(asked).toEqual(['calm', 'action']);
    await go('action', 10);
    await go('calm', 20);
    expect(asked).toEqual(['calm', 'action']);
    await go('planet', 30);
    await go('base', 40);
    await go('calm', 50);
    expect(asked).toEqual(['calm', 'action', 'planet', 'base', 'calm', 'action']);
  });

  it('plays only the last of several quick changes, however slowly the tracks load', async () => {
    const audio = fakeAudio();
    const ready: Partial<Record<Mood, (b: BufferLike) => void>> = {};
    const music = new Music(audio.ctx, {}, (m) => new Promise((r) => { ready[m] = r; }));
    music.setMood('planet');
    music.setMood('base');
    const buffer = (m: Mood) => ({ url: `${m}.mp3`, duration: 1, sampleRate: 1, getChannelData: () => new Float32Array(1) });
    ready.base!(buffer('base'));
    ready.planet!(buffer('planet'));
    await settle();
    expect(audio.sources.map(fileOf)).toEqual(['base']);
  });

  it('never starts a track twice when the mood leaves and comes back while it loads', async () => {
    const audio = fakeAudio();
    const ready: (() => void)[] = [];
    const music = new Music(audio.ctx, {}, (m) => new Promise((r) => { ready.push(() => { void fakeLoader(`${m}.mp3`).then((b) => audio.ctx.decodeAudioData(b)).then(r); }); }));
    music.setMood('action');
    music.setMood('planet');
    music.setMood('action');
    for (const go of ready.splice(0)) go();
    await settle();
    expect(audio.sources.map(fileOf)).toEqual(['action']);
    music.setMood('base'); // still loading when the fight resumes: the action plays on untouched
    music.setMood('action');
    for (const go of ready.splice(0)) go();
    await settle();
    expect(audio.sources.map(fileOf)).toEqual(['action']);
    expect(audio.sources[0].stopped).toBeUndefined();
  });

  it('keeps the last track playing when the next one cannot be loaded', async () => {
    const audio = fakeAudio();
    const music = new Music(audio.ctx, {}, (m) => (m === 'base' ? Promise.reject(new Error('offline')) : fakeLoader(`${m}.mp3`).then((b) => audio.ctx.decodeAudioData(b))));
    music.setMood('planet');
    await settle();
    music.setMood('base');
    await settle();
    expect(audio.sources[0].stopped).toBeUndefined();
  });

  it('asks again for a track that could not be loaded the next time', async () => {
    const audio = fakeAudio();
    let online = false;
    const music = new Music(audio.ctx, {}, (m) => (online ? fakeLoader(`${m}.mp3`).then((b) => audio.ctx.decodeAudioData(b)) : Promise.reject(new Error('offline'))));
    music.setMood('base');
    await settle();
    expect(audio.sources).toHaveLength(0);
    online = true;
    music.setMood('planet');
    await settle();
    music.setMood('base');
    await settle();
    expect(audio.sources.map(fileOf)).toEqual(['planet', 'base']);
  });
});

describe('sound with music', () => {
  it('starts the soundtrack on unlock, under the effects, and silences it when muted', async () => {
    const { sound, music, gains } = await readySound();
    expect(music().map(fileOf)).toEqual(['calm']);
    const out = music()[0].target!.target!;
    expect(out.target).toBe(gains[0]);
    expect(out.gain!.at(1)).toBeCloseTo(0.5 * MUSIC_GAIN, 4);
    sound.toggleMute();
    expect(out.gain!.at(1)).toBeCloseTo(0, 4);
  });

  it('a mood chosen before the first gesture is used once the music starts', async () => {
    const audio = fakeAudio();
    const s = new Sound(() => audio.ctx, noStore, () => 0.3, fakeLoader);
    s.setMood('action');
    s.unlock();
    await settle();
    expect(audio.sources.map(fileOf)).toEqual(['action']);
  });

  it('has no music without files, as in the tests', () => {
    const audio = fakeAudio();
    const s = new Sound(() => audio.ctx, noStore, () => 0.3);
    s.unlock();
    s.setMood('action');
    expect(s.waiting).toBe(false);
    expect(audio.sources).toHaveLength(0);
  });
});

describe('the app chooses the mood', () => {
  const START = { x: 240, y: 345 };
  function run(rows: string) {
    const moods: Mood[] = [];
    const sound: SoundPlayer = {
      muted: false, volume: 0.5, play() {}, unlock() {}, toggleMute: () => '', changeVolume: () => '',
      setMood: (m) => { moods.push(m); },
    };
    let t = 0;
    const app = new App({ clock: () => t, sound, skipTitle: true, createMission: () => makeState(corridorRows(rows)) });
    app.click(START);
    t += 500;
    return { app, moods, at: (ms: number) => { t = ms; app.update(ms); } };
  }

  it('goes to action when an enemy is in sight and back to calm after the delay once it is gone', () => {
    const { app, moods, at } = run('P..E');
    expect(app.screen).toBe('mission');
    at(1000);
    expect(moods).toEqual(['action']);
    const enemy = app.controller!.state.units.find((u) => u.side === 'enemy')!;
    enemy.alive = false;
    app.controller!.state = { ...app.controller!.state, units: [...app.controller!.state.units] };
    at(1000 + CALM_DELAY_MS + 1);
    expect(moods).toEqual(['action', 'calm']);
  });

  it('stays calm when no enemy is in view', () => {
    const { moods, at } = run('P' + '.'.repeat(30) + 'E');
    at(1000);
    expect(moods).toEqual([]);
  });

  it('plays the action mood on the title screen and relaxes to calm once the game moves on', () => {
    const moods: Mood[] = [];
    const sound: SoundPlayer = {
      muted: false, volume: 0.5, play() {}, unlock() {}, toggleMute: () => '', changeVolume: () => '',
      setMood: (m) => { moods.push(m); },
    };
    const app = new App({ clock: () => 0, sound });
    expect(app.screen).toBe('title');
    app.update(0);
    expect(moods).toEqual(['action']);
    app.screen = 'equipment';
    app.update(10);
    expect(moods).toEqual(['action', 'calm']);
  });

  it('the first click or key press on the title screen only unlocks the audio', () => {
    const calls = { unlocks: 0 };
    const sound = {
      muted: false, volume: 0.5, waiting: true, play() {}, toggleMute: () => '', changeVolume: () => '',
      unlock() { calls.unlocks += 1; this.waiting = false; },
    } as SoundPlayer & { waiting: boolean };
    const app = new App({ clock: () => 0, sound });
    app.click({ x: 240, y: 345 });
    expect(calls.unlocks).toBe(1);
    expect(app.screen).toBe('title');
    sound.waiting = true;
    expect(app.key('t')).toBe(true);
    expect(app.screen).toBe('title');
    app.key('t');
    expect(app.screen).not.toBe('title');
  });
});

/** A context that records every oscillator (wave and first frequency) and each gain's calls, in creation order. */
function recordingContext() {
  type Call = [string, number, number];
  const gains: { calls: Call[] }[] = [];
  const oscs: { type: string; freq: number }[] = [];
  const ctx = {
    currentTime: 0, sampleRate: 8000, destination: {}, state: 'running',
    createOscillator() {
      const rec = { type: '', freq: 0 };
      oscs.push(rec);
      return {
        get type() { return rec.type; },
        set type(v: string) { rec.type = v; },
        frequency: { setValueAtTime(v: number) { if (!rec.freq) rec.freq = v; }, exponentialRampToValueAtTime() {} },
        connect() {}, start() {}, stop() {},
      };
    },
    createGain() {
      const g = { calls: [] as Call[] };
      gains.push(g);
      return {
        gain: {
          setValueAtTime(v: number, t: number) { g.calls.push(['set', v, t]); },
          exponentialRampToValueAtTime(v: number, t: number) { g.calls.push(['ramp', v, t]); },
        },
        connect() {},
      };
    },
    createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => ({ buffer: null, connect() {}, start() {}, stop() {} }),
  };
  return { ctx, gains, oscs, at: (t: number) => { ctx.currentTime = t; } };
}
