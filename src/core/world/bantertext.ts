import type { ORIGINALS } from './story';

export type BanterTrigger = 'defeat' | 'fallen' | 'recovered' | 'friendly-fire' | 'close-call' | 'whiff' | 'hog'
  | 'creature-down' | 'creature-loose' | 'untouched' | 'sharp' | 'long' | 'losing' | 'winning' | 'any';
export type Original = (typeof ORIGINALS)[number];

/** A short talk after a mission. `S` is the subject (or the first speaker), `O` the other one. */
export interface Exchange {
  id: string;
  trigger: BanterTrigger;
  /** An original this exchange needs as the subject, and as the other speaker. */
  s?: Original;
  o?: Original;
  lines: ['S' | 'O', string][];
}

/** Slots filled when the exchange is picked: {F} {S} {O} {hp} {shots} {hits} {kills} {turns}. */
export const EXCHANGES: readonly Exchange[] = [
  { id: 'defeat-1', trigger: 'defeat', lines: [['S', 'Nobody is coming back from that one. Who planned it?']] },
  { id: 'defeat-2', trigger: 'defeat', lines: [['S', 'The radio went quiet, Commander.'], ['O', 'Say something. You sent them.']] },
  { id: 'defeat-3', trigger: 'defeat', s: 'Brandt', lines: [['S', 'Walk me through it, Commander. Slowly.'], ['O', 'I want to hear this too.']] },

  { id: 'fallen-1', trigger: 'fallen', lines: [['S', '{F} is not coming back. Leave the bunk as it is.']] },
  { id: 'fallen-2', trigger: 'fallen', lines: [['S', 'We won. {F} did not.'], ['O', 'Then we remember what it cost.']] },
  { id: 'fallen-3', trigger: 'fallen', lines: [['S', "Somebody should write to {F}'s people."], ['O', 'I will. Go sit down.']] },

  { id: 'recovered-1', trigger: 'recovered', lines: [['S', 'I woke up on a stretcher. Did we win?'], ['O', 'We did. You slept through the good part.']] },
  { id: 'recovered-2', trigger: 'recovered', lines: [['O', 'Welcome back, {S}.'], ['S', 'Back? I barely remember leaving.']] },
  { id: 'recovered-3', trigger: 'recovered', lines: [['S', 'Next time somebody else gets carried home.'], ['O', 'I am not volunteering.']] },

  { id: 'friendly-fire-1', trigger: 'friendly-fire', lines: [['O', '{S}. That grenade. Whose side are you on?'], ['S', 'You were standing in the plan.']] },
  { id: 'friendly-fire-2', trigger: 'friendly-fire', lines: [['S', 'In my defence, it was a very good throw.'], ['O', 'It hit me.']] },
  { id: 'friendly-fire-3', trigger: 'friendly-fire', lines: [['O', 'I am still picking your grenade out of my vest.'], ['S', 'Keep it. A gift.']] },
  { id: 'friendly-fire-4', trigger: 'friendly-fire', lines: [['S', 'About that grenade. We will not be discussing it.']] },

  { id: 'close-call-1', trigger: 'close-call', lines: [['S', '{hp} HP left. {hp}!'], ['O', 'Then you had {hp} to spare.']] },
  { id: 'close-call-2', trigger: 'close-call', lines: [['S', 'My whole life flashed by. Mostly this war.'], ['O', 'Short film.']] },
  { id: 'close-call-3', trigger: 'close-call', lines: [['S', 'Commander, was nearly dying part of the plan?'], ['O', 'Everything is part of the plan. Afterwards.']] },
  { id: 'close-call-4', trigger: 'close-call', s: 'Dubois', o: 'Chen', lines: [['S', 'I thought that was it. Was that it?'], ['O', 'Not yet. Hold still.']] },

  { id: 'creature-down-1', trigger: 'creature-down', lines: [['S', 'What was that thing, Commander?'], ['O', 'Something that bleeds. That is enough for me.']] },
  { id: 'creature-down-2', trigger: 'creature-down', lines: [['S', 'I will see that claw in my sleep.'], ['O', 'You sleep? Good for you.']] },
  { id: 'creature-down-3', trigger: 'creature-down', lines: [['S', 'It stopped shimmering when it died.'], ['O', 'Then it was not as clever as it thought.']] },
  { id: 'creature-down-4', trigger: 'creature-down', s: 'Chen', o: 'Brandt', lines: [['O', 'You looked at it up close, Chen. Well?'], ['S', 'It had no business being alive. Now it has none.']] },
  { id: 'creature-down-5', trigger: 'creature-down', lines: [['S', 'Egg, portal, I will not go near one again.'], ['O', 'You will, when the Commander says so.']] },
  { id: 'creature-down-6', trigger: 'creature-down', lines: [['S', 'We should write a report on it.'], ['O', 'Nobody would believe us.']] },

  { id: 'creature-loose-1', trigger: 'creature-loose', lines: [['S', 'Something is out there that is neither us nor them.'], ['O', 'Then keep the gate locked tonight.']] },
  { id: 'creature-loose-2', trigger: 'creature-loose', lines: [['S', 'Did anybody count the claws on that thing?'], ['O', 'Do not. It will only come back.']] },
  { id: 'creature-loose-3', trigger: 'creature-loose', lines: [['S', 'Two armies and a monster. Who pays for this?'], ['O', 'Nobody. That is the beauty of it.']] },
  { id: 'creature-loose-4', trigger: 'creature-loose', lines: [['S', 'It is still out there. I can feel it looking.']] },

  { id: 'whiff-1', trigger: 'whiff', lines: [['S', 'Shots fired: {shots}. On target: {hits}.'], ['O', 'The rest were warnings, I assume.']] },
  { id: 'whiff-2', trigger: 'whiff', lines: [['O', '{S}, the enemy sends thanks for your aim.'], ['S', 'The sights are off. Obviously.']] },
  { id: 'whiff-3', trigger: 'whiff', lines: [['S', 'I was keeping their heads down.'], ['O', 'Hits: {hits}. Shots: {shots}. Very gently down.']] },
  { id: 'whiff-4', trigger: 'whiff', s: 'Chen', o: 'Brandt', lines: [['O', 'Were you aiming, Chen?'], ['S', 'I am a medic. I try not to hurt people.']] },

  { id: 'hog-1', trigger: 'hog', lines: [['S', '{kills} for me. Who is counting?'], ['O', 'You. Loudly.']] },
  { id: 'hog-2', trigger: 'hog', lines: [['O', 'Leave some for the rest of us, {S}.'], ['S', 'Then be quicker.']] },
  { id: 'hog-3', trigger: 'hog', lines: [['S', 'I should be paid per head.'], ['O', 'Take it up with the Commander.']] },
  { id: 'hog-4', trigger: 'hog', s: 'Brandt', lines: [['O', '{kills} down, Brandt.'], ['S', 'It is called efficiency. Try it.']] },

  { id: 'untouched-1', trigger: 'untouched', lines: [['S', "Nobody got hurt. Who is in the Commander's chair?"], ['O', 'Quiet. They might try something bold.']] },
  { id: 'untouched-2', trigger: 'untouched', lines: [['S', 'Not a scratch. I am suspicious.'], ['O', 'Enjoy it. The Commander will fix that.']] },
  { id: 'untouched-3', trigger: 'untouched', lines: [['S', 'Clean job, Commander. Do it again so I believe it.']] },

  { id: 'sharp-1', trigger: 'sharp', lines: [['O', '{hits} hits from {shots} shots, {S}. Show-off.'], ['S', 'Ammunition costs money.']] },
  { id: 'sharp-2', trigger: 'sharp', lines: [['S', 'Did anyone see that shooting?'], ['O', 'Not yet, but I feel we are about to hear about it.']] },
  { id: 'sharp-3', trigger: 'sharp', lines: [['O', 'Who taught you to shoot like that?'], ['S', 'Someone who missed a lot.']] },
  { id: 'sharp-4', trigger: 'sharp', s: 'Alvarez', lines: [['O', 'Nice shooting, Alvarez.'], ['S', 'It was adequate.']] },

  { id: 'long-1', trigger: 'long', lines: [['S', '{turns} turns, Commander. I aged.'], ['O', 'You were old when we started.']] },
  { id: 'long-2', trigger: 'long', lines: [['S', 'Why did we take the scenic route?'], ['O', 'The Commander likes to look at every wall.']] },
  { id: 'long-3', trigger: 'long', lines: [['S', '{turns} turns. Next time, pack lunch.']] },

  { id: 'losing-1', trigger: 'losing', lines: [['S', 'That is more than one in a row, Commander.'], ['O', 'Say the number. Or I will.']] },
  { id: 'losing-2', trigger: 'losing', lines: [['S', 'I am asking seriously. Do you have a plan?'], ['O', 'Ask it louder.']] },
  { id: 'losing-3', trigger: 'losing', lines: [['S', 'At some point it stops being bad luck.']] },

  { id: 'winning-1', trigger: 'winning', lines: [['S', 'I hate to say it. The Commander knows the job.'], ['O', 'Never say that where they can hear.']] },
  { id: 'winning-2', trigger: 'winning', lines: [['S', 'Another one. Are we good at this now?'], ['O', 'The Commander is getting less bad at it.']] },
  { id: 'winning-3', trigger: 'winning', lines: [['S', 'I had money on us losing by now.'], ['O', 'Then pay up.']] },

  { id: 'any-1', trigger: 'any', lines: [['S', 'Somebody make coffee. I will pretend it is good.']] },
  { id: 'any-2', trigger: 'any', lines: [['S', 'Same time tomorrow?'], ['O', 'If the Commander says so. Sadly.']] },
  { id: 'any-3', trigger: 'any', lines: [['S', 'What did we learn today?'], ['O', 'The chopper seats are still terrible.']] },
];
