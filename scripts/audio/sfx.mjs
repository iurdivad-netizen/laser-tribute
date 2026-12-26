// Every sound effect: how many takes, how loud (dB, see `punch` in dsp.mjs) and how it is made.
import {
  R, ad, add, both, brown, cords, db, drift, drive, eq, fadeOut, fall, filt, fm, gain, inRoom, limit, line, make, metal, midi, mix, modes,
  osc, peak, pink, punch, rnd, room, scatter, seed, throat, unit, white,
} from './dsp.mjs';

let rooms;
/** The places sounds happen in: a close metal room, a bunker hall, a wide open space and a bright cue space. */
const space = (k) => {
  if (!rooms) {
    seed(77);
    rooms = {
      close: room({ sec: 0.35, pre: 0.004, size: 0.012, bright: 0.45 }),
      hall: room({ sec: 1.1, pre: 0.012, size: 0.035, early: 12, bright: 0.35 }),
      open: room({ sec: 2.4, pre: 0.03, size: 0.09, early: 9, bright: 0.12, low: 1.2 }),
      cue: room({ sec: 1.4, pre: 0.015, size: 0.03, bright: 0.7 }),
    };
  }
  return rooms[k];
};
const place = (x, k, wet, pan) => inRoom(x, space(k), wet, pan);
const semis = (n) => 2 ** (n / 12);
const vary = (n = 0.5) => semis(R(-n, n));

// ---- building blocks ----
/** Air tearing: noise whose loudness flutters, so it never sounds like plain hiss. */
const torn = (sec, rate = 220) => { const d = drift(rate); return gain(pink(sec), (t) => 0.7 + 0.6 * d(t)); };
/** The low push of a shot or blast. */
const thump = (sec, f0, f1, tau, dec) => gain(osc(sec, fall(f0, f1, tau)), ad(0.0015, dec));
/** A small metal part snapping home: a few hard contacts in quick succession, not one clean knock. */
const clack = (f, dec = 0.05, body = 0.5) => {
  const out = new Float64Array(Math.round(44100 * (dec * 1.6 + 0.03)));
  for (let i = 0, t = 0, n = 2 + Math.floor(R(0, 3)); i < n; i++, t += R(0.003, 0.011)) {
    const g = i ? R(0.25, 0.7) : 1;
    add(out, gain(filt(white(0.012), 'hp', 1800), ad(0.0002, R(0.003, 0.008))), t, 0.9 * g);
    add(out, metal(dec * 1.5, f * R(0.9, 1.1), dec, 30), t, 0.22 * g);
  }
  add(out, gain(filt(pink(0.05), 'bp', R(180, 420), 0.6), ad(0.0008, 0.03)), 0, body * 1.6);
  return out;
};
/** Cloth and webbing moving. */
const cloth = (sec, env, f = 1600) => gain(filt(filt(torn(sec, 60), 'bp', (t) => f * (1 + 0.4 * Math.sin(t * 21))), 'hp', 300), env);
/** Something heavy meeting the floor. */
const thud = (f, dec = 0.16) => mix(
  [thump(dec * 1.3, f * 2.2, f, 0.012, dec), 0, 1],
  [gain(filt(pink(dec), 'lp', 700), ad(0.001, dec * 0.6)), 0, 1.1],
  [modes(dec, [[f * 3.1, dec * 0.4, 0.3], [f * 4.7, dec * 0.3, 0.2]]), 0, 0.6],
);
/** A cartridge case bouncing on the floor. */
const casing = (f = 4200) => {
  const out = new Float64Array(44100 * 0.5);
  for (let t = 0, gap = R(0.09, 0.13), g = 1; t < 0.42 && g > 0.08; t += gap, gap *= 0.62, g *= 0.6) add(out, metal(0.14, f * R(0.96, 1.04), 0.1, 9), t, g * 0.3);
  return out;
};

const gun = ({ sec = 0.4, crack = 1, crackDec = 0.012, body = 500, bodyDec = 0.09, low = [170, 52, 0.02, 0.16], lowG = 1, k = 2.4, air = 0.25, bolt = 0, boltAt = 0.05, wet = 0.5, far = 0.35, shell = 0, tone = 0 }) => {
  const v = vary(0.7);
  const wave = make(0.004, (t) => (t < 0.0012 ? 1 - t / 0.0006 : 0)); // the pressure wave itself
  const dry = mix(
    [unit(wave), 0, crack * 1.2],
    [gain(filt(white(crackDec * 2), 'hp', 1400 * v), ad(0.0002, crackDec)), 0, crack * 1.1],
    [gain(filt(torn(bodyDec * 1.6, 900), 'hp', 2600), ad(0.0005, bodyDec * 0.8)), 0, crack * 1.9], // burning powder
    [gain(filt(torn(bodyDec * 2, 400), 'bp', fall(body * 5 * v, body * v, 0.012), 0.6), ad(0.0006, bodyDec)), 0, 3.4],
    [thump(low[3] * 1.4, low[0] * v, low[1] * v, low[2], low[3]), 0, 1.2 * lowG],
    [gain(filt(torn(sec, 120), 'lp', fall(3500, 350, 0.06)), ad(0.004, sec * 0.8)), 0, air * 2],
  );
  const shot = eq(eq(drive(unit(dry), k), 180, 3, 0.8), 3600, 4 + tone, 0.6);
  if (bolt) add(shot, unit(clack(R(1500, 1900), 0.06)), boltAt, bolt);
  const out = place(mix([shot], [new Float64Array(44100 * sec)]), 'hall', wet);
  const tail = place(filt(shot, 'lp', 1500), 'open', 1);
  const all = tail.map((x, c) => mix([out[c]], [gain(x, 1), 0, far]));
  if (shell) place(unit(casing(R(3800, 4700))), 'close', 0.4, R(0.3, 0.6)).forEach((x, c) => add(all[c], x, 0.28, shell));
  return all;
};

