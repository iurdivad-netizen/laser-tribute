import type { Scene, SceneLine } from './story';
import { CAPITAL_REGION } from './planet';
import { capitalOpen, regionsHeld, type World } from './world';

/** Meridian's commander on the planet, who holds the Citadel and talks to the squad over the radio. */
export const COMMANDER = 'Krail';

/** The lieutenant who holds each gate of the Citadel, by region. */
const LIEUTENANTS: Readonly<Record<number, string>> = { 22: 'Bexley', 23: 'Mercer', 24: 'Oduya' };

/** They take more killing than an enemy soldier's 40 HP. */
const LIEUTENANT_HP = 60;
const COMMANDER_HP = 90;

/** The named officer a region's attackers will meet, if any. A gate that fell once has lost its lieutenant for good. */
export function officerFor(w: World, region: number): { name: string; hp: number } | undefined {
  if (region === CAPITAL_REGION) return { name: COMMANDER, hp: COMMANDER_HP };
  const name = LIEUTENANTS[region];
  return name && !w.seen.includes(gateScene(region)) ? { name, hp: LIEUTENANT_HP } : undefined;
}

const gateScene = (region: number): string => `krail-gate-${region}`;
const ALL = ['Alvarez', 'Brandt', 'Chen', 'Dubois'];
const krail = (text: string): SceneLine => ({ by: ALL, as: COMMANDER, text });
const say = (by: string[], text: string): SceneLine => ({ by, text });
const active = (f: (w: World) => boolean) => (w: World): boolean => w.status === 'active' && f(w);

const gateLost = (region: number, line: string, answer: SceneLine): Scene => ({
  id: gateScene(region),
  when: active((w) => w.regions[region].holder === 'player'),
  lines: [krail(line), answer],
});

/** What the commander has to say, each once. */
export const KRAIL_SCENES: Scene[] = [
  {
    id: 'krail-hello',
    when: active((w) => regionsHeld(w) >= 3),
    lines: [
      krail('This is Commander Krail of Meridian Holdings. You are standing on company property.'),
      say(['Brandt', 'Alvarez'], 'Send us a bill.'),
      krail('I will send you something. Keep this channel open.'),
    ],
  },
  {
    id: 'krail-counter',
    when: active((w) => w.assault !== undefined),
    lines: [
      krail('You took something of mine. I am taking it back today.'),
      say(['Alvarez', 'Brandt'], 'At least they called ahead.'),
    ],
  },
  {
    id: 'krail-beaten',
    when: active((w) => w.streak <= -2),
    lines: [
      krail('Two defeats in a row. My clerks have stopped writing your names down.'),
      say(['Dubois', 'Chen'], 'Tell them to sharpen their pencils.'),
    ],
  },
  {
    id: 'krail-friends',
    when: active((w) => w.regions.filter((r) => r.holder === 'allied').length >= 3),
    lines: [
      krail('Three settlements are sheltering you. I have their names. I have a long memory.'),
      say(['Chen', 'Dubois'], 'So do they.'),
    ],
  },
  gateLost(22, 'Bexley held Bastion North for nine years. You will answer for Bexley.', say(['Brandt', 'Alvarez'], 'Get in line, Commander.')),
  gateLost(23, 'Mercer was careful. Mercer was always careful. How did you do it?', say(['Chen', 'Dubois'], 'We were careful too.')),
  gateLost(24, 'Highfort is gone, and Oduya with it. That was the best officer I had.', say(['Alvarez', 'Brandt'], 'Then you are running out.')),
  {
    id: 'krail-citadel',
    when: active((w) => capitalOpen(w) && w.seen.includes('citadel-open')),
    lines: [
      krail('You can see my walls now. Nobody has ever walked back down from them.'),
      krail('I will be inside, waiting for you. I do not send others to do this part.'),
      say(['Alvarez', 'Brandt'], 'Good. Saves us looking.'),
    ],
  },
  {
    // the officer who dies in the Citadel under this name was a double
    id: 'krail-escape',
    when: (w) => w.status === 'won' && w.seen.includes('victory'),
    lines: [
      say(['Chen', 'Dubois'], 'The body in the command room. Right coat, wrong face. That is not Krail.'),
      krail('A good likeness, I thought. I was gone before your first shot.'),
      krail('You have my Citadel now. Go up on the walls and see which way the guns point.'),
      krail('They point inward. I was never keeping you out. Leave the lights on.'),
    ],
  },
];
