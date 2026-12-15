import { isAlien } from '../factions';
import type { Tally } from '../tally';
import type { GameState } from '../types';
import { deployed } from './barracks';
import { EXCHANGES, type BanterTrigger, type Exchange } from './bantertext';
import { ORIGINALS, type SceneLine } from './story';
import { missionSeed, type World } from './world';

/** The scene id of the talk after a mission; it is never recorded in `World.seen`. */
export const BANTER_ID = 'banter';

export interface TalkSoldier {
  id: string; name: string; loan: boolean; fate: 'ok' | 'recovered' | 'fallen';
  hp: number; maxHp: number; kills: number; shots: number; hits: number; damageTaken: number; hurt: string[];
}

/** What happened in a mission, as far as the soldiers talk about it. */
export interface MissionTalk {
  won: boolean; turns: number; streak: number; squad: TalkSoldier[]; barracks: string[];
  /** The hybrids of the mission: how many portals, eggs and creatures were destroyed, and how many creatures still stood at its end. */
  creatures?: { down: number; loose: number };
}

/** A trigger that holds, with the names of the soldiers it is about. */
export interface Held { trigger: BanterTrigger; subject?: string; other?: string }

/** `before` is the world the squad left from, `after` the one `resolve` returned. */
export function talkOf(before: World, after: World, finished: GameState, tally: Tally): MissionTalk {
  const { roster, mercs } = deployed(before);
  const players = finished.units.filter((u) => u.side === 'player');
  const squad = players.slice(0, roster.length).map((u, i): TalkSoldier => {
    const name = roster[i].name;
    const counts = Object.hasOwn(tally, u.id) ? tally[u.id] : { shots: 0, hits: 0, damageTaken: 0, hurt: [] };
    return {
      id: u.id,
      name,
      loan: i >= roster.length - mercs,
      fate: u.alive ? 'ok' : after.soldiers.some((s) => s.name === name) ? 'recovered' : 'fallen',
      hp: u.hp,
      maxHp: u.maxHp,
      kills: u.kills,
      ...counts,
    };
  });
  const away = new Set(squad.map((s) => s.name));
  return {
    won: finished.status === 'won',
    turns: finished.turnNumber,
    streak: after.streak,
    squad,
    barracks: after.soldiers.map((s) => s.name).filter((n) => !away.has(n)),
    creatures: {
      down: finished.units.filter((u) => isAlien(u) && !u.alive).length,
      loose: finished.units.filter((u) => u.alive && (u.role === 'riftstalker' || u.role === 'broodwarden')).length,
    },
  };
}

const isOriginal = (name: string): boolean => (ORIGINALS as readonly string[]).includes(name);
const rate = (s: TalkSoldier): number => s.hits / s.shots;
const share = (s: TalkSoldier): number => s.hp / s.maxHp;

/** The first of the best by `score`, so ties go to squad order. */
const best = (list: TalkSoldier[], score: (s: TalkSoldier) => number): TalkSoldier | undefined =>
  list.reduce<TalkSoldier | undefined>((top, s) => (!top || score(s) > score(top) ? s : top), undefined);

/** The triggers this mission allows, most important first. Loaned mercenaries are never the subject. */
export function heldTriggers(t: MissionTalk): Held[] {
  const loose: Held[] = (t.creatures?.loose ?? 0) > 0 ? [{ trigger: 'creature-loose' }] : [];
  if (!t.won) return [{ trigger: 'defeat' }, ...loose, ...(t.streak <= -2 ? [{ trigger: 'losing' } as const] : [])];
  const own = t.squad.filter((s) => !s.loan);
  const fallen = own.filter((s) => s.fate === 'fallen');
  // An original's death belongs to the memorial scene alone.
  if (fallen.some((s) => isOriginal(s.name))) return [];
  if (fallen.length > 0) return [{ trigger: 'fallen' }];

  const held: Held[] = [];
  const about = (trigger: BanterTrigger, s: TalkSoldier | undefined) => {
    if (s) held.push({ trigger, subject: s.name });
  };
  about('recovered', own.find((s) => s.fate === 'recovered'));
  for (const s of own) {
    const victim = s.hurt.map((id) => t.squad.find((x) => x.id === id)).find((x) => x?.fate === 'ok');
    if (!victim) continue;
    held.push({ trigger: 'friendly-fire', subject: s.name, other: victim.loan ? undefined : victim.name });
    break;
  }
  about('close-call', best(own.filter((s) => s.fate === 'ok' && share(s) <= 0.25), (s) => -share(s)));
  if ((t.creatures?.down ?? 0) > 0) held.push({ trigger: 'creature-down' });
  held.push(...loose);
  about('whiff', best(own.filter((s) => s.shots >= 4 && rate(s) <= 0.25), (s) => s.shots));
  const kills = t.squad.reduce((n, s) => n + s.kills, 0);
  about('hog', own.find((s) => s.kills >= 3 && s.kills * 2 > kills));
  if (t.squad.every((s) => s.damageTaken === 0)) held.push({ trigger: 'untouched' });
  about('sharp', best(own.filter((s) => s.shots >= 4 && rate(s) >= 0.75), rate));
  if (t.turns >= 20) held.push({ trigger: 'long' });
  if (t.streak >= 3) held.push({ trigger: 'winning' });
  held.push({ trigger: 'any' });
  return held;
}