/** Pops, clods and shards thrown out by a blast. */
const debris = (sec, rate, from = 300, to = 2600) => scatter(sec, rate, (t) => {
  const f = from * (to / from) ** rnd(), g = R(0.15, 1) ** 2 * (1 - (0.7 * t) / sec);
  return gain(rnd() < 0.35 ? metal(0.1, f * 1.5, R(0.03, 0.09), 5) : mix([gain(filt(white(0.05), 'bp', f, 2), ad(0.0005, R(0.012, 0.045))), 0, 2]), g);
});
const crackle = (sec, rate) => mix(
  [scatter(sec, rate, () => gain(filt(white(0.02), 'bp', R(900, 5500), R(1, 4)), (t) => R(0.6, 1) * ad(0.0003, 0.009)(t))), 0, 1.6],
  [scatter(sec, (t) => (typeof rate === 'function' ? rate(t) : rate) * 0.12, () => gain(filt(white(0.06), 'bp', R(350, 1200), 2), ad(0.0005, R(0.02, 0.05)))), 0, 3],
);
/** The roar of flames: low noise that licks and breathes. */
const flames = (sec, lick = 9) => {
  const a = drift(lick), b = drift(lick * 2.7);
  return mix(
    [gain(filt(brown(sec), 'lp', 420), (t) => 1 + 0.6 * a(t)), 0, 1.4],
    [gain(filt(pink(sec), 'bp', (t) => 620 + 260 * a(t), 0.7), (t) => 0.7 + 0.5 * b(t)), 0, 0.9],
  );
};
const blast = ({ sec, sub = 1, bright = 6000, dec = 0.5, bits = 60, wet = 0.6 }) => {
  const v = vary(0.8), rum = drift(14);
  const dry = drive(unit(mix(
    [gain(filt(white(0.03), 'hp', 900), ad(0.0002, 0.014)), 0, 1.4],
    [gain(torn(dec * 2, 160), (t) => ad(0.002, dec)(t)), 0, 1.6],
    [gain(filt(torn(dec * 2.4, 90), 'lp', fall(bright * v, 260, 0.09), 0.8), ad(0.003, dec * 1.6)), 0, 3.2],
    [gain(osc(sec * 0.6, (t) => (30 + 85 * Math.exp(-t / 0.07)) * v), ad(0.004, sec * 0.55)), 0, 1.7 * sub],
  )), 3.2);
  const rumble = gain(filt(brown(sec), 'lp', fall(300, 90, 0.4)), (t) => Math.min(1, t / 0.05) * Math.exp((-5 * t) / sec) * (1 + 0.5 * rum(t)));
  const all = place(mix([dry], [unit(rumble), 0, 0.6 * sub], [new Float64Array(44100 * sec)]), 'open', wet);
  const r = unit(debris(sec * 0.75, (t) => bits * Math.exp(-t / (sec * 0.25))));
  place(r, 'hall', 0.6, -0.4).forEach((x, c) => add(all[c], x, 0.09, 0.2));
  place(unit(debris(sec * 0.75, (t) => bits * 0.7 * Math.exp(-t / (sec * 0.3)))), 'hall', 0.6, 0.5).forEach((x, c) => add(all[c], x, 0.13, 0.17));
  return all;
};

// ---- voices ----
const VOWEL = {
  a: [[760, 7, 1], [1180, 8, 0.7], [2550, 9, 0.28], [3500, 9, 0.14]],
  u: [[430, 7, 1], [980, 8, 0.5], [2350, 9, 0.16], [3300, 9, 0.08]],
  o: [[540, 7, 1], [880, 8, 0.75], [2450, 9, 0.18], [3300, 9, 0.09]],
};
/** One cry: a throat moving from one vowel to another while pitch and strain follow their curves. */
const cry = ({ sec, f0, from = 'a', to = 'u', env, rough = 0.5, breath = 0.25, size = 1, open = 0.5 }) => {
  const x = cords(sec, f0, { rough, breath });
  const f = VOWEL[from].map(([a, q, g], i) => {
    const [b, , h] = VOWEL[to][i], m = (t) => Math.min(1, Math.max(0, (t / sec - open) / (1 - open)));
    return [(t) => (a + (b - a) * m(t)) * size, q, (g + h) / 2];
  });
  const v = mix([throat(x, f), 0, 1], [filt(x, 'lp', 320), 0, 0.25]);
  return gain(drive(unit(v), 1.6), env);
};
const beast = ({ sec, f0, env, size = 0.62, rough = 0.85 }) => {
  const low = cry({ sec, f0, env, rough, breath: 0.5, size, from: 'a', to: 'o' });
  const under = cry({ sec, f0: (t) => f0(t) * 0.503, env, rough: 1, breath: 0.4, size: size * 0.85, from: 'o', to: 'u' });
  const g = drift(38), wet = gain(filt(torn(sec, 40), 'bp', (t) => 900 + 500 * g(t), 2.5), env);
  return drive(unit(mix([low, 0, 1], [under, 0.004, 0.9], [wet, 0, 0.8])), 2);
};
const squelch = (sec, n = 12) => scatter(sec, n / sec, () => {
  const f = R(260, 900), up = R(1.2, 2.4);
  return gain(filt(white(0.05), 'bp', (t) => f * (1 + (up - 1) * Math.min(1, t / 0.04)), 5), (t) => R(0.8, 1) * Math.sin(Math.min(1, t / 0.05) * Math.PI));
});

