import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { defaultLoadout } from '../src/core/loadout';
import { createMission } from '../src/core/missions';
import { BANTER_ID, heldTriggers, markHeard, pickBanter, talkOf, type MissionTalk, type TalkSoldier } from '../src/core/world/banter';
import { EXCHANGES, type Exchange } from '../src/core/world/bantertext';
import { storyGearRules } from '../src/core/world/base';
import { deployed } from '../src/core/world/barracks';
import { attackable, missionFor, newWorld } from '../src/core/world/world';
import { wrapText } from '../src/screens/scene';
import { unsupportedChars } from '../src/ui/font';

const NAMES = ['Alvarez', 'Brandt', 'Chen', 'Dubois'];

const soldier = (name: string, patch: Partial<TalkSoldier> = {}): TalkSoldier => ({
  id: name.toLowerCase(), name, loan: false, fate: 'ok', hp: 50, maxHp: 50,
  kills: 0, shots: 0, hits: 0, damageTaken: 0, hurt: [], ...patch,
});

/** A quiet win; one scratch on Alvarez keeps `untouched` off. `each` patches soldiers by name. */
const talk = (patch: Partial<MissionTalk> = {}, each: Record<string, Partial<TalkSoldier>> = {}): MissionTalk => ({
  won: true, turns: 5, streak: 1, barracks: [],
  squad: NAMES.map((n) => soldier(n, { ...(n === 'Alvarez' ? { damageTaken: 1 } : {}), ...each[n] })),
  ...patch,
});

const triggers = (t: MissionTalk) => heldTriggers(t).map((h) => h.trigger);
const defeat = (patch: Partial<MissionTalk> = {}): MissionTalk => talk(
  { won: false, streak: -1, barracks: ['Evans', 'Fischer'], ...patch },
  Object.fromEntries(NAMES.map((n) => [n, { fate: 'fallen', hp: 0 }])),
);
const speakersOf = (b: { lines: { as?: string }[] }) => b.lines.map((l) => l.as);
const find = (id: string) => EXCHANGES.find((e) => e.id === id)!;

