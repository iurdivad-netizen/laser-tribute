import type { GameEvent, GameState, ThrowableId } from '../core/types';
import type { SoundName } from './effects';

export interface SoundHit {
  name: SoundName;
  volume: number;
  /** Heard at once, even when the rest of its event waits for a thrown grenade to land. */
  launch?: boolean;
}

export const VOLUME = { full: 1, far: 0.35, step: 0.25, impact: 0.8, ui: 0.9 } as const;

const BLAST: Record<ThrowableId, SoundName> = { frag: 'explosion', smoke: 'smokepop', flash: 'flashbang', incendiary: 'incendiary' };

const hit = (name: SoundName, volume: number): SoundHit => ({ name, volume });

/**
 * The sounds one game event makes. `audible` is true when the player can see the event or it is one of
 * the player's own soldiers; `state` is the state after the command (to look up a weapon or a side).
 * Gunfire, explosions, doors and deaths out of sight are still heard, quietly.
 */
export function soundsFor(ev: GameEvent, state: GameState, audible: boolean): SoundHit[] {
  const loud = audible ? VOLUME.full : VOLUME.far;
  switch (ev.type) {
    case 'shot': {
      const weapon = state.units.find((u) => u.id === ev.unitId)?.weapon;
      const out = [hit(weapon ?? 'rifle', loud)];
      if (audible) out.push(hit(ev.hit ? 'hit' : 'ricochet', VOLUME.impact));
      if (audible && ev.hit && ev.crit) out.push(hit('crit', VOLUME.impact));
      return out;
    }
    case 'stab':
      if (!audible) return [];
      return [
        ev.claw ? { ...hit('stab', VOLUME.full), launch: true } : hit('stab', VOLUME.full),
        ...(ev.hit ? [hit('hit', VOLUME.impact)] : []),
      ];
    case 'grenade':
      return ev.from ? [{ ...hit('throw', loud), launch: true }, hit(BLAST[ev.kind], loud)] : [hit(BLAST[ev.kind], loud)];
    case 'burned':
      return audible ? [hit('burn', VOLUME.full)] : [];
    case 'arrived':
      return [hit('arrival', VOLUME.full)];
    case 'turnEnded':
      // the crackle of whatever the player knows is still burning, once a round
      return ev.side === 'player' && state.hazards.some((h) => h.kind === 'fire' && state.explored[h.pos.y][h.pos.x]) ? [hit('fire', VOLUME.impact)] : [];
    case 'died': {
      const side = state.units.find((u) => u.id === ev.unitId)?.side;
      return [hit(side === 'player' ? 'deathSoldier' : 'deathEnemy', loud)];
    }
    case 'doorChanged':
      return [hit('door', loud)];
    case 'healed':
      return [hit('heal', loud)];
    case 'scanned':
      return audible ? [hit('scan', VOLUME.full)] : [];
    case 'moved':
      return audible ? [hit('step', VOLUME.step)] : [];
    case 'reloaded':
      return audible ? [hit('reload', VOLUME.full)] : [];
    case 'pickedUp':
      return audible ? [hit('pickup', VOLUME.full)] : [];
    case 'alert':
      return audible && ev.on ? [hit('alert', VOLUME.full)] : [];
    case 'gameOver':
      return [hit(ev.winner === 'player' ? 'win' : 'lose', VOLUME.ui)];
    default:
      return [];
  }
}