/** Uneven electric discharges, about `rate` a second, dying away. */
const arcs = (sec, rate) => {
  const out = new Float64Array(Math.round(sec * 44100));
  for (let t = 0; t < sec; t += R(0.75, 1.3) / rate) add(out, gain(filt(white(0.012), 'bp', R(900, 4200), 0.6), ad(0.0002, R(0.004, 0.012))), t, R(0.35, 1) * Math.exp(-t / (sec * 0.35)));
  return out;
};
/** A long steel wire struck at one end: high notes travel along it faster, so each pass arrives as a falling chirp. */
const wire = (sec, v) => {
  const out = new Float64Array(Math.round(sec * 44100));
  for (let k = 0; k < 3; k++) {
    const s = 0.016 * (1 + k * 2), long = Math.min(sec, s * 14), j = drift(300), f = (t) => 140 * v + (9000 * v) / (1 + (t / s) * 3) ** 2;
    add(out, gain(mix([osc(long, f)], [filt(white(long), 'bp', f, 7), 0, 1.3]), (t) => Math.min(1, t / 0.0006) * Math.exp(-t / (s * 3.2)) * (1 + 0.35 * j(t))), k * 0.05, 0.55 ** k);
  }
  return out;
};
/** A mouthful leaving the throat. */
const gob = () => mix([thump(0.07, 190, 85, 0.012, 0.06), 0, 0.8], [gain(filt(torn(0.12, 300), 'bp', fall(2400, 800, 0.03), 0.6), ad(0.0015, 0.08)), 0, 2.2]);
/** Something wet bursting on a wall, droplets after it. */
const splat = (sec) => mix(
  [gain(filt(torn(sec, 220), 'bp', fall(2600, 700, 0.04), 0.6), ad(0.001, sec * 0.7)), 0, 2], [squelch(sec, 16), 0.005, 1.1],
  [scatter(sec * 1.4, (t) => 160 * Math.exp(-t / 0.08), () => gain(filt(white(0.006), 'bp', R(1500, 6000), 1.5), ad(0.0004, R(0.002, 0.006)))), 0.01, 0.9],
);

// ---- cues ----
/** A clean glassy note for the interface: a struck tine with a soft body. */
const tine = (n, dec = 0.5, level = 1) => {
  const f = midi(n);
  return gain(mix([gain(fm(dec * 1.3, f, 3.01, (t) => 1.1 * Math.exp(-t / 0.03)), ad(0.002, dec)), 0, 1], [gain(osc(dec, f * 2.004), ad(0.002, dec * 0.4)), 0, 0.25], [gain(osc(dec * 1.3, f / 2), ad(0.006, dec)), 0, 0.3]), level);
};
/** Synth brass that opens as it is blown. */
export const horn = (n, sec, bright = 1) => {
  const f = midi(n), vib = (t) => 1 + 0.004 * Math.sin(t * 32) * Math.min(1, t / 0.5);
  const x = mix(...[-7, -2, 3, 8].map((c) => [osc(sec, (t) => f * 2 ** (c / 1200) * vib(t) * (1 - 0.02 * Math.exp(-t / 0.03)), 'saw', rnd()), 0, 0.3]));
  const env = line([0, 0], [0.04, 1], [0.16, 0.75], [sec * 0.7, 0.7], [sec, 0]);
  return gain(filt(filt(x, 'lp', (t) => f * (1.5 + 5 * bright * env(t))), 'lp', 5000), env);
};
export const bigDrum = (f = 62, sec = 1.2) => drive(unit(mix(
  [thump(sec, f * 2.3, f, 0.025, sec * 0.8), 0, 1.2],
  [modes(sec, [[f * 1.59, 0.35, 0.4], [f * 2.14, 0.28, 0.3], [f * 2.9, 0.18, 0.2]]), 0, 1],
  [gain(filt(pink(0.2), 'lp', 1800), ad(0.001, 0.07)), 0, 1.6],
  [gain(filt(white(0.02), 'bp', 2600, 0.7), ad(0.0003, 0.01)), 0, 0.6],
)), 1.5);

const cueSeq = (notes, wet = 0.35) => place(mix(...notes.map(([n, at, dec, g = 1]) => [tine(n, dec, g), at])), 'cue', wet);

