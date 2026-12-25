import { Sound, type AudioContextLike, type StorageLike } from '../src/audio/sound';

type Call = { value: number; time: number; tau: number };

/** A gain parameter that follows setTargetAtTime the way a browser does: each call takes over from where the last one got to. */
export class FakeParam {
  value = 1; // a real gain node starts at 1
  calls: Call[] = [];
  setTargetAtTime(value: number, time: number, tau: number) { this.calls.push({ value, time, tau }); }
  cancelScheduledValues(time: number) { this.calls = this.calls.filter((c) => c.time < time); }
  at(t: number): number {
    const calls = this.calls.filter((c) => c.time <= t);
    return calls.reduce((v, c, i) => c.value + (v - c.value) * Math.exp(-((calls[i + 1]?.time ?? t) - c.time) / c.tau), this.value);
  }
}
export interface FakeNode { target?: FakeNode; gain?: FakeParam }
export interface FakeSource extends FakeNode {
  buffer: FakeBuffer; loop: boolean; loopStart: number; loopEnd: number; playbackRate: { value: number };
  started?: number; offset?: number; stopped?: number;
}
export interface FakeFilter extends FakeNode { type: string; frequency: { value: number } }
export interface FakeBuffer { url: string; duration: number; sampleRate: number; getChannelData(): Float32Array }

/** An audio engine that records what is built. A file's bytes are its address, and `seconds` says how long it decodes to. */
export function fakeAudio(seconds: (url: string) => number = () => 1) {
  const gains: (FakeNode & { gain: FakeParam })[] = [];
  const sources: FakeSource[] = [];
  const filters: FakeFilter[] = [];
  const limiters: (FakeNode & Record<string, unknown>)[] = [];
  const node = <T extends object>(list: T[], extra: T): T => {
    const n = Object.assign(extra, { connect(to: FakeNode) { (n as FakeNode).target = to; } });
    list.push(n);
    return n;
  };
  const ctx = {
    currentTime: 0, state: 'running', resumed: 0, destination: {} as FakeNode,
    resume() { this.resumed += 1; return Promise.resolve(); },
    createGain: () => node(gains, { gain: new FakeParam() }),
    createBiquadFilter: () => node(filters, { type: '', frequency: { value: 0 } }),
    createDynamicsCompressor: () => node(limiters, { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } }),
    createBufferSource: () => {
      const s = node(sources, { loop: false, loopStart: 0, loopEnd: 0, playbackRate: { value: 1 } } as FakeSource);
      return Object.assign(s, { start(t: number, offset = 0) { s.started = t; s.offset = offset; }, stop(t: number) { s.stopped = t; } });
    },
    decodeAudioData: (bytes: ArrayBuffer): Promise<FakeBuffer> => {
      const url = new TextDecoder().decode(bytes);
      return Promise.resolve({ url, duration: seconds(url), sampleRate: 100, getChannelData: () => new Float32Array(100).fill(0.5) });
    },
  };
  return { ctx: ctx as unknown as AudioContextLike & typeof ctx, gains, sources, filters, limiters };
}
export const fakeLoader = (url: string): Promise<ArrayBuffer> => Promise.resolve(new TextEncoder().encode(url).buffer as ArrayBuffer);
/** Lets every pending load finish. */
export const settle = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });
export const noStore: StorageLike = { getItem: () => null, setItem() {} };
/** The name and take of a source's file, e.g. "rifle-2". */
export const fileOf = (s: FakeSource): string => /([\w-]+)\.mp3/.exec(s.buffer.url)![1];

/** An unlocked Sound with every file loaded. Music is left out of `effects()`. */
export async function readySound(random: () => number = () => 0.5, storage: StorageLike = noStore, seconds?: (url: string) => number) {
  const audio = fakeAudio(seconds);
  const sound = new Sound(() => audio.ctx, storage, random, fakeLoader);
  sound.unlock();
  await settle();
  return { sound, ...audio, effects: () => audio.sources.filter((s) => !s.loop), music: () => audio.sources.filter((s) => s.loop) };
}
