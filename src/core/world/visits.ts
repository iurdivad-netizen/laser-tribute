import type { Scene, SceneLine } from './story';
import type { World } from './world';

const say = (by: string[], text: string): SceneLine => ({ by, text });
const LEAD = ['Alvarez', 'Brandt'];
const HARD = ['Brandt', 'Alvarez'];
const MEDIC = ['Chen', 'Dubois'];
const YOUNG = ['Dubois', 'Chen'];

/** The event of one place, played when the squad has just been there: a settlement joins, a wild region is searched. */
const visitTo = (region: number, lines: SceneLine[], choice: Scene['choice']): Scene => ({
  id: `visit-${region}`,
  when: (w: World) => w.status === 'active' && (w.regions[region].visited || w.regions[region].holder === 'allied'),
  lines,
  choice,
});

/** One event for each settlement and each wild region. */
export const VISITS: Scene[] = [
  visitTo(3, [say(YOUNG, 'A crashed supply drone, half buried. The cargo bay is still locked.'), say(HARD, 'So is a mine, until it is not.')], [
    {
      label: 'FORCE IT OPEN', effect: { stash: 'armour' }, reply: [say(YOUNG, 'Body armour. Somebody up there likes us.')],
      risk: { chance: 0.35, effect: { days: 2 }, reply: [say(MEDIC, 'It was rigged. Two days of burn dressings, and nothing to show for it.')] },
    },
    { label: 'STRIP THE HULL', effect: { credits: 15 }, reply: [say(LEAD, 'Scrap is scrap. It pays.')] },
  ]),
  visitTo(5, [say(YOUNG, 'The tinkers will repair a scope for us, if we pay for the glass.'), say(MEDIC, 'Or they will buy the spare parts we carry.')], [
    { label: 'BUY THE SCOPE', effect: { credits: -12, stash: 'scope' }, reply: [say(YOUNG, 'Clear as morning. Worth it.')] },
    { label: 'SELL THE PARTS', effect: { credits: 15 }, reply: [say(LEAD, 'We travel lighter, and richer.')] },
  ]),
  visitTo(9, [say(LEAD, 'An old soldier in Greenwater wants to come with us.'), say(HARD, 'Old soldiers are old for a reason. I like this one.')], [
    { label: 'TAKE THEM ON', effect: { recruit: 5 }, reply: [say(HARD, 'Welcome back to the war.')] },
    { label: 'TAKE SUPPLIES', effect: { credits: 30 }, reply: [say(LEAD, 'Keep your garden. We will take the crates.')] },
  ]),
  visitTo(10, [say(YOUNG, 'Fresh tracks. A Meridian courier, alone and tired.'), say(HARD, 'Couriers carry pay. Couriers also carry radios.')], [
    {
      label: 'CHASE THEM', effect: { credits: 45 }, reply: [say(HARD, 'A full pay chest. They can walk home.')],
      risk: { chance: 0.4, effect: { credits: -15, days: 1 }, reply: [say(LEAD, 'They were faster than us, and we lost a pack in the river.')] },
    },
    { label: 'LET THEM GO', effect: { stash: 'clip' }, reply: [say(YOUNG, 'They dropped a clip. We will call that a fair trade.')] },
  ]),
  visitTo(15, [say(MEDIC, 'Marrow Springs has a fever going round. I can treat it, but it takes time.'), say(HARD, 'Time is what we do not have.')], [
    { label: 'STAY AND HELP', effect: { days: 2, credits: 40, stash: 'medkit' }, reply: [say(MEDIC, 'Nobody died. They insisted on paying us.')] },
    { label: 'MOVE ON', effect: {}, reply: [say(LEAD, 'We leave them clean water, and we go.')] },
  ]),
  visitTo(17, [say(YOUNG, 'There is a bunker under the glass. The air down there smells wrong.'), say(MEDIC, 'I would not go down there. I would also like to know what is in it.')], [
    {
      label: 'GO DOWN', effect: { stash: 'sniper' }, reply: [say(YOUNG, 'A sniper rifle, still in its grease. Hello, beautiful.')],
      risk: { chance: 0.5, effect: { days: 3 }, reply: [say(MEDIC, 'Bad air. Three days before anyone could walk straight.')] },
    },
    { label: 'SEAL IT', effect: { credits: 10 }, reply: [say(LEAD, 'Some doors stay shut. We sold the pump.')] },
  ]),
  visitTo(20, [say(HARD, 'Somebody left a smuggler cache in the fen. Fire bombs, by the smell.'), say(YOUNG, 'Somebody will want them back.')], [
    { label: 'TAKE A BOMB', effect: { stash: 'incendiary' }, reply: [say(HARD, 'Careful with that. No, more careful.')] },
    {
      label: 'WAIT FOR THEM', effect: { days: 1, credits: 50 }, reply: [say(LEAD, 'They paid us to forget the place. I have forgotten it.')],
      risk: { chance: 0.4, effect: { days: 2 }, reply: [say(YOUNG, 'Nobody came. Two days of mosquitoes.')] },
    },
  ]),
  visitTo(21, [say(LEAD, 'The harbor master has a crate that fell off a Meridian ship.'), say(MEDIC, 'Twenty-five credits, no questions. I have several questions.')], [
    {
      label: 'BUY THE CRATE', effect: { credits: -25, stash: 'smg' }, reply: [say(HARD, 'An SMG, brand new. I like this town.')],
      risk: { chance: 0.25, effect: { credits: -25 }, reply: [say(MEDIC, 'Bricks. Very well wrapped bricks.')] },
    },
    { label: 'NO THANKS', effect: {}, reply: [say(LEAD, 'We buy guns from people who show us the guns.')] },
  ]),
  visitTo(26, [say(YOUNG, 'Last Light has one good shot, and nobody left to shoot for.'), say(LEAD, 'They also have a flare stock they will never use.')], [
    { label: 'TAKE THE SHOT', effect: { recruit: 5 }, reply: [say(LEAD, 'One more for the road up.')] },
    { label: 'SELL FLARES', effect: { credits: 40 }, reply: [say(HARD, 'It burned bright. So did the price.')] },
  ]),
  visitTo(27, [say(MEDIC, 'The pilgrims ask for guards on the road. Two days there and back.'), say(HARD, 'They pay in prayers.')], [
    {
      label: 'ESCORT THEM', effect: { days: 2, credits: 55 }, reply: [say(HARD, 'They pay in prayers and silver. I take it back.')],
      risk: { chance: 0.3, effect: { days: 2, credits: 10 }, reply: [say(LEAD, 'Raiders took the wagons. The people are safe. That will have to do.')] },
    },
    { label: 'DECLINE', effect: { stash: 'smoke' }, reply: [say(MEDIC, 'They gave us a smoke canister anyway. Now I feel worse.')] },
  ]),
  visitTo(28, [say(YOUNG, 'You can hear Meridian radio up here. All of it.'), say(LEAD, 'We could listen for a while.')], [
    { label: 'LISTEN IN', effect: { days: 1, stash: 'scanner' }, reply: [say(YOUNG, 'I built the set into a scanner. We can keep it.')] },
    { label: 'SELL THE SPOT', effect: { credits: 25 }, reply: [say(HARD, 'The smugglers paid well for a good echo.')] },
  ]),
  visitTo(29, [say(HARD, 'A Meridian convoy is stuck in the pass. Snow up to the axles.'), say(MEDIC, 'The storm is not finished.')], [
    {
      label: 'RAID IT', effect: { credits: 70 }, reply: [say(HARD, 'Seventy credits, and a lot of cold boots.')],
      risk: { chance: 0.45, effect: { days: 3 }, reply: [say(MEDIC, 'The storm closed on us. Three days in a cave.')] },
    },
    { label: 'TURN BACK', effect: { stash: 'grenade' }, reply: [say(LEAD, 'We found a grenade on the way down. Good enough.')] },
  ]),
];