// ---- the list ----
const S = (takes, level, build) => ({ takes, level, build });
export const SFX = {
  pistol: S(3, -11, () => gun({ sec: 0.35, body: 620, bodyDec: 0.07, low: [210, 70, 0.014, 0.11], k: 2.2, bolt: 0.12, boltAt: 0.045, wet: 0.45, far: 0.22, shell: 0.05 })),
  rifle: S(3, -9.5, () => gun({ sec: 0.55, crack: 1.3, body: 430, bodyDec: 0.12, low: [190, 50, 0.02, 0.2], k: 3, bolt: 0.13, boltAt: 0.06, wet: 0.5, far: 0.4, shell: 0.05 })),
  smg: S(3, -11, () => {
    const out = [0, 1].map(() => new Float64Array(44100 * 1.6));
    for (let i = 0; i < 3; i++) gun({ sec: 0.25, crack: 0.9, body: 740, bodyDec: 0.05, low: [230, 82, 0.01, 0.07], lowG: 0.8, k: 2.4, bolt: 0.14, boltAt: 0.03, wet: 0.4, far: i === 2 ? 0.25 : 0.1, shell: i === 2 ? 0.05 : 0 }).forEach((x, c) => add(out[c], x, i * 0.07 + (i ? R(-0.005, 0.005) : 0), R(0.8, 1)));
    return out;
  }),
  shotgun: S(3, -8.5, () => {
    const out = gun({ sec: 0.7, crack: 0.9, crackDec: 0.02, body: 300, bodyDec: 0.18, low: [160, 40, 0.03, 0.32], lowG: 1.3, k: 3.4, air: 0.45, wet: 0.55, far: 0.45 });
    const pump = mix([cloth(0.12, (t) => Math.sin(Math.min(1, t / 0.12) * Math.PI), 2300), 0, 0.5], [unit(clack(1150, 0.07, 1)), 0.04, 0.9], [unit(clack(1450, 0.08, 1)), 0.17, 1]);
    place(pump, 'close', 0.4, 0.15).forEach((x, c) => add(out[c], x, 0.42, 0.24));
    return out;
  }),
  sniper: S(3, -8, () => {
    const out = gun({ sec: 0.9, crack: 2, crackDec: 0.016, body: 360, bodyDec: 0.16, low: [200, 42, 0.025, 0.34], lowG: 1.2, k: 3.6, air: 0.35, wet: 0.5, far: 0.75, tone: 1.5 });
    const slap = filt(unit(out[0].slice(0, 44100 * 0.35)), 'lp', 1100); // the shot coming back off the far wall
    add(out[0], slap, 0.21, 0.12); add(out[1], slap, 0.27, 0.16);
    return out;
  }),
  // the riftstalker's lance: a rush of air, the discharge tearing it open, sparks and a struck-wire ring behind it
  lance: S(2, -9.5, () => {
    const v = vary(0.6), at = 0.13;
    const rush = gain(filt(torn(0.14, 60), 'bp', (t) => 500 + 5200 * (t / 0.14) ** 2, 5), (t) => (t / 0.14) ** 2);
    const tear = gain(filt(torn(0.5, 500), 'bp', fall(5200, 700, 0.07), 0.8), (t) => Math.exp(-t / 0.118));
    const tail = gain(filt(torn(1.2, 40), 'lp', fall(1400, 160, 0.12), 0.6), (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.264));
    const crack = mix([make(0.004, (t) => (t < 0.0012 ? 1 - t / 0.0006 : 0)), 0, 1], [gain(filt(white(0.03), 'hp', 1200), ad(0.0002, 0.014)), 0, 1.2]);
    return place(drive(unit(mix([unit(rush), 0, 0.3], [crack, at, 1.1], [unit(tear), at, 1], [unit(arcs(0.5, 118 * v)), at, 0.75], [unit(wire(0.6, v)), at, 0.5], [thump(0.5, 190, 40, 0.03, 0.38), at, 1], [unit(tail), at, 0.7])), 2.4), 'open', 0.6);
  }),
  // the broodwarden's spitter: a short snarl, then three gobs that burst wet where they land
  spitter: S(2, -10.5, () => {
    const snarl = beast({ sec: 0.34, f0: line([0, 95], [0.12, 130], [0.34, 60]), env: (t) => Math.sin(Math.sqrt(Math.min(1, t / 0.34)) * Math.PI) });
    return place(drive(unit(mix([unit(snarl), 0, 0.8], ...[0.1, 0.22, 0.34].flatMap((t) => [[unit(gob()), t, 0.7], [unit(splat(0.22)), t + 0.02, 0.85]]), [unit(squelch(0.45, 20)), 0.4, 0.5])), 1.7), 'hall', 0.35);
  }),

  hit: S(4, -13, () => place(drive(unit(mix( // plate and cloth taking the round, the body behind it
    [thump(0.16, R(210, 260), R(70, 88), 0.014, 0.14), 0, 1], [gain(filt(torn(0.12, 400), 'bp', R(500, 800), 0.5), ad(0.0008, 0.07)), 0, 2.4], [gain(filt(white(0.04), 'hp', 1800), ad(0.0003, 0.014)), 0, 1],
    [gain(cloth(0.14, ad(0.003, 0.12), 2600), 1), 0.004, 0.8], [squelch(0.16, 8), 0.012, 1.1], [metal(0.12, R(900, 1300), 0.06), 0, 0.05],
  )), 1.9), 'close', 0.28)),
  ricochet: S(4, -16, () => { // sparks off the wall, then the bent round tumbling away
    const f = R(1900, 3100), end = R(0.3, 0.5), spin = R(22, 48), w = drift(60), len = R(0.35, 0.55);
    const path = (t) => f * (end + (1 - end) * Math.exp(-t / 0.2)) * (1 + 0.03 * Math.sin(t * spin * 6.283) + 0.02 * w(t));
    const env = (t) => Math.min(1, t / 0.02) * Math.exp(-t / (len * 0.35)) * (0.7 + 0.3 * Math.sin(t * spin * 6.283));
    const buzz = gain(mix([filt(white(len), 'bp', path, 22), 0, 3.5], [osc(len, path, 'saw'), 0, 0.12], [filt(torn(len, 200), 'bp', (t) => path(t) * 1.9, 9), 0, 1.2]), env);
    const slap = mix([gain(filt(white(0.05), 'hp', 1500), ad(0.0002, 0.018)), 0, 1.4], [gain(filt(torn(0.1, 400), 'bp', 700, 0.6), ad(0.0006, 0.05)), 0, 1.8], [thump(0.08, 240, 90, 0.01, 0.06), 0, 0.5], [metal(0.2, R(700, 1100), 0.12), 0, 0.1]);
    return place(mix([slap], [buzz, 0.006, 0.5], [unit(debris(0.45, (t) => 90 * Math.exp(-t / 0.12), 900, 6000)), 0.02, 0.22]), 'hall', 0.45, R(-0.3, 0.3));
  }),
  crit: S(2, -11, () => place(mix( // a bone-deep crunch with a bright edge
    [drive(unit(mix([thud(58, 0.25), 0, 1.2], [scatter(0.09, 130, () => gain(filt(white(0.02), 'bp', R(700, 3200), 2), ad(0.0003, 0.012))), 0, 1.6])), 2.4), 0, 1],
    [metal(0.7, 1480, 0.5, 9), 0.004, 0.06], [tine(88, 0.5), 0.01, 0.12],
  ), 'hall', 0.4)),
  stab: S(3, -13, () => {
    const w = R(0.07, 0.09);
    const swish = gain(filt(white(0.16), 'bp', (t) => 900 + 5200 * Math.sin(Math.min(1, t / 0.16) * Math.PI), 1.6), (t) => Math.sin(Math.min(1, t / 0.16) * Math.PI) ** 2);
    const blade = modes(0.4, [[3150, 0.3, 0.2], [4720, 0.24, 0.16], [6980, 0.16, 0.1]]);
    return place(mix([swish, 0, 0.9], [blade, w, 0.16], [thud(105, 0.09), w, 0.7], [squelch(0.14, 6), w + 0.005, 1]), 'close', 0.35);
  }),

  explosion: S(3, -7.5, () => blast({ sec: 2.4 })),
  smokepop: S(2, -13, () => {
    const h = drift(18);
    const hiss = gain(filt(filt(white(2.2), 'bp', (t) => 2600 + 1700 * Math.exp(-t / 0.4), 0.6), 'hp', 700), (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.75) * (1 + 0.3 * h(t)));
    const x = mix([unit(clack(900, 0.06, 1)), 0, 0.5], [thump(0.25, 230, 62, 0.02, 0.2), 0.01, 1.2], [gain(filt(torn(0.3, 200), 'lp', 1400), ad(0.002, 0.16)), 0.01, 1.4], [hiss, 0.04, 1], [gain(filt(brown(2), 'lp', 240), (t) => Math.exp(-t / 0.6)), 0.03, 0.8]);
    return place(x, 'hall', 0.4);
  }),
  flashbang: S(2, -8, () => {
    const out = blast({ sec: 1.2, sub: 0.7, bright: 11000, dec: 0.22, bits: 14, wet: 0.45 });
    const ring = mix([osc(2.4, 3730), 0, 0.5], [osc(2.4, 3741), 0, 0.4], [osc(2.4, 5210), 0, 0.15]); // the ears after it
    [0, 1].forEach((c) => { out[c] = mix([out[c]], [gain(ring, (t) => 0.1 * Math.min(1, t / 0.12) * Math.exp(-t / 0.7)), 0.02, 1]); });
    return out;
  }),
  incendiary: S(2, -9, () => {
    const whoosh = gain(filt(torn(1, 70), 'bp', (t) => 260 + 1500 * Math.exp(-(((t - 0.16) / 0.16) ** 2)), 0.6), (t) => Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.12) / 0.28));
    const fire = gain(mix([unit(flames(2.4)), 0, 0.6], [crackle(2.4, 45), 0, 0.25]), (t) => Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.5) / 0.7));
    const glass = scatter(0.18, 90, () => metal(0.14, R(2200, 5200), R(0.05, 0.13), 6));
    return place(mix([unit(glass), 0, 0.3], [thump(0.6, 120, 36, 0.05, 0.5), 0.05, 1.1], [drive(unit(whoosh), 2), 0.03, 1], [fire, 0.1, 1]), 'hall', 0.4);
  }),
  burn: S(3, -14, () => place(mix(
    [gain(filt(white(0.7), 'bp', (t) => 5200 - 3200 * Math.min(1, t / 0.6), 0.7), (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.16)), 0, 1],
    [gain(unit(flames(0.8, 16)), (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.25)), 0, 0.8], [crackle(0.6, 60), 0.02, 0.7],
  ), 'close', 0.3)),
  fire: S(3, -17, () => {
    const env = (t) => Math.min(1, t / 0.35) * Math.min(1, (2.6 - t) / 0.9);
    return place(gain(mix([unit(flames(2.6)), 0, 0.5], [crackle(2.6, 26), 0, 0.6]), env), 'close', 0.35);
  }),
  // blades beating the air, the tail rotor's buzz and the engine's hiss, passing over the squad and away
  helicopter: S(1, -13, () => {
    const sec = 5, rate = 13, near = line([0, 0.05], [1.2, 0.55], [2.3, 1], [3.4, 0.55], [sec, 0.03]), pitch = line([0, 1.045], [1.7, 1.03], [2.9, 0.97], [sec, 0.955]);
    const x = new Float64Array(44100 * sec), wob = drift(4), am = drift(9);
    for (let i = 0, t = 0.02; t < sec - 0.15; i++, t += (1 / (rate * pitch(t))) * R(0.985, 1.015)) {
      const g = (i % 2 ? 0.86 : 1) * R(0.85, 1.12), w = R(0.0045, 0.006);
      add(x, make(w * 8, (u) => { const a = (u - w * 4) / w; return (a * a - 1) * Math.exp((-a * a) / 2); }), t, 0.68 * g); // the blade's pressure pulse
      add(x, gain(filt(torn(0.1, 400), 'bp', fall(900, 260, 0.02), 0.6), ad(0.008, 0.075)), t, 3.5 * g);
    }
    add(x, gain(filt(osc(sec, (t) => rate * 4.6 * pitch(t) * (1 + 0.004 * wob(t)), 'saw'), 'bp', 340, 0.6), (t) => 0.32 * (0.8 + 0.4 * am(t))));
    add(x, gain(filt(torn(sec, 300), 'bp', 1500, 0.35), (t) => 0.55 * (0.75 + 0.25 * am(t + 5))));
    add(x, filt(white(sec), 'bp', (t) => 3900 * pitch(t), 30), 0, 0.35);
    add(x, filt(brown(sec), 'lp', 160), 0, 0.8);
    const st = [0, 1].map((c) => {
      // the ground sends back a second copy, its delay changing as the machine passes
      const y = x.map((v, i) => { const p = i - (0.0012 + 0.0065 * near(i / 44100) + c * 0.0004) * 44100, k = Math.floor(p); return k > 0 ? v + 0.6 * (x[k] * (1 - p + k) + x[k + 1] * (p - k)) : v; });
      return gain(filt(y, 'lp', (t) => 500 + 9000 * near(t) ** 1.6, 0.6), (t) => near(t) ** 1.1 * (1 + (c ? 1 : -1) * 0.22 * Math.sin((t - 2.3) * 0.9)));
    });
    const top = Math.max(...st.map(peak));
    return place(both(st, (y) => drive(gain(y, 1 / top), 1.6)), 'open', 0.35);
  }),

  deathSoldier: S(4, -12, () => {
    const p = R(150, 185), n = R(0.34, 0.5), top = R(1.15, 1.45);
    const voice = cry({ sec: n, f0: line([0, p], [0.06, p * top], [n, p * 0.62]), env: line([0, 0], [0.018, 1], [n * 0.45, 0.8], [n, 0]), rough: line([0, 0.35], [n, 0.8]), breath: 0.3, open: 0.4, size: R(0.98, 1.06), to: rnd() < 0.5 ? 'u' : 'o' });
    const breath = gain(filt(torn(0.3, 50), 'bp', 1300, 1), (t) => Math.sin(Math.min(1, t / 0.3) * Math.PI) ** 2);
    const land = mix([thud(68, 0.2), 0, 1], [cloth(0.22, ad(0.01, 0.2)), 0, 0.5], [unit(clack(780, 0.1, 0.6)), 0.05, 0.22], [unit(clack(1300, 0.07, 0.4)), 0.13, 0.1]);
    return place(mix([voice, 0, 1], [breath, n * 0.75, 0.2], [land, 0.5, 0.6]), 'hall', 0.24);
  }),
  deathEnemy: S(4, -12, () => { // the same end behind a sealed helmet: a radio throat, a click, the armour falling
    const p = R(108, 135), n = R(0.32, 0.45);
    const raw = cry({ sec: n, f0: line([0, p * 1.25], [0.05, p * 1.4], [n, p * 0.6]), env: line([0, 0], [0.015, 1], [n * 0.5, 0.8], [n, 0]), rough: 0.7, breath: 0.4, open: 0.3, size: 0.9, to: 'o' });
    const helmet = drive(filt(filt(raw, 'hp', 330), 'lp', 2900, 1.4), 3);
    const cut = gain(filt(white(0.09), 'bp', 2400, 0.8), (t) => (t < 0.075 ? 1 : 0));
    const land = mix([thud(60, 0.24), 0, 1.1], [unit(clack(520, 0.16, 0.8)), 0.01, 0.4], [unit(clack(940, 0.12, 0.5)), 0.1, 0.22]);
    return place(mix([helmet, 0, 0.8], [cut, n, 0.12], [land, 0.46, 0.8]), 'hall', 0.35);
  }),
  // the hybrids' arrival: the ground heaves, then five falling laughs from something large
  arrival: S(1, -8, () => {
    const out = blast({ sec: 3.4, sub: 1.5, bright: 2600, dec: 0.7, bits: 45, wet: 0.7 });
    const all = out.map((x) => mix([x, 0, 0.85], [new Float64Array(44100 * 4.6)]));
    let at = 0.75;
    [[128, 0.17], [121, 0.17], [113, 0.18], [104, 0.2], [92, 0.5]].forEach(([p, n]) => {
      const ha = beast({ sec: n + 0.05, f0: line([0, p * 1.15], [n, p * 0.78]), env: line([0, 0], [0.03, 1], [n * 0.6, 0.75], [n + 0.05, 0]), size: 0.72, rough: 0.55 });
      const h = gain(filt(torn(0.08, 90), 'bp', 1100, 0.9), (t) => Math.sin(Math.min(1, t / 0.08) * Math.PI));
      place(mix([h, 0, 0.35], [ha, 0.045, 1]), 'open', 0.6).forEach((x, c) => add(all[c], x, at, 0.62));
      at += n + 0.085;
    });
    return all;
  }),

  reload: S(3, -16, () => place(mix( // magazine out, a new one home, the bolt let go
    [unit(clack(R(1250, 1450), 0.05, 0.8)), 0, 0.6], [cloth(0.16, (t) => Math.sin(Math.min(1, t / 0.16) * Math.PI)), 0.05, 0.5],
    [unit(clack(R(820, 960), 0.07, 1.2)), 0.25, 1], [cloth(0.05, (t) => Math.sin(Math.min(1, t / 0.05) * Math.PI), 3200), 0.4, 0.5], [unit(clack(R(1600, 1850), 0.08, 0.9)), 0.46, 0.95],
  ), 'close', 0.4)),
  empty: S(2, -19, () => place(mix([unit(clack(2100, 0.03, 0.5)), 0, 1], [unit(clack(2900, 0.02, 0.2)), 0.035, 0.3]), 'close', 0.35)),
  door: S(3, -15, () => { // the bolt drawn, a steel leaf dragged on its track, the frame ringing as it stops
    const v = vary(1), rub = drift(45), len = 0.42;
    const drag = gain(mix([filt(torn(len, 160), 'bp', (t) => 700 + 500 * rub(t), 0.7), 0, 1.6], [filt(brown(len), 'lp', 220), 0, 1.5], [throat(gain(white(len), (t) => 0.6 + 0.6 * rub(t * 2)), [[410 * v, 25, 1], [987 * v, 30, 0.6], [1730 * v, 30, 0.4], [2890 * v, 30, 0.25]]), 0, 2.2]), (t) => Math.min(1, t / 0.06) * Math.min(1, (len - t) / 0.03));
    const slam = drive(unit(mix([thump(0.5, 150, 52, 0.02, 0.35), 0, 1.1], [gain(filt(torn(0.3, 300), 'lp', 2600), ad(0.0008, 0.13)), 0, 2], [metal(1.1, 118 * v, 0.9, 60), 0, 0.32], [gain(filt(white(0.03), 'hp', 1500), ad(0.0003, 0.012)), 0, 0.8])), 1.8);
    return place(mix([unit(clack(1300 * v, 0.05, 0.8)), 0, 0.35], [unit(drag), 0.05, 0.4], [slam, 0.05 + len, 1], [unit(clack(900 * v, 0.07, 0.4)), 0.13 + len, 0.22]), 'hall', 0.4);
  }),
  step: S(6, -17, () => { // a boot on concrete: heel, grit under the sole, toe
    const tap = (f, d, a, q = 0.7) => gain(filt(torn(d * 1.5, 250), 'bp', f, q), ad(a, d));
    const grit = scatter(0.2, (t) => 500 * Math.sin(Math.min(1, t / 0.2) * Math.PI), () => gain(filt(white(0.01), 'bp', R(1200, 5000), 1), ad(0.001, R(0.003, 0.008))));
    return place(mix([tap(R(850, 1200), 0.04, 0.002), 0, 1.4], [tap(R(200, 280), 0.1, 0.008, 0.5), 0, 1.8], [unit(grit), 0.02, 0.22], [tap(R(1000, 1400), 0.04, 0.003), R(0.085, 0.105), 0.8]), 'hall', 0.35);
  }),
  throw: S(3, -16, () => { // the pin pulled, the arm, the thing leaving the hand
    const arc = (len) => (t) => Math.sin(Math.min(1, t / len) ** 0.8 * Math.PI) ** 2.2;
    const whoosh = gain(mix([filt(torn(0.34, 60), 'bp', (t) => 300 + 1500 * arc(0.32)(t), 0.8), 0, 1.6], [filt(torn(0.34, 140), 'bp', (t) => 900 + 3800 * arc(0.32)(t), 0.9), 0, 0.8]), arc(0.32));
    return place(mix([unit(clack(3400, 0.02, 0.1)), 0, 0.16], [metal(0.1, 5200, 0.06, 12), 0.03, 0.03], [unit(whoosh), 0.06, 1], [cloth(0.3, arc(0.3), 2200), 0.05, 0.7]), 'close', 0.22);
  }),

  click: S(3, -21, () => place(mix([unit(clack(2300, 0.02, 0.6)), 0, 0.5], [gain(osc(0.05, 1180), ad(0.001, 0.03)), 0, 0.4], [thump(0.04, 260, 140, 0.01, 0.03), 0, 0.7]), 'close', 0.2)),
  error: S(1, -18, () => place(filt(drive(mix(...[0, 0.11].map((at) => [gain(mix([osc(0.1, 147, 'square'), 0, 0.5], [osc(0.1, 155.6, 'square'), 0, 0.5]), line([0, 0], [0.004, 1], [0.07, 0.9], [0.1, 0])), at])), 1.4), 'lp', 1500), 'close', 0.35)),
  alert: S(1, -16, () => place(mix([horn(62, 0.5, 1.4), 0, 0.5], [horn(68, 0.5, 1.4), 0, 0.5], [bigDrum(70, 0.7), 0, 0.7], [tine(86, 0.4), 0, 0.2]), 'cue', 0.45)),
  pickup: S(2, -18, () => {
    const out = cueSeq([[74, 0.05, 0.35], [81, 0.12, 0.55]], 0.35);
    place(mix([unit(clack(1700, 0.04, 0.8)), 0, 0.5], [cloth(0.12, ad(0.01, 0.1)), 0, 0.5]), 'close', 0.3).forEach((x, c) => add(out[c], x, 0, 0.7));
    return out;
  }),
  heal: S(2, -17, () => { // the tape tearing, then relief
    const out = cueSeq([[69, 0.14, 0.7, 0.8], [74, 0.24, 0.8, 0.8], [78, 0.34, 1.1, 0.9]], 0.5);
    const tear = mix([gain(filt(torn(0.18, 700), 'bp', (t) => 2200 + 7000 * t, 1), (t) => Math.min(1, t / 0.02) * (t < 0.15 ? 1 : 0.2)), 0, 1.4], [cloth(0.3, (t) => Math.sin(Math.min(1, t / 0.3) * Math.PI)), 0.1, 0.7]);
    place(tear, 'close', 0.25).forEach((x, c) => add(out[c], x, 0, 0.6));
    return out;
  }),
  scan: S(1, -18, () => {
    const ping = mix(...[0, 0.24, 0.48].map((at, i) => [gain(mix([osc(0.7, (t) => 1480 * (1 - 0.03 * t)), 0, 1], [osc(0.7, 2223), 0, 0.2]), ad(0.003, 0.5)), at, 0.8 * 0.45 ** i]));
    const sweep = gain(filt(torn(0.6, 40), 'bp', (t) => 500 + 5200 * (t / 0.6) ** 2, 4), (t) => Math.sin((t / 0.6) * Math.PI));
    return place(mix([ping, 0.02, 0.8], [sweep, 0, 0.7], [gain(osc(0.5, 92), ad(0.02, 0.45)), 0, 0.35]), 'cue', 0.6);
  }),
  // a radio finding Krail's station: hiss that opens and closes, heterodyne whistles, half a voice
  static: S(2, -17, () => {
    const sec = 1.7, a = drift(11), b = drift(34), gate = drift(16);
    const hiss = gain(filt(filt(white(sec), 'hp', 500), 'lp', (t) => 4200 + 1800 * a(t)), (t) => 0.55 + 0.35 * b(t));
    const pops = scatter(sec, 22, () => gain(white(0.004), R(0.4, 1.6)));
    const whistle = gain(osc(sec, (t) => 900 + 700 * a(t * 0.35) + 60 * b(t)), (t) => Math.max(0, a(t * 0.5 + 3)) * 0.22);
    const voice = gain(cry({ sec, f0: (t) => 105 + 22 * a(t * 0.6), env: (t) => Math.max(0, gate(t * 0.45)), rough: 0.4, breath: 0.3, from: 'a', to: 'o', open: 0 }), (t) => (gate(t) > -0.2 ? 1 : 0));
    const radio = drive(eq(filt(filt(mix([hiss, 0, 0.6], [pops, 0, 0.8], [whistle], [voice, 0, 0.9]), 'hp', 380), 'lp', 3400), 1700, 5, 1), 2);
    return place(gain(radio, line([0, 0], [0.01, 1], [sec - 0.12, 0.9], [sec, 0])), 'close', 0.15);
  }),
};

/** One finished take: cleaned of rumble and offset, brought to its level, limited and trimmed. */
export const render = (name, take) => {
  const { level, build } = SFX[name];
  seed([...name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 99991 + take * 101);
  space('close');
  seed([...name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 99991 + take * 101);
  let st = both(build(take), (x) => filt(x, 'hp', 32));
  st = both(st, (x) => gain(x, db(level - punch(st))));
  st = limit(st);
  const quiet = db(-62);
  let n = st[0].length;
  while (n > 2000 && Math.abs(st[0][n - 1]) < quiet && Math.abs(st[1][n - 1]) < quiet) n--;
  return both(st, (x) => fadeOut(x.slice(0, n), 0.06));
};
export { peak };
