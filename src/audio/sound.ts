import { Music, browserScheduler, type Mood, type Scheduler } from './music';
import {
  BUSES, BUS_GAIN, BUS_OF, EFFECTS, PITCH_SPREAD_CENTS, STINGERS, STINGER_BUS, STINGER_LEVEL,
  type Bus, type Segment, type SoundName, type StingerName, effectDuration, stingerDuration,
} from './effects';

export const SETTINGS_KEY = 'laser-tribute-sound';
export const MAX_VOICES = 12;
const DEFAULT_VOLUME = 0.5;

export interface SoundPlayer {
  play(name: SoundName, volume?: number, delayMs?: number): void;
  /** Call from a click or key press: browsers only allow audio after a user gesture. */
  unlock(): void;
  toggleMute(): string;
  changeVolume(delta: number): string;
  /** Switches the soundtrack between its moods. */
  setMood?(mood: Mood): void;
  /** Plays the story's victory or defeat stinger, dipping the music under it. */
  stinger?(name: StingerName): void;
  /** True until a click or key press has unlocked the audio, and only where music can play at all. */
  readonly waiting?: boolean;
  readonly muted: boolean;
  readonly volume: number;
}

interface ParamLike {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
}
interface NodeLike {
  connect(to: unknown): unknown;
}
interface OscillatorLike extends NodeLike {
  type: string;
  frequency: ParamLike;
  start(time: number): void;
  stop(time: number): void;
}
interface SourceLike extends NodeLike {
  buffer: unknown;
  start(time: number, offset?: number): void;
  stop(time: number): void;
}
export interface AudioContextLike {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: unknown;
  readonly state: string;
  resume?(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): NodeLike & { gain: ParamLike };
  createDynamicsCompressor?(): NodeLike;
  createBiquadFilter?(): NodeLike & { type: string; frequency: ParamLike; Q: ParamLike };
  createBuffer(channels: number, length: number, sampleRate: number): { getChannelData(c: number): Float32Array };
  createBufferSource(): SourceLike;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  try {
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

function browserStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export class Sound implements SoundPlayer {
  muted = false;
  volume = DEFAULT_VOLUME;

  private ctx: AudioContextLike | null = null;
  private noise: { getChannelData(c: number): Float32Array } | null = null;
  /** Each sound goes into its group's gain, then the master gain, then a compressor, then the speakers, so loud mixes do not clip. */
  private buses: Record<Bus, NodeLike> | null = null;
  /** End times (audio clock) of the sounds still playing. */
  private ends: number[] = [];
  private master: NodeLike | null = null;
  private music: Music | null = null;
  private mood: Mood = 'calm';
  private gestured = false;
  /** When the stinger now playing is over (audio clock): a second one waits for it. */
  private stingerEnd = -Infinity;

  constructor(
    private readonly createContext: () => AudioContextLike | null = browserContext,
    private readonly storage: StorageLike | null = browserStorage(),
    private readonly random: () => number = Math.random,
    private readonly schedule: Scheduler | null = browserScheduler(),
  ) {
    this.load();
  }

  get waiting(): boolean {
    return !this.gestured && this.schedule !== null;
  }

  unlock(): void {
    this.gestured = true;
    if (!this.ctx) {
      this.ctx = this.createContext();
      if (this.ctx) this.buses = this.makeBuses(this.ctx);
    }
    this.ensureMusic();
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume?.()?.catch?.(() => undefined);
  }

  toggleMute(): string {
    this.muted = !this.muted;
    this.save();
    this.applyMusicLevel();
    return this.muted ? 'Sound off' : 'Sound on';
  }

  changeVolume(delta: number): string {
    this.volume = Math.min(1, Math.max(0, Math.round((this.volume + delta) * 10) / 10));
    this.save();
    this.applyMusicLevel();
    return `Volume ${Math.round(this.volume * 100)}%`;
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.music?.setMood(mood);
  }

  /** The soundtrack needs the audio context, so it starts with the first user gesture; without a timer (tests) there is none. */
  private ensureMusic(): void {
    if (this.music || !this.ctx || !this.schedule || !this.master) return;
    this.music = new Music(this.ctx, this.master, () => this.noiseBuffer(this.ctx!), this.random, this.schedule);
    this.music.setMood(this.mood);
    this.applyMusicLevel();
    this.music.start();
  }

  private applyMusicLevel(): void {
    this.music?.setLevel(this.muted ? 0 : this.volume);
  }

  play(name: SoundName, volume = 1, delayMs = 0): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const level = volume * this.volume;
    if (level <= 0) return;
    this.ends = this.ends.filter((e) => e > ctx.currentTime);
    if (this.ends.length >= MAX_VOICES) return;
    const now = ctx.currentTime + delayMs / 1000;
    this.ends.push(now + effectDuration(name));
    const spread = PITCH_SPREAD_CENTS[name] ?? 0;
    const detune = 2 ** (((this.random() * 2 - 1) * spread) / 1200); // one factor per play: the sound stays in tune with itself
    const bus = this.buses?.[BUS_OF[name]];
    for (const seg of EFFECTS[name]) this.segment(ctx, seg, now, level, detune, bus);
  }

  /** Plays the story's victory or defeat stinger and dips the music under it; one at a time, and silent when muted. */
  stinger(name: StingerName): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || this.volume <= 0) return;
    const now = ctx.currentTime;
    if (now < this.stingerEnd) return;
    const length = stingerDuration(name);
    this.stingerEnd = now + length;
    const bus = this.buses?.[STINGER_BUS];
    for (const seg of STINGERS[name]) this.segment(ctx, seg, now, this.volume * STINGER_LEVEL, 1, bus);
    this.music?.duck(length);
  }

  private makeBuses(ctx: AudioContextLike): Record<Bus, NodeLike> {
    const master = ctx.createGain();
    this.master = master;
    if (ctx.createDynamicsCompressor) {
      const compressor = ctx.createDynamicsCompressor();
      master.connect(compressor);
      compressor.connect(ctx.destination);
    } else {
      master.connect(ctx.destination);
    }
    const out = {} as Record<Bus, NodeLike>;
    for (const b of BUSES) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(BUS_GAIN[b], ctx.currentTime);
      g.connect(master);
      out[b] = g;
    }
    return out;
  }

  private segment(ctx: AudioContextLike, seg: Segment, now: number, level: number, detune: number, bus: NodeLike | undefined): void {
    const t0 = now + seg.start;
    const t1 = t0 + seg.dur;
    const gain = ctx.createGain();
    gain.gain.value = 0; // a new gain node is at 1: a source that starts a sample early would click at full level
    const peak = seg.gain * level;
    if (seg.band) {
      // a voice swells in and holds: a short attack, then two ramps that fall slowly at first
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(peak * (0.0001 / peak) ** 0.25, t0 + seg.dur / 2);
    } else {
      gain.gain.setValueAtTime(peak, t0);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);
    gain.connect(bus ?? ctx.destination);
    let into: unknown = gain;
    if (seg.band && ctx.createBiquadFilter) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = seg.band;
      filter.Q.value = 6;
      filter.connect(gain);
      into = filter;
    }
    if (seg.wave === 'noise') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx);
      src.connect(into);
      // Start each burst at a random point so simultaneous bursts are not sample-identical and do not add up.
      src.start(t0, Math.random() * Math.max(0, 1 - seg.dur));
      src.stop(t1);
    } else {
      const osc = ctx.createOscillator();
      osc.type = seg.wave;
      osc.frequency.setValueAtTime(seg.from * detune, t0);
      if (seg.to !== seg.from) osc.frequency.exponentialRampToValueAtTime(seg.to * detune, t1);
      osc.connect(into);
      osc.start(t0);
      osc.stop(t1);
    }
  }

  /** One second of white noise, made once and shared by every noise burst. */
  private noiseBuffer(ctx: AudioContextLike): { getChannelData(c: number): Float32Array } {
    if (!this.noise) {
      const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate)), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    return this.noise;
  }

  private load(): void {
    try {
      const raw = this.storage?.getItem(SETTINGS_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { muted?: unknown; volume?: unknown };
      if (typeof saved.muted === 'boolean') this.muted = saved.muted;
      if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1) this.volume = saved.volume;
    } catch {
      // keep the defaults
    }
  }

  private save(): void {
    try {
      this.storage?.setItem(SETTINGS_KEY, JSON.stringify({ muted: this.muted, volume: this.volume }));
    } catch {
      // storage unavailable: the setting just lasts for this visit
    }
  }
}
