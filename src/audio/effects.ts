export const SOUND_NAMES = [
  'pistol', 'rifle', 'hit', 'ricochet', 'stab', 'explosion', 'deathSoldier', 'deathEnemy',
  'reload', 'empty', 'door', 'step', 'pickup', 'alert', 'click', 'error', 'win', 'lose', 'heal', 'scan', 'crit',
  'smg', 'shotgun', 'sniper', 'lance', 'spitter', 'throw', 'smokepop', 'flashbang', 'incendiary', 'burn', 'fire', 'helicopter', 'arrival', 'static',
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

export type Wave = 'square' | 'sawtooth' | 'triangle' | 'noise';

/** One oscillator (or burst of noise): frequency glides from `from` to `to` Hz over `dur` seconds. */
export interface Segment {
  wave: Wave;
  from: number;
  to: number;
  start: number;
  dur: number;
  gain: number;
  /** A resonant filter at this frequency in Hz: a vowel of a voice. Such a segment also swells in and holds longer. */
  band?: number;
}

const tone = (wave: Exclude<Wave, 'noise'>, from: number, to: number, start: number, dur: number, gain: number): Segment =>
  ({ wave, from, to, start, dur, gain });
const noise = (start: number, dur: number, gain: number): Segment =>
  ({ wave: 'noise', from: 1, to: 1, start, dur, gain });

/** A run of `n` short bursts every `step` seconds, for rotors and crackles. */
const repeat = (n: number, step: number, make: (i: number, at: number) => Segment[]): Segment[] =>
  Array.from({ length: n }, (_, i) => make(i, i * step)).flat();

/** One "ha": a breath, then a buzzing voice falling in pitch through two throat resonances. */
const ha = (from: number, start: number, dur: number): Segment[] => {
  const voice = tone('sawtooth', from * 1.1, from * 0.8, start + 0.025, dur, 1);
  return [{ ...noise(start, 0.045, 0.5), band: 1200 }, { ...voice, gain: 2.2, band: 730 }, { ...voice, gain: 1.4, band: 1100 }];
};

/** All the sound design lives here, so it can be tuned by ear in one place. */
export const EFFECTS: Record<SoundName, Segment[]> = {
  // the hybrids' arrival: a deep blast, then a falling laugh
  arrival: [
    noise(0, 0.5, 0.9), tone('sawtooth', 90, 28, 0, 0.7, 0.6),
    ...[190, 180, 168, 154].flatMap((f, i) => ha(f, 0.55 + i * 0.18, 0.11)), ...ha(138, 1.27, 0.2),
  ],
  // a radio finding its station: a steady hiss (overlapping bursts, since each one fades fast) with a garbled voice in it
  static: [
    ...repeat(14, 0.05, (i, at) => [noise(at, 0.8, i % 4 === 3 ? 0.064 : 0.16)]),
    { ...tone('sawtooth', 210, 150, 0.15, 0.25, 1.2), band: 900 }, { ...tone('sawtooth', 170, 190, 0.45, 0.3, 1.2), band: 1300 },
  ],
  pistol: [noise(0, 0.08, 0.5), tone('square', 900, 200, 0, 0.09, 0.3)],
  rifle: [noise(0, 0.14, 0.7), tone('sawtooth', 600, 90, 0, 0.16, 0.35)],
  hit: [tone('triangle', 220, 80, 0, 0.09, 0.6)],
  ricochet: [tone('sawtooth', 1800, 700, 0, 0.12, 0.25), noise(0, 0.05, 0.2)],
  stab: [noise(0, 0.06, 0.5), tone('square', 500, 150, 0, 0.1, 0.3)],
  explosion: [noise(0, 0.6, 0.9), tone('sawtooth', 140, 30, 0, 0.55, 0.6)],
  // three quick light rounds
  smg: repeat(3, 0.055, (_, at) => [noise(at, 0.045, 0.4), tone('square', 1100, 300, at, 0.045, 0.22)]),
  // a wide, low boom and then the pump
  shotgun: [noise(0, 0.28, 0.75), tone('triangle', 180, 40, 0, 0.3, 0.6), tone('square', 420, 380, 0.36, 0.03, 0.2), tone('square', 560, 520, 0.45, 0.03, 0.2)],
  // a hard crack and an echo rolling off
  sniper: [noise(0, 0.05, 0.8), tone('square', 2200, 120, 0, 0.12, 0.35), tone('sawtooth', 200, 50, 0.03, 0.45, 0.35), noise(0.18, 0.5, 0.2)],
  // the Riftstalker's lance: a rising whine, then a bright crack that drops away
  lance: [tone('sawtooth', 300, 1500, 0, 0.1, 0.3), noise(0.1, 0.06, 0.7), tone('square', 1900, 140, 0.1, 0.22, 0.35), tone('triangle', 130, 50, 0.12, 0.4, 0.4)],
  // the Broodwarden's spitter: three wet, low pops
  spitter: repeat(3, 0.07, (_, at) => [noise(at, 0.05, 0.35), tone('sawtooth', 260, 70, at, 0.08, 0.35), tone('triangle', 90, 50, at, 0.08, 0.4)]),
  // the pin, then the arm swinging
  throw: [tone('square', 1700, 1700, 0, 0.02, 0.35), tone('triangle', 250, 600, 0.05, 0.16, 0.5)],
  smokepop: [tone('triangle', 160, 70, 0, 0.14, 0.6), noise(0.02, 0.9, 0.35), noise(0.2, 0.9, 0.2)],
  // a sharp bang and the ringing left in the ears
  flashbang: [noise(0, 0.12, 1), tone('triangle', 3400, 3300, 0.02, 1.1, 0.16), tone('triangle', 4100, 4000, 0.02, 0.8, 0.08)],
  // a whoosh that catches, then a low roar
  incendiary: [noise(0, 0.25, 0.4), noise(0.1, 0.9, 0.55), tone('sawtooth', 90, 45, 0.05, 0.9, 0.4), noise(0.5, 0.7, 0.3)],
  burn: [noise(0, 0.35, 0.35), tone('sawtooth', 500, 140, 0, 0.3, 0.25)],
  // uneven crackles over a low hiss
  fire: [
    noise(0, 0.95, 0.12),
    ...[0, 0.07, 0.19, 0.24, 0.41, 0.5, 0.68, 0.74, 0.9].map((at, i) => noise(at, 0.03 + (i % 3) * 0.02, 0.45 + (i % 2) * 0.25)),
  ],
  // rotor beats under a thin turbine whine
  helicopter: [
    ...repeat(11, 0.125, (_, at) => [noise(at, 0.08, 0.65), tone('triangle', 110, 45, at, 0.11, 0.45), tone('sawtooth', 180, 70, at, 0.1, 0.4)]),
    tone('sawtooth', 620, 640, 0, 1.45, 0.05),
  ],
  deathSoldier: [tone('square', 400, 80, 0, 0.4, 0.45)],
  deathEnemy: [tone('sawtooth', 300, 60, 0, 0.35, 0.45)],
  reload: [tone('square', 700, 700, 0, 0.03, 0.3), tone('square', 500, 500, 0.09, 0.04, 0.3)],
  empty: [tone('square', 300, 300, 0, 0.03, 0.35)],
  door: [noise(0, 0.12, 0.3), tone('square', 180, 120, 0, 0.12, 0.15)],
  step: [noise(0, 0.03, 0.2)],
  pickup: [tone('square', 600, 900, 0, 0.06, 0.3), tone('square', 900, 1200, 0.07, 0.08, 0.3)],
  alert: [tone('triangle', 800, 1200, 0, 0.1, 0.3)],
  click: [tone('square', 1000, 1000, 0, 0.02, 0.25)],
  error: [tone('sawtooth', 160, 120, 0, 0.18, 0.35)],
  heal: [tone('triangle', 600, 900, 0, 0.1, 0.3), tone('triangle', 900, 1200, 0.1, 0.14, 0.3)],
  scan: [tone('sawtooth', 1400, 500, 0, 0.35, 0.22), tone('triangle', 700, 700, 0.4, 0.05, 0.2)],
  crit: [tone('square', 900, 1500, 0, 0.06, 0.3), tone('square', 1500, 2100, 0.07, 0.1, 0.3)],
  win: [
    tone('square', 523, 523, 0, 0.12, 0.3),
    tone('square', 659, 659, 0.13, 0.12, 0.3),
    tone('square', 784, 784, 0.26, 0.3, 0.3),
  ],
  lose: [
    tone('square', 392, 330, 0, 0.2, 0.3),
    tone('square', 330, 262, 0.22, 0.2, 0.3),
    tone('square', 262, 196, 0.44, 0.4, 0.3),
  ],
};

/** The mix group of a sound: game effects, or interface and jingles. Each group has its own gain on the master. */
export type Bus = 'sfx' | 'ui';
export const BUSES: readonly Bus[] = ['sfx', 'ui'];
export const BUS_OF: Record<SoundName, Bus> = {
  arrival: 'sfx',
  pistol: 'sfx', rifle: 'sfx', hit: 'sfx', ricochet: 'sfx', stab: 'sfx', explosion: 'sfx', deathSoldier: 'sfx',
  deathEnemy: 'sfx', reload: 'sfx', empty: 'sfx', door: 'sfx', step: 'sfx', crit: 'sfx',
  smg: 'sfx', shotgun: 'sfx', sniper: 'sfx', lance: 'sfx', spitter: 'sfx', throw: 'sfx', smokepop: 'sfx', flashbang: 'sfx', incendiary: 'sfx', burn: 'sfx',
  fire: 'sfx', helicopter: 'sfx',
  pickup: 'ui', alert: 'ui', click: 'ui', error: 'ui', heal: 'ui', scan: 'ui', static: 'ui', win: 'ui', lose: 'ui',
};
export const BUS_GAIN: Record<Bus, number> = { sfx: 1, ui: 0.8 };

/**
 * How far (plus or minus, in cents; 100 cents is a semitone) each play of a sound may be detuned, so the sounds the
 * player hears over and over are never twice the same. Cues and jingles stay out: they must always sound alike.
 */
export const PITCH_SPREAD_CENTS: Partial<Record<SoundName, number>> = {
  pistol: 60, rifle: 60, hit: 100, ricochet: 150, stab: 80, explosion: 80, deathSoldier: 100, deathEnemy: 100,
  door: 60, step: 150, smg: 60, shotgun: 60, sniper: 60, lance: 60, spitter: 60, smokepop: 80, incendiary: 80, burn: 100,
};

export function effectDuration(name: SoundName): number {
  return Math.max(...EFFECTS[name].map((s) => s.start + s.dur));
}

// ---- Stingers: the story's two endings. Longer than an effect (EFFECTS are limited to 1.5 s), so they have their own table. ----

export const STINGER_NAMES = ['victory', 'defeat'] as const;
export type StingerName = (typeof STINGER_NAMES)[number];

/** Stingers sit on the interface bus with the jingles, and scale with the player's volume. */
export const STINGER_BUS: Bus = 'ui';
export const STINGER_LEVEL = 0.9;

export const STINGERS: Record<StingerName, Segment[]> = {
  // Four rising notes that land on a held D major chord, over a low drum blip.
  victory: [
    tone('triangle', 293.66, 293.66, 0, 0.5, 0.22),
    tone('triangle', 440, 440, 0.22, 0.5, 0.22),
    tone('triangle', 587.33, 587.33, 0.44, 0.5, 0.22),
    tone('triangle', 739.99, 739.99, 0.66, 1.0, 0.22),
    tone('triangle', 140, 45, 0, 0.35, 0.3),
    tone('triangle', 587.33, 587.33, 1.0, 2.2, 0.14),
    tone('triangle', 739.99, 739.99, 1.0, 2.2, 0.14),
    tone('triangle', 880, 880, 1.0, 2.2, 0.14),
    tone('triangle', 293.66, 293.66, 1.0, 2.2, 0.14),
    tone('sawtooth', 146.83, 146.83, 1.0, 2.2, 0.07),
  ],
  // A falling D minor line that settles into a low tone that fades away, with a muted noise sweep under the end.
  defeat: [
    tone('triangle', 440, 440, 0, 0.5, 0.3),
    tone('triangle', 349.23, 349.23, 0.5, 0.5, 0.3),
    tone('triangle', 293.66, 293.66, 1.0, 0.5, 0.3),
    tone('triangle', 220, 220, 1.5, 0.8, 0.3),
    tone('triangle', 73.42, 55, 1.6, 2.0, 0.3),
    noise(1.5, 1.8, 0.12),
  ],
};

export function stingerDuration(name: StingerName): number {
  return Math.max(...STINGERS[name].map((s) => s.start + s.dur));
}
