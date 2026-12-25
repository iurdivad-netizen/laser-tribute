import { browserLoader, takesOf, type Loader } from './bank';
import { BUSES, BUS_GAIN, BUS_OF, DUCKS, PITCH_SPREAD_CENTS, SOUND_NAMES, STINGER_BUS, STINGER_NAMES, type Bus, type SoundName, type StingerName } from './effects';
import { VOLUME } from './mapping';
import { Music, type Mood } from './music';

export const SETTINGS_KEY = 'laser-tribute-sound';
export const MAX_VOICES = 24;
const DEFAULT_VOLUME = 0.5;
/** Walls take the edge off what happens out of sight. */
export const FAR_CUTOFF_HZ = 900;
/** The safety net on the way out: it only works when many loud sounds fall together. */
const LIMITER = { threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.15 } as const;

/** One recording of a sound, and how much silence the MP3 format put in front of it. */
interface Take {
  buffer: BufferLike;
  skip: number;
}

/** Seconds of silence before a decoded sound begins; some browsers leave the encoder's padding in. */
export function leadIn(buffer: BufferLike): number {
  const data = buffer.getChannelData(0);
  const most = Math.min(data.length, Math.floor(buffer.sampleRate * 0.06));
  let i = 0;
  while (i < most && Math.abs(data[i]) < 0.002) i++;
  return i === most ? 0 : i / buffer.sampleRate;
}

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
  setTargetAtTime(value: number, time: number, tau: number): unknown;
  cancelScheduledValues(time: number): unknown;
}
interface NodeLike {
  connect(to: unknown): unknown;
}
export interface BufferLike {
  readonly duration: number;
  readonly sampleRate: number;
  getChannelData(c: number): Float32Array;
}
export interface SourceLike extends NodeLike {
  buffer: unknown;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  readonly playbackRate: { value: number };
  start(time: number, offset?: number): void;
  stop(time: number): void;
}
type GainLike = NodeLike & { gain: ParamLike };
export interface AudioContextLike {
  readonly currentTime: number;
  readonly destination: unknown;
  readonly state: string;
  resume?(): Promise<void>;
  createGain(): GainLike;
  createDynamicsCompressor(): NodeLike & Record<'threshold' | 'knee' | 'ratio' | 'attack' | 'release', { value: number }>;
  createBiquadFilter(): NodeLike & { type: string; frequency: { value: number } };
  createBufferSource(): SourceLike;
  decodeAudioData(bytes: ArrayBuffer): Promise<BufferLike>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const Ctor = (window as unknown as { AudioContext?: new () => AudioContextLike }).AudioContext;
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
  /** Each sound goes into its group's gain, then the master gain, then a limiter, then the speakers. */
  private buses: Record<Bus, GainLike> | null = null;
  private master: GainLike | null = null;
  /** The files, fetched as soon as the page opens so they are ready when the first gesture allows sound. */
  private readonly files = new Map<string, Promise<ArrayBuffer>[]>();
  private readonly takes = new Map<string, Take[]>();
  private readonly lastTake = new Map<string, number>();
  /** End times (audio clock) of the sounds still playing. */
  private ends: number[] = [];
  private music: Music | null = null;
  private mood: Mood = 'calm';
  private gestured = false;
  /** When the stinger now playing is over (audio clock): a second one waits for it. */
  private stingerEnd = -Infinity;

  constructor(
    private readonly createContext: () => AudioContextLike | null = browserContext,
    private readonly storage: StorageLike | null = browserStorage(),
    private readonly random: () => number = Math.random,
    private readonly loader: Loader | null = browserLoader(),
  ) {
    this.load();
    if (!loader) return;
    for (const name of [...SOUND_NAMES, ...STINGER_NAMES]) {
      const files = takesOf(name).map(loader);
      for (const f of files) f.catch(() => undefined); // a missing file only leaves its sound silent
      this.files.set(name, files);
    }
  }

  get waiting(): boolean {
    return !this.gestured && this.loader !== null;
  }