describe('which triggers hold', () => {
  it('holds only any for a quiet mission', () => {
    expect(triggers(talk())).toEqual(['any']);
  });

  it.each<[string, string, boolean, MissionTalk]>([
    ['close-call', 'a quarter of the HP', true, talk({}, { Chen: { hp: 12 } })],
    ['close-call', 'one HP more', false, talk({}, { Chen: { hp: 13 } })],
    ['whiff', '4 shots, 1 hit', true, talk({}, { Chen: { shots: 4, hits: 1 } })],
    ['whiff', '3 shots', false, talk({}, { Chen: { shots: 3, hits: 0 } })],
    ['whiff', '4 shots, 2 hits', false, talk({}, { Chen: { shots: 4, hits: 2 } })],
    ['hog', '3 kills of 5', true, talk({}, { Chen: { kills: 3 }, Brandt: { kills: 2 } })],
    ['hog', '3 kills of 6', false, talk({}, { Chen: { kills: 3 }, Brandt: { kills: 3 } })],
    ['sharp', '3 of 4', true, talk({}, { Chen: { shots: 4, hits: 3 } })],
    ['sharp', '2 of 4', false, talk({}, { Chen: { shots: 4, hits: 2 } })],
    ['long', '20 turns', true, talk({ turns: 20 })],
    ['long', '19 turns', false, talk({ turns: 19 })],
    ['winning', '3 wins', true, talk({ streak: 3 })],
    ['winning', '2 wins', false, talk({ streak: 2 })],
    ['untouched', 'no damage at all', true, talk({}, { Alvarez: { damageTaken: 0 } })],
    ['untouched', 'one scratch', false, talk()],
  ])('%s with %s: %s', (trigger, _what, holds, t) => {
    expect(triggers(t).includes(trigger as never)).toBe(holds);
  });

  it('orders several triggers as the spec does', () => {
    const t = talk({ turns: 25, streak: 4 }, {
      Alvarez: { fate: 'recovered', hp: 0 },
      Brandt: { hurt: ['chen'], kills: 4 },
      Chen: { hp: 5, shots: 6, hits: 1 },
      Dubois: { shots: 4, hits: 4 },
    });
    expect(heldTriggers(t)).toEqual([
      { trigger: 'recovered', subject: 'Alvarez' },
      { trigger: 'friendly-fire', subject: 'Brandt', other: 'Chen' },
      { trigger: 'close-call', subject: 'Chen' },
      { trigger: 'whiff', subject: 'Chen' },
      { trigger: 'hog', subject: 'Brandt' },
      { trigger: 'sharp', subject: 'Dubois' },
      { trigger: 'long' },
      { trigger: 'winning' },
      { trigger: 'any' },
    ]);
  });

  it('picks the worst case as subject, ties in squad order', () => {
    const t = talk({}, {
      Alvarez: { hp: 10, shots: 4, hits: 0 },
      Brandt: { hp: 5, shots: 6, hits: 0 },
      Chen: { shots: 4, hits: 3 },
      Dubois: { shots: 4, hits: 4 },
    });
    expect(heldTriggers(t).slice(0, 3).map((h) => h.subject)).toEqual(['Brandt', 'Brandt', 'Dubois']);
    const tie = talk({}, { Brandt: { hp: 5 }, Chen: { hp: 5 } });
    expect(heldTriggers(tie)[0]).toEqual({ trigger: 'close-call', subject: 'Brandt' });
  });

  it('ignores a loan as subject but counts its kills', () => {
    const loan = { loan: true, hp: 1, shots: 8, hits: 0, kills: 3 };
    expect(triggers(talk({}, { Dubois: loan }))).toEqual(['any']);
    expect(triggers(talk({}, { Chen: { kills: 3 }, Dubois: loan }))).toEqual(['any']);
  });

  it('names the thrower and the one hit', () => {
    expect(heldTriggers(talk({}, { Brandt: { hurt: ['chen'] } }))[0])
      .toEqual({ trigger: 'friendly-fire', subject: 'Brandt', other: 'Chen' });
    expect(triggers(talk({}, { Brandt: { hurt: ['chen'] }, Chen: { fate: 'recovered', hp: 0 } })))
      .not.toContain('friendly-fire');
    expect(heldTriggers(talk({}, { Brandt: { hurt: ['chen'] }, Chen: { loan: true } }))[0])
      .toEqual({ trigger: 'friendly-fire', subject: 'Brandt', other: undefined });
  });

  it('stays silent when an original dies in a win', () => {
    const t = talk({}, { Chen: { fate: 'fallen', hp: 0 } });
    expect(heldTriggers(t)).toEqual([]);
    expect(pickBanter(t, [], 1)).toBeNull();
  });

  it('does not mourn a loan', () => {
    expect(triggers(talk({}, { Chen: { name: 'Loan 1', loan: true, fate: 'fallen', hp: 0 } }))).toEqual(['any']);
  });
});

