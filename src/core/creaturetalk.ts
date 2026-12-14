// What a soldier says about the hybrids in the middle of a fight: on first seeing a portal, egg or creature, on killing
// one, and on coming across one somebody else killed.
import { isAlien } from './factions';
import type { GameEvent, GameState, Unit } from './types';
import { canSee } from './vision';

export type RemarkKind =
  | 'seen-portal' | 'seen-egg' | 'seen-riftstalker' | 'seen-broodwarden'
  | 'broke-portal' | 'broke-egg' | 'killed-riftstalker' | 'killed-broodwarden'
  | 'found-portal' | 'found-egg' | 'found-riftstalker' | 'found-broodwarden';

export const REMARKS: Record<RemarkKind, readonly string[]> = {
  'seen-portal': ['WHAT IS THAT LIGHT?', 'A HOLE IN THE AIR. SHOOT IT!', 'THAT DOOR WAS NOT THERE.'],
  'seen-egg': ['IS THAT AN EGG?', 'SOMETHING IS MOVING IN THERE.', 'BURN IT BEFORE IT HATCHES!'],
  'seen-riftstalker': ['IT SHIMMERS. EYES OPEN!', 'THAT IS NO SOLDIER.', 'IT IS HUNTING US.'],
  'seen-broodwarden': ['WHAT IS THAT THING?', 'LOOK AT THE CLAWS. KEEP BACK!', 'IT IS COMING AT US!'],
  'broke-portal': ['PORTAL CLOSED.', 'BACK WHERE YOU CAME FROM.'],
  'broke-egg': ['NOTHING HATCHES TODAY.', 'EGG IS SCRAMBLED.'],
  'killed-riftstalker': ['THE HUNTER IS DOWN!', 'NOT SO INVISIBLE NOW.'],
  'killed-broodwarden': ['BEAST DOWN! MIND THE ACID.', 'STAY DOWN, YOU UGLY THING.'],
  'found-portal': ['A DEAD PORTAL. WHO SHUT IT?', 'SCORCH MARKS IN A RING. ODD.'],
  'found-egg': ['A SMASHED EGG. NOT OUR WORK.', 'SHELL PIECES. SOMEONE WAS HERE.'],
  'found-riftstalker': ['IT IS DEAD. THEY GOT IT FIRST.', 'WHAT COULD KILL THAT?'],
  'found-broodwarden': ['A DEAD BEAST. NOT OURS.', 'GLAD SOMEONE ELSE MET IT.'],
};

/** What the squad has already remarked on in this fight. */
export type Remarked = Set<string>;

const soldiers = (s: GameState): Unit[] => s.units.filter((u) => u.side === 'player' && u.alive);
const kindOf = (prefix: 'seen' | 'broke' | 'killed' | 'found', u: Unit): RemarkKind => `${prefix}-${u.role}` as RemarkKind;

function line(s: GameState, who: Unit, kind: RemarkKind): string {
  const lines = REMARKS[kind];
  return `${who.name.toUpperCase()}: ${lines[(s.rngState >>> 3) % lines.length]}`;
}

/** The one remark this command earns, or null. Sightings wait for the squad's own turn. */
export function creatureRemark(s: GameState, events: GameEvent[], said: Remarked): string | null {
  // kills first: who struck whom, from this command's own events
  let by: Unit | undefined;
  let out: string | null = null;
  for (const e of events) {
    if (e.type === 'shot' || e.type === 'stab' || e.type === 'grenade') by = s.units.find((u) => u.id === e.unitId);
    if (e.type !== 'died' || by?.side !== 'player') continue;
    const dead = s.units.find((u) => u.id === e.unitId);
    if (!dead || !isAlien(dead) || said.has(`dead:${dead.id}`)) continue;
    said.add(`dead:${dead.id}`);
    const who = by.alive ? by : soldiers(s)[0];
    if (who) out ??= line(s, who, kindOf(dead.role === 'portal' || dead.role === 'egg' ? 'broke' : 'killed', dead));
  }
  if (out || s.turn !== 'player') return out;
  // then a body nobody here put down, then something alive not yet noticed
  const aliens = s.units.filter(isAlien).sort((a, b) => Number(a.alive) - Number(b.alive));
  for (const u of aliens) {
    const key = u.alive ? `seen:${u.id}:${u.role}` : `dead:${u.id}`;
    if (said.has(key)) continue;
    const who = soldiers(s).find((p) => canSee(s, p, u.pos));
    if (!who) continue;
    said.add(key);
    return line(s, who, kindOf(u.alive ? 'seen' : 'found', u));
  }
  return null;
}