  unlock(): void {
    this.gestured = true;
    if (!this.ctx) {
      this.ctx = this.createContext();
      if (this.ctx) {
        this.buses = this.makeBuses(this.ctx);
        this.decodeAll(this.ctx);
        this.startMusic(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume?.()?.catch?.(() => undefined);
  }

  toggleMute(): string {
    this.muted = !this.muted;
    this.save();
    this.applyLevel();
    return this.muted ? 'Sound off' : 'Sound on';
  }

  changeVolume(delta: number): string {
    this.volume = Math.min(1, Math.max(0, Math.round((this.volume + delta) * 10) / 10));
    this.save();
    this.applyLevel();
    return `Volume ${Math.round(this.volume * 100)}%`;
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.music?.setMood(mood);
  }

  play(name: SoundName, volume = 1, delayMs = 0): void {
    const spread = PITCH_SPREAD_CENTS[name] ?? 0;
    const rate = 2 ** (((this.random() * 2 - 1) * spread) / 1200);
    const far = BUS_OF[name] === 'sfx' && volume === VOLUME.far;
    const seconds = this.start(name, BUS_OF[name], volume, delayMs / 1000, rate, far);
    if (seconds > 0 && DUCKS.has(name)) this.music?.duck(seconds);
  }

  /** Plays the story's victory or defeat stinger and dips the music under it; one at a time, and silent when muted. */
  stinger(name: StingerName): void {
    if (!this.ctx || this.ctx.currentTime < this.stingerEnd) return;
    const seconds = this.start(name, STINGER_BUS, 1, 0, 1, false);
    if (seconds <= 0) return;
    this.stingerEnd = this.ctx.currentTime + seconds;
    this.music?.duck(seconds);
  }

  /** Starts one take of a sound; returns how long it lasts from now, or 0 when nothing plays. */
  private start(name: string, bus: Bus, volume: number, delay: number, rate: number, far: boolean): number {
    const ctx = this.ctx;
    const takes = this.takes.get(name);
    if (!ctx || !this.buses || !takes?.length || this.muted || volume * this.volume <= 0) return 0;
    this.ends = this.ends.filter((e) => e > ctx.currentTime);
    if (this.ends.length >= MAX_VOICES) return 0;
    const { buffer, skip } = this.nextTake(name, takes);
    const seconds = delay + (buffer.duration - skip) / rate;
    this.ends.push(ctx.currentTime + seconds);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(this.buses[bus]);
    let into: NodeLike = gain;
    if (far) {
      const walls = ctx.createBiquadFilter();
      walls.type = 'lowpass';
      walls.frequency.value = FAR_CUTOFF_HZ;
      walls.connect(gain);
      into = walls;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(into);
    source.start(ctx.currentTime + delay, skip);
    return seconds;
  }

  /** Any take but the one heard last. */
  private nextTake(name: string, takes: Take[]): Take {
    const last = this.lastTake.get(name);
    let i = Math.min(takes.length - 1, Math.floor(this.random() * takes.length));
    if (i === last) i = (i + 1) % takes.length;
    this.lastTake.set(name, i);
    return takes[i];
  }

  private decodeAll(ctx: AudioContextLike): void {
    for (const [name, files] of this.files) {
      const takes: Take[] = [];
      this.takes.set(name, takes);
      for (const file of files) {
        file.then((bytes) => ctx.decodeAudioData(bytes)).then((buffer) => takes.push({ buffer, skip: leadIn(buffer) })).catch(() => undefined);
      }
    }
    this.files.clear();
  }

  /** The soundtrack needs the audio context, so it starts with the first user gesture; without files (tests) there is none. */
  private startMusic(ctx: AudioContextLike): void {
    const loader = this.loader;
    if (!loader) return;
    // the files stay in memory (about 6 MB for all four); decoding empties the bytes it is given, so it gets a copy
    const files = new Map<Mood, ArrayBuffer>();
    this.music = new Music(ctx, this.master, async (mood) => {
      const bytes = files.get(mood) ?? await loader(takesOf(mood)[0]);
      files.set(mood, bytes);
      return ctx.decodeAudioData(bytes.slice(0));
    });
    this.music.setMood(this.mood);
    this.applyLevel();
  }

  /** The player's volume sits on the groups, so it also reaches sounds that are already playing. */
  private applyLevel(): void {
    const level = this.muted ? 0 : this.volume;
    if (this.ctx && this.buses) for (const b of BUSES) this.buses[b].gain.setTargetAtTime(BUS_GAIN[b] * level, this.ctx.currentTime, 0.015);
    this.music?.setLevel(level);
  }

  private makeBuses(ctx: AudioContextLike): Record<Bus, GainLike> {
    const master = ctx.createGain();
    this.master = master;
    const limiter = ctx.createDynamicsCompressor();
    for (const [k, v] of Object.entries(LIMITER)) limiter[k as keyof typeof LIMITER].value = v;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    const out = {} as Record<Bus, GainLike>;
    for (const b of BUSES) {
      const g = ctx.createGain();
      g.gain.value = BUS_GAIN[b] * (this.muted ? 0 : this.volume);
      g.connect(master);
      out[b] = g;
    }
    return out;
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