/** An exchange with the soldiers who would say it. */
interface Cast { exchange: Exchange; held: Held; s: string; o?: string }

const uses = (e: Exchange, role: 'S' | 'O'): boolean =>
  e.lines.some(([by, text]) => by === role || text.includes(`{${role}}`));

function cast(exchange: Exchange, held: Held, speakers: string[], seed: number, n: number): Cast | null {
  const needsOther = uses(exchange, 'O') || exchange.o !== undefined;
  const others = (s: string): string[] => {
    const pool = held.trigger === 'friendly-fire' ? (held.other ? [held.other] : []) : speakers.filter((x) => x !== s);
    return pool.filter((x) => !exchange.o || x === exchange.o);
  };
  const firsts = (held.subject ? [held.subject] : speakers)
    .filter((s) => speakers.includes(s) && (!exchange.s || s === exchange.s) && (!needsOther || others(s).length > 0));
  if (firsts.length === 0) return null;
  const s = firsts[missionSeed(seed, n, 1) % firsts.length];
  const pool = needsOther ? others(s) : [];
  return { exchange, held, s, o: pool[missionSeed(seed, n, 2) % pool.length] };
}

/** The first trigger with an unheard exchange that can be cast; else the fitting one heard longest ago. */
function choose(
  held: Held[], speakers: string[], heard: readonly string[], seed: number, n: number, table: readonly Exchange[],
): Cast | null {
  let oldest: Cast | null = null;
  for (const h of held) {
    const fitting = table.filter((e) => e.trigger === h.trigger)
      .map((e) => cast(e, h, speakers, seed, n))
      .filter((c): c is Cast => c !== null);
    const fresh = fitting.filter((c) => !heard.includes(c.exchange.id));
    if (fresh.length > 0) return fresh[missionSeed(seed, n) % fresh.length];
    for (const c of fitting) {
      if (!oldest || heard.indexOf(c.exchange.id) < heard.indexOf(oldest.exchange.id)) oldest = c;
    }
  }
  return oldest;
}

const BIG: readonly BanterTrigger[] = ['recovered', 'friendly-fire', 'close-call'];

/** The talk after this mission: one exchange, sometimes two; null when there is nobody or nothing to say. */
export function pickBanter(
  t: MissionTalk, heard: readonly string[], seed: number, table: readonly Exchange[] = EXCHANGES,
): { ids: string[]; lines: SceneLine[] } | null {
  const speakers = t.won ? t.squad.filter((s) => !s.loan && s.fate !== 'fallen').map((s) => s.name) : t.barracks;
  const held = heldTriggers(t);
  // `losing` only ever follows `defeat`.
  const first = choose(held.filter((h) => h.trigger !== 'losing'), speakers, heard, seed, 0, table);
  if (!first) return null;
  const picked = [first];
  const trigger = first.held.trigger;
  if (trigger === 'defeat' || BIG.includes(trigger)) {
    const second = choose(held.slice(held.indexOf(first.held) + 1), speakers, heard, seed, 1, table);
    if (second) picked.push(second);
  }
  const fallen = t.squad.find((s) => !s.loan && s.fate === 'fallen')?.name ?? '';
  const lines = picked.flatMap(({ exchange, held: h, s, o }) => {
    const subject = t.squad.find((x) => x.name === h.subject);
    const slots: Record<string, string | number> = {
      S: s, O: o ?? '', F: fallen, turns: t.turns,
      shots: subject?.shots ?? 0, hits: subject?.hits ?? 0, kills: subject?.kills ?? 0, hp: subject?.hp ?? 0,
    };
    return exchange.lines.map(([by, text]): SceneLine => {
      const name = by === 'S' ? s : o!;
      return { by: [name], as: name, text: text.replace(/\{(\w+)\}/g, (_, key: string) => String(slots[key])) };
    });
  });
  return { ids: picked.map((c) => c.exchange.id), lines };
}

export function markHeard(w: World, ids: readonly string[]): World {
  return { ...w, heard: [...w.heard.filter((id) => !ids.includes(id)), ...ids] };
}
