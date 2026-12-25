import { LOOPS, LOOP_PAD } from './loops';
import type { AudioContextLike, BufferLike, SourceLike } from './sound';

/** The moods a fight can have: a slow mystery while the squad explores, and a driving beat while an enemy is in sight. */
export type FightMood = 'calm' | 'action';
/** The soundtrack's moods: the two fight moods, and the story's calm planet theme and dark base theme. */
export type Mood = FightMood | 'planet' | 'base';
export const MOODS: readonly Mood[] = ['calm', 'action', 'planet', 'base'];

/** How long the squad must go without seeing an enemy before the music relaxes, so an enemy ducking in and out of view does not flicker it. */
export const CALM_DELAY_MS = 4000;

/** Decides the mood from whether any enemy is visible, with a delay before the way back to calm. */
export class MoodTracker {
  mood: FightMood = 'calm';
  private lastSeen = -Infinity;

  update(enemyVisible: boolean, now: number): FightMood {
    if (enemyVisible) {
      this.lastSeen = now;
      this.mood = 'action';
    } else if (this.mood === 'action' && now - this.lastSeen >= CALM_DELAY_MS) {
      this.mood = 'calm';
    }
    return this.mood;
  }
}

/** Seconds for a mood to take over from another. A fight comes in fast, on the first beat of a section. */
export const FADES: Record<Mood, number> = { calm: 2.5, action: 0.6, planet: 2.5, base: 2.5 };
/** A stinger dips the music to this fraction of its level for the stinger's length, then it recovers over `DUCK_RECOVER` seconds. */
export const DUCK_DEPTH = 0.3;
export const DUCK_RECOVER = 1;
const DUCK_DIP = 0.15;
/** The music sits under the sound effects: this scales the player's volume setting. */
export const MUSIC_GAIN = 0.6;
/** Decoded tracks are large (about 25 MB each), so only the two last used are kept: a fight moves between two. */
export const KEPT_TRACKS = 2;
/** setTargetAtTime closes 95% of the distance in three time constants. */
const tau = (seconds: number): number => seconds / 3;

/** Plays one looping track per mood and fades between them. */
export class Music {
  private readonly out: ReturnType<AudioContextLike['createGain']>;
  private mood: Mood | null = null;
  private playing: { mood: Mood; gain: ReturnType<AudioContextLike['createGain']>; source: SourceLike } | null = null;
  private readonly tracks = new Map<Mood, Promise<BufferLike | null>>();
  private readonly visits: Partial<Record<Mood, number>> = {};
  private level = 0;
  /** When the duck now playing stops holding the music low (audio clock). */
  private duckUntil = -Infinity;

  constructor(
    private readonly ctx: AudioContextLike,
    destination: unknown,
    private readonly fetchTrack: (mood: Mood) => Promise<BufferLike | null>,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(destination);
  }

  /** 0 silences the music (mute); otherwise the player's volume setting. */
  setLevel(volume: number): void {
    this.level = volume * MUSIC_GAIN;
    this.steer(0.05);
  }

  /** Dips the music under a stinger of `seconds` seconds and brings it back. */
  duck(seconds: number): void {
    this.duckUntil = Math.max(this.duckUntil, this.ctx.currentTime + seconds);
    this.steer(DUCK_DIP);
  }

  /** Moves the output to where it belongs now: the player's level, or the dip and then the level again. */
  private steer(seconds: number): void {
    const now = this.ctx.currentTime;
    const p = this.out.gain;
    const ducked = now < this.duckUntil;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(ducked ? this.level * DUCK_DEPTH : this.level, now, tau(seconds));
    if (ducked) p.setTargetAtTime(this.level, this.duckUntil, tau(DUCK_RECOVER));
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    void this.track(mood).then((buffer) => {
      // the mood moved on while the track was loading, or moved away and back while it kept playing
      if (this.mood !== mood || this.playing?.mood === mood) return;
      if (buffer) this.swap(mood, buffer); // a track that cannot be loaded leaves the last one playing
      if (mood === 'calm') void this.track('action'); // a fight can start at any moment
    });
  }

  private track(mood: Mood): Promise<BufferLike | null> {
    const had = this.tracks.get(mood);
    this.tracks.delete(mood);
    const track = had ?? this.fetchTrack(mood).catch(() => {
      this.tracks.delete(mood); // offline for a moment: try again next time
      return null;
    });
    this.tracks.set(mood, track);
    for (const old of [...this.tracks.keys()].slice(0, -KEPT_TRACKS)) this.tracks.delete(old);
    return track;
  }

  private swap(mood: Mood, buffer: BufferLike): void {
    const now = this.ctx.currentTime;
    const fade = FADES[mood];
    if (this.playing) {
      this.playing.gain.gain.setTargetAtTime(0, now, tau(fade));
      this.playing.source.stop(now + fade * 2);
    }
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, now, tau(fade));
    gain.connect(this.out);
    const { sec, entries } = LOOPS[mood];
    const visit = this.visits[mood] ?? 0;
    this.visits[mood] = visit + 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LOOP_PAD;
    source.loopEnd = LOOP_PAD + sec;
    source.connect(gain);
    source.start(now, LOOP_PAD + entries[visit % entries.length]);
    this.playing = { mood, gain, source };
  }
}
