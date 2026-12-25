export const SOUND_NAMES = [
  'pistol', 'rifle', 'hit', 'ricochet', 'stab', 'explosion', 'deathSoldier', 'deathEnemy',
  'reload', 'empty', 'door', 'step', 'pickup', 'alert', 'click', 'error', 'win', 'lose', 'heal', 'scan', 'crit',
  'smg', 'shotgun', 'sniper', 'lance', 'spitter', 'throw', 'smokepop', 'flashbang', 'incendiary', 'burn', 'fire', 'helicopter', 'arrival', 'static',
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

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
 * How far (plus or minus, in cents; 100 cents is a semitone) each play of a sound may be detuned, on top of its
 * several takes, so the sounds the player hears over and over are never twice the same. Cues and jingles stay out: they must always sound alike.
 */
export const PITCH_SPREAD_CENTS: Partial<Record<SoundName, number>> = {
  pistol: 60, rifle: 60, hit: 100, ricochet: 100, stab: 80, explosion: 80, deathSoldier: 100, deathEnemy: 100,
  door: 60, step: 100, smg: 60, shotgun: 60, sniper: 60, lance: 60, spitter: 60, smokepop: 80, incendiary: 80, burn: 100,
};

/** Sounds that take the stage: the music dips under them. */
export const DUCKS: ReadonlySet<SoundName> = new Set<SoundName>(['win', 'lose', 'arrival']);

/** The story's two endings. They sit on the interface bus with the jingles. */
export const STINGER_NAMES = ['victory', 'defeat'] as const;
export type StingerName = (typeof STINGER_NAMES)[number];
export const STINGER_BUS: Bus = 'ui';