describe('picking the exchange', () => {
  it('plays only fallen when a hire dies, with no line spoken by the dead', () => {
    const t = talk({}, { Chen: { name: 'Evans', fate: 'fallen', hp: 0 }, Brandt: { hp: 1 } });
    for (let seed = 1; seed <= 20; seed++) {
      const b = pickBanter(t, [], seed)!;
      expect(b.ids).toHaveLength(1);
      expect(b.ids[0]).toMatch(/^fallen-/);
      expect(speakersOf(b)).not.toContain('Evans');
      expect(b.lines.map((l) => l.text).join(' ')).not.toContain('{');
    }
    expect(pickBanter(t, ['fallen-2', 'fallen-3'], 1)!.lines[0].text).toContain('Evans');
  });

  it('defeat lets only the barracks speak, with losing second', () => {
    const t = defeat({ streak: -2 });
    expect(triggers(t)).toEqual(['defeat', 'losing']);
    for (let seed = 1; seed <= 20; seed++) {
      const b = pickBanter(t, [], seed)!;
      expect(b.ids.map((i) => i.replace(/-\d+$/, ''))).toEqual(['defeat', 'losing']);
      for (const name of speakersOf(b)) expect(t.barracks).toContain(name);
    }
    expect(pickBanter(defeat(), [], 1)!.ids).toHaveLength(1);
  });

  it('returns null with nobody to speak', () => {
    expect(pickBanter(talk({}, Object.fromEntries(NAMES.map((n) => [n, { loan: true }]))), [], 1)).toBeNull();
    expect(pickBanter(defeat({ barracks: [] }), [], 1)).toBeNull();
  });

  it('a lone speaker gets a one-speaker exchange', () => {
    const lone = [
      defeat({ barracks: ['Evans'] }),
      talk({ squad: [soldier('Evans', { damageTaken: 1 }), soldier('Fischer', { fate: 'fallen', hp: 0 })] }),
      talk({ squad: [soldier('Evans', { damageTaken: 1 })] }),
    ];
    for (const t of lone) {
      const b = pickBanter(t, [], 3)!;
      expect(new Set(speakersOf(b))).toEqual(new Set(['Evans']));
      expect(b.ids).toHaveLength(1);
    }
  });

  it('keeps a named line for the soldier it names', () => {
    const t = talk({}, { Dubois: { hp: 1 } });
    let named = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const b = pickBanter(t, [], seed)!;
      if (b.ids[0] !== 'close-call-4') continue;
      named += 1;
      expect(speakersOf(b).slice(0, 2)).toEqual(['Dubois', 'Chen']);
    }
    expect(named).toBeGreaterThan(0);
    const other = talk({}, { Brandt: { hp: 1 } });
    for (let seed = 1; seed <= 40; seed++) expect(pickBanter(other, [], seed)!.ids).not.toContain('close-call-4');
  });

  it('casts the thrower and the one hit, and fills the slots', () => {
    const t = talk({}, { Brandt: { hurt: ['chen'] } });
    const b = pickBanter(t, ['friendly-fire-2', 'friendly-fire-3', 'friendly-fire-4'], 1)!;
    expect(b.lines.slice(0, 2)).toEqual([
      { by: ['Chen'], as: 'Chen', text: 'Brandt. That grenade. Whose side are you on?' },
      { by: ['Brandt'], as: 'Brandt', text: 'You were standing in the plan.' },
    ]);
    const loanHit = talk({}, { Brandt: { hurt: ['chen'] }, Chen: { loan: true } });
    expect(pickBanter(loanHit, [], 1)!.ids[0]).toBe('friendly-fire-4');
    const close = talk({}, { Chen: { hp: 3 } });
    const spare = pickBanter(close, ['close-call-2', 'close-call-3'], 1)!;
    expect(spare.lines[0]).toEqual({ by: ['Chen'], as: 'Chen', text: '3 HP left. 3!' });
    expect(spare.lines[1].text).toBe('Then you had 3 to spare.');
  });

  it('adds a second exchange after a big one only', () => {
    expect(pickBanter(talk({}, { Chen: { hp: 3 } }), [], 5)!.ids.map((i) => i.replace(/-\d+$/, '')))
      .toEqual(['close-call', 'any']);
    expect(pickBanter(talk({ turns: 25 }, { Chen: { shots: 4, hits: 0 } }), [], 5)!.ids).toHaveLength(1);
  });

  it('prefers unheard, then the oldest heard', () => {
    const t = talk({ turns: 25 });
    const long = ['long-1', 'long-2', 'long-3'];
    expect(pickBanter(t, ['long-1', 'long-3'], 9)!.ids).toEqual(['long-2']);
    expect(pickBanter(t, long, 9)!.ids[0]).toMatch(/^any-/);
    expect(pickBanter(t, ['long-2', ...['any-1', 'any-2', 'any-3'], 'long-1', 'long-3'], 9)!.ids).toEqual(['long-2']);
  });

  it('moves to the next trigger when nothing fits', () => {
    const table: Exchange[] = [find('close-call-4'), find('any-1')];
    expect(pickBanter(talk({}, { Brandt: { hp: 1 } }), [], 1, table)!.ids).toEqual(['any-1']);
  });

  it('is deterministic', () => {
    const t = talk({}, { Chen: { hp: 3 } });
    expect(pickBanter(t, ['any-1'], 123)).toEqual(pickBanter(t, ['any-1'], 123));
  });

  it('marks heard, newest last', () => {
    const w = { ...newWorld(1, 'calm'), heard: ['any-1', 'any-2'] };
    expect(markHeard(w, ['any-1', 'long-1']).heard).toEqual(['any-2', 'any-1', 'long-1']);
    expect(w.heard).toEqual(['any-1', 'any-2']);
    expect(BANTER_ID).toBe('banter');
  });
});

describe('talkOf', () => {
  it('reads fates, loans and the barracks from the fight', () => {
    const base = newWorld(1, 'calm');
    const w = { ...base, squad: ['Alvarez', 'Brandt', 'Chen'] };
    const spec = missionFor(w, attackable(w)[0]);
    const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
    const s = createMission(
      def, spec.seed, deployed(w).roster, defaultLoadout(), 999, w.stash, storyGearRules(w.research.done), spec.enemyLevel,
    );
    s.status = 'won';
    s.turnNumber = 9;
    const players = s.units.filter((u) => u.side === 'player');
    for (const u of [players[1], players[2]]) {
      u.alive = false;
      u.hp = 0;
    }
    players[0].kills = 2;
    const after = { ...w, streak: 4, soldiers: w.soldiers.filter((x) => x.name !== 'Chen') };
    s.units.push(
      { ...players[0], id: 'h1', side: 'enemy', role: 'egg', alive: false },
      { ...players[0], id: 'h2', side: 'enemy', role: 'riftstalker', alive: true },
    );
    const t = talkOf(w, after, s, { [players[0].id]: { shots: 5, hits: 4, damageTaken: 3, hurt: [players[1].id] } });
    expect(t).toMatchObject({ won: true, turns: 9, streak: 4, barracks: ['Dubois'] });
    expect(t.squad.map((x) => [x.name, x.loan, x.fate])).toEqual([
      ['Alvarez', false, 'ok'], ['Brandt', false, 'recovered'], ['Chen', false, 'fallen'], ['Loan 1', true, 'ok'],
    ]);
    expect(t.squad[0]).toMatchObject({ kills: 2, shots: 5, hits: 4, damageTaken: 3, hurt: [players[1].id] });
    expect(t.squad[1]).toMatchObject({ shots: 0, hits: 0, damageTaken: 0, hurt: [] });
    expect(t.creatures).toEqual({ down: 1, loose: 1 });
  });
});

describe('every exchange', () => {
  const PERSONAL = ['recovered', 'close-call', 'whiff', 'hog', 'sharp'];

  it('has a unique id named after its trigger, and slots it can fill', () => {
    expect(new Set(EXCHANGES.map((e) => e.id)).size).toBe(EXCHANGES.length);
    for (const e of EXCHANGES) {
      expect(e.id.replace(/-\d+$/, '')).toBe(e.trigger);
      const text = e.lines.map((l) => l[1]).join(' ');
      if (text.includes('{F}')) expect(e.trigger).toBe('fallen');
      if (/\{(shots|hits|kills|hp)\}/.test(text)) expect(PERSONAL).toContain(e.trigger);
    }
  });

  it('fits two rows of the text box, in characters the font has', () => {
    for (const e of EXCHANGES) {
      for (const [, line] of e.lines) {
        const text = line.replace(/\{(F|S|O)\}/g, 'Baptiste 2').replace(/\{\w+\}/g, '99');
        expect(unsupportedChars(text), text).toEqual([]);
        expect(wrapText(text, 340).length, text).toBeLessThanOrEqual(2);
      }
    }
  });

  it('has enough for every trigger and for a lone speaker', () => {
    for (const trigger of new Set(EXCHANGES.map((e) => e.trigger))) {
      expect(EXCHANGES.filter((e) => e.trigger === trigger).length, trigger).toBeGreaterThanOrEqual(3);
    }
    for (const trigger of ['defeat', 'fallen', 'any']) {
      expect(EXCHANGES.some((e) => e.trigger === trigger && !e.s && e.lines.every((l) => l[0] === 'S')), trigger).toBe(true);
    }
    expect(new Set(EXCHANGES.map((e) => e.trigger)).size).toBe(15);
  });
});

describe('creature talk', () => {
  it('holds creature-down after a close call and before a whiff, and creature-loose with it', () => {
    const t = talk({ creatures: { down: 2, loose: 1 } }, { Chen: { hp: 5 }, Brandt: { shots: 8, hits: 1 } });
    expect(triggers(t)).toEqual(['close-call', 'creature-down', 'creature-loose', 'whiff', 'any']);
  });

  it('holds nothing about creatures when there were none, or none are left to talk about', () => {
    expect(triggers(talk({ creatures: { down: 0, loose: 0 } }))).toEqual(['any']);
    expect(triggers(talk({ creatures: { down: 0, loose: 1 } }))).toEqual(['creature-loose', 'any']);
  });

  it('a lost mission with a creature still standing talks about it after the defeat', () => {
    expect(triggers(defeat({ creatures: { down: 0, loose: 1 } }))).toEqual(['defeat', 'creature-loose']);
    const picked = pickBanter(defeat({ creatures: { down: 0, loose: 1 } }), [], 1)!;
    expect(picked.ids[0]).toMatch(/^defeat-/);
    expect(picked.ids[1]).toMatch(/^creature-loose-/);
  });

  it('a win over a creature picks a creature exchange', () => {
    const picked = pickBanter(talk({ creatures: { down: 1, loose: 0 } }), [], 1)!;
    expect(picked.ids[0]).toMatch(/^creature-down-/);
  });
});
