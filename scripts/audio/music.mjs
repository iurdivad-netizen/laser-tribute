// The soundtrack: four looping tracks and the story's two endings, all built on one five-note motif (D F E-flat A D).
import {
  R, SR, ad, add, both, brown, db, drift, drive, eq, fall, filt, fm, gain, glue, inRoom, limit, line, make, metal, midi, mix, modes, osc,
  pink, rnd, room, seed, throat, unit, white, fadeOut,
} from './dsp.mjs';
import { bigDrum } from './sfx.mjs';
import { LOOPS } from '../../src/audio/loops.ts';

/** A stereo song buffer; in a loop, whatever rings past the end comes back at the start. */
class Song {
  constructor(sec, loop) { this.n = Math.round(sec * SR); this.loop = loop; this.sec = sec; this.buses = {}; }
  bus(name) { return (this.buses[name] ??= [new Float64Array(this.n), new Float64Array(this.n)]); }
  /** Places a mono or stereo sound at `at` seconds; pan runs from -1 to 1. */
  put(name, x, at, g = 1, pan = 0) {
    const st = Array.isArray(x) ? x : [x, x], b = this.bus(name), o = Math.round(at * SR);
    const l = g * Math.cos(((pan + 1) * Math.PI) / 4) * 1.414, r = g * Math.sin(((pan + 1) * Math.PI) / 4) * 1.414;
    for (let i = 0; i < Math.min(st[0].length, st[1].length); i++) {
      let j = i + o;
      if (j >= this.n) { if (!this.loop) break; j %= this.n; }
      b[0][j] += st[0][i] * l; b[1][j] += st[1][i] * r;
    }
  }
  /** Sends a bus through a room; in a loop the tail wraps round. */
  wet(name, ir, amount) {
    const b = this.bus(name), w = inRoom(b, ir, 1).map((x, c) => { const y = x.slice(); add(y, b[c], 0, -1); return y; });
    for (let c = 0; c < 2; c++) for (let i = 0; i < w[c].length; i++) {
      if (i < this.n) b[c][i] += w[c][i] * amount; else if (this.loop) b[c][i % this.n] += w[c][i] * amount;
    }
  }
  each(name, f) { this.buses[name] = both(this.bus(name), f); }
  /** Filters and gains run once round first in a loop, so the end meets the start. */
  shape(name, f) { this.each(name, (x) => { if (!this.loop) return f(x); const y = new Float64Array(x.length * 2); y.set(x); y.set(x, x.length); return f(y).slice(x.length); }); }
  /** Each bus brought to its own loudness in LUFS, then summed. */
  mix(levels) {
    const out = [new Float64Array(this.n), new Float64Array(this.n)];
    for (const [name, lufs] of Object.entries(levels)) { const g = db(lufs - loudness(this.bus(name))); this.bus(name).forEach((x, c) => add(out[c], x, 0, g)); }
    return out;
  }
}

// ---- instruments ----
/** The wooden box of a string instrument, or the bell of a horn: fixed resonances that stay put while the notes move. */
const WOOD = [[285, 4, 3], [460, 4.5, 3.5], [720, 2.5, 3], [1150, -3, 2], [2700, 4.5, 1.2]];
const BELL = [[320, 2, 1.5], [620, 3.5, 1.5], [1250, 3, 1.4], [2300, 2, 1.4]];
const body = (x, list) => list.reduce((y, [f, d, q]) => eq(y, f, d, q), x);
const cache = new Map();
/** Notes repeat a lot: each is made a few times and reused. */
const kept = (key, takes, build) => { const k = `${key}#${Math.floor(rnd() * takes)}`; if (!cache.has(k)) cache.set(k, build()); return cache.get(k); };

/** A string section: many players, each a little late, off pitch and with a vibrato of their own. */
export const strings = (n, sec, { bright = 1, attack = 0.5, players = 7, release = 0.8 } = {}) => kept(`st${[n, sec, bright, attack, players, release].map((v) => v.toFixed(2))}`, 1, () => {
  const f = midi(n), out = [0, 1].map(() => new Float64Array(Math.round((sec + release) * SR)));
  for (let i = 0; i < players; i++) {
    const c = R(-9, 9), rate = R(4.6, 6), ph = R(0, 6), depth = R(0.002, 0.005), late = R(0, 0.05), w = drift(R(1, 2)), pan = i / (players - 1);
    const x = osc(sec + release - late, (t) => f * 2 ** ((c + 4 * w(t)) / 1200) * (1 + depth * Math.min(1, t / 0.6) * Math.sin(6.283 * rate * t + ph)), 'saw', rnd());
    add(out[0], x, late, 0.35 * Math.sqrt(1 - pan * 0.85)); add(out[1], x, late, 0.35 * Math.sqrt(0.15 + pan * 0.85));
  }
  const env = line([0, 0], [attack, 1], [Math.max(attack, sec), 0.9], [sec + release, 0]);
  const bow = drift(7);
  return both(out, (x) => gain(mix([body(filt(filt(x, 'lp', (t) => 750 + Math.min(7500, f * 4 * bright) * env(t) ** 1.3, 0.6), 'hp', f * 0.7), WOOD)], [filt(filt(pink(x.length / SR), 'bp', 2100, 0.5), 'hp', 900), 0, 0.055 * bright]), (t) => env(t) ** 1.6 * (1 + 0.12 * bow(t))));
});
/** Short bowed notes: the engine of the action track. */
export const spicc = (n, accent = 1) => kept(`sp${n}${accent > 0.8}`, 3, () => {
  const f = midi(n), out = [0, 1].map(() => new Float64Array(SR * 0.34));
  for (let i = 0; i < 5; i++) {
    const c = R(-8, 8), x = osc(0.32, (t) => f * 2 ** (c / 1200) * (1 + 0.012 * Math.exp(-t / 0.012)), 'saw', rnd()), l = R(0, 0.009);
    add(out[0], x, l, i / 5 + 0.15); add(out[1], x, l, 1 - i / 5);
  }
  const bite = gain(filt(white(0.07), 'bp', 2900, 0.6), ad(0.002, 0.05));
  return both(out, (x) => { add(x, bite, 0, 0.7); return gain(body(filt(x, 'lp', fall(1500 + f * 10 * accent, 700 + f * 2, 0.06), 0.6), WOOD), (t) => ad(0.006, 0.26)(t) * 0.4); });
});
/** Low brass, blown hard: opens fast, growls, and spreads wide. */
export const brass = (n, sec, { bright = 1, attack = 0.05, grit = 1.6 } = {}) => {
  const f = midi(n), env = line([0, 0], [attack, 1], [attack + 0.18, 0.78], [sec * 0.8, 0.72], [sec, 0]);
  return [0, 1].map(() => {
    const x = mix(...[R(-9, -5), R(-3, 3), R(5, 9)].map((c) => { const w = drift(5); return [osc(sec, (t) => f * 2 ** ((c + 3 * w(t)) / 1200) * (1 - 0.025 * Math.exp(-t / 0.03)), 'saw', rnd()), R(0, 0.012), 0.4]; }));
    return gain(body(drive(mix([filt(x, 'lp', (t) => f * 1.3 + Math.min(7500, f * 11 * bright) * env(t) ** 2, 0.6)], [filt(pink(sec), 'bp', 1500, 0.6), 0, 0.03]), grit), BELL), (t) => env(Math.min(t, sec)));
  });
};
/** A choir holding a dark "oo-ah". */
export const choir = (n, sec, { open = 0.4, attack = 1.2, release = 1.5 } = {}) => kept(`ch${[n, sec, open, attack, release].map((v) => v.toFixed(2))}`, 1, () => {
  const f = midi(n), env = line([0, 0], [attack, 1], [Math.max(sec, attack), 0.9], [sec + release, 0]);
  return [0, 1].map(() => {
    const x = mix(...Array.from({ length: 4 }, () => { const c = R(-11, 11), r = R(4.4, 5.8), p = R(0, 6), w = drift(1.5); return [osc(sec + release, (t) => f * 2 ** ((c + 6 * w(t)) / 1200) * (1 + 0.005 * Math.sin(6.283 * r * t + p)), 'saw', rnd()), 0, 0.3]; }), [gain(pink(sec + release), 0.05)]);
    const a = 380 + 330 * open, b = 820 + 330 * open;
    return gain(mix([throat(x, [[a, 5, 1], [b, 6, 0.6], [2700, 8, 0.12], [3400, 8, 0.07]])], [filt(x, 'lp', 260), 0, 0.3]), (t) => env(t) ** 1.5);
  });
});
/** A plucked string with a wooden body (Karplus-Strong). */
const pluck = (n, sec = 2.5, soft = 0.5) => kept(`pl${n}${sec}${soft}`, 2, () => {
  const p = SR / midi(n), size = Math.floor(p - 0.5), frac = p - 0.5 - size, line1 = filt(white((size + 1) / SR), 'lp', 1500 + 5000 * (1 - soft));
  const d = Array.from(line1).slice(0, size + 1);
  let i = 0, last = 0;
  const loss = 0.5 ** (1 / (midi(n) * sec * 0.22));
  const x = make(sec, () => { const a = d[i], b = d[(i + 1) % d.length], v = a * (1 - frac) + b * frac, y = loss * 0.5 * (v + last); last = v; d[i] = y; i = (i + 1) % d.length; return v; });
  return unit(fadeOut(eq(filt(x, 'hp', midi(n) * 0.6), 210, 4, 1), 0.3));
});
/** A felt-damped piano, close and quiet: slightly stretched partials, a hammer, two strings beating. */
export const felt = (n, sec = 4) => kept(`fe${n}${sec}`, 2, () => {
  const f = midi(n), list = [];
  for (let k = 1; k <= 12; k++) for (const c of [-0.0004, 0.0005]) list.push([f * k * Math.sqrt(1 + 0.0004 * k * k) * (1 + c), (sec * (220 / f) ** 0.25) / (1 + 0.45 * (k - 1)), 0.5 * Math.exp(-0.42 * (k - 1)) * (k === 7 ? 0.3 : 1)]);
  return unit(mix([gain(modes(sec, list), (t) => Math.min(1, t / 0.006))], [gain(filt(pink(0.08), 'lp', 700), ad(0.001, 0.05)), 0, 0.5]));
});
const glass = (n, sec = 4) => kept(`gl${n}`, 2, () => unit(mix([gain(fm(sec, midi(n), 3.53, (t) => 0.8 * Math.exp(-t / 0.4)), ad(0.004, sec * 0.9)), 0, 1], [gain(osc(sec, midi(n) * 1.0025), ad(0.01, sec)), 0, 0.7])));
const sub = (n, sec) => gain(mix([osc(sec, midi(n))], [osc(sec, midi(n) * 2), 0, 0.12]), line([0, 0], [0.02, 1], [sec * 0.8, 0.8], [sec, 0]));
/** A dirty sequenced synth bass note. */
const growl = (n, sec, open) => kept(`gr${n}${sec}${open.toFixed(1)}`, 2, () => {
  const f = midi(n), x = mix([osc(sec, f, 'saw', rnd()), 0, 0.5], [osc(sec, f * 1.006, 'saw', rnd()), 0, 0.5], [osc(sec, f / 2, 'square'), 0, 0.35]);
  return gain(drive(filt(x, 'lp', (t) => 110 + 2600 * open * Math.exp(-t / 0.07), 1.8), 2), line([0, 0], [0.003, 1], [sec * 0.75, 0.75], [sec, 0]));
});
const taiko = (hard) => kept(`ta${hard}`, 4, () => mix([bigDrum(R(56, 60), 1.3), 0, 1], [gain(filt(white(0.03), 'bp', 1900, 0.8), ad(0.0004, 0.02)), 0, hard ? 0.7 : 0.2]));
const tom = (f) => kept(`to${f}`, 3, () => unit(mix([bigDrum(f * R(0.98, 1.02), 0.6), 0, 1], [gain(filt(pink(0.1), 'bp', 900, 0.8), ad(0.001, 0.05)), 0, 1])));
const kick = () => kept('ki', 2, () => drive(mix([gain(osc(0.32, (t) => 46 + 130 * Math.exp(-t / 0.018)), ad(0.001, 0.3)), 0, 1], [gain(filt(white(0.01), 'lp', 5000), ad(0.0002, 0.006)), 0, 0.5]), 1.8));
const snare = () => kept('sn', 3, () => unit(mix([modes(0.25, [[186, 0.16, 0.7], [331, 0.1, 0.4]]), 0, 1], [gain(filt(white(0.4), 'bp', 3300, 0.5), ad(0.001, 0.2)), 0, 1.6], [gain(filt(white(0.02), 'hp', 3000), ad(0.0003, 0.01)), 0, 0.8])));
const shaker = (g) => kept(`sh${g}`, 5, () => gain(filt(filt(white(0.1), 'hp', 5200), 'lp', 11000), (t) => (t < 0.018 ? (t / 0.018) ** 2 : Math.exp(-(t - 0.018) / (g ? 0.028 : 0.014)))));
const anvil = () => kept('an', 3, () => unit(mix([metal(1.4, 690, 1.1), 0, 1], [gain(white(0.01), ad(0.0002, 0.006)), 0, 0.5])));
const cymbal = (sec = 3.2) => kept('cy', 2, () => unit(mix([gain(filt(white(sec), 'hp', 4200), (t) => Math.exp(-t / 0.7)), 0, 0.7], [modes(sec, Array.from({ length: 60 }, () => [R(900, 11000), R(0.6, sec), R(0.02, 0.07)])), 0, 1])));
/** Noise and pitch climbing into a downbeat. */
const riser = (sec) => { const w = drift(30); return gain(mix([filt(pink(sec), 'bp', (t) => 300 * 18 ** (t / sec), 1.4), 0, 1.4], [osc(sec, (t) => 110 * 4 ** (t / sec), 'saw'), 0, 0.09]), (t) => (t / sec) ** 2.2 * (1 + 0.2 * w(t))); };
const boom = () => kept('bo', 2, () => mix([gain(osc(3, (t) => 32 + 55 * Math.exp(-t / 0.09)), ad(0.004, 2.4)), 0, 1], [gain(filt(brown(2.5), 'lp', 220), (t) => Math.exp(-t / 0.5)), 0, 1.2], [bigDrum(50, 1.6), 0, 0.8]));
/** Wind over rock. */
const wind = (sec, f, q = 2.5) => [0, 1].map(() => { const a = drift(0.23), b = drift(0.9); return gain(filt(pink(sec), 'bp', (t) => f * (1 + 0.45 * a(t) + 0.12 * b(t)), q), (t) => Math.sin(Math.min(1, t / sec) * Math.PI) ** 0.8 * (0.55 + 0.45 * a(t + 7))); });
/** A kettledrum: a pitched head with its uneven partials and a felt stick. */
const timp = (n, sec = 1.8) => { const f = midi(n); return unit(mix([modes(sec, [[f, 1.6, 1], [f * 1.504, 1.2, 0.7], [f * 1.742, 0.6, 0.35], [f * 2, 0.9, 0.45], [f * 2.245, 0.4, 0.22], [f * 2.49, 0.6, 0.25], [f * 0.63, 0.12, 0.5]])], [gain(filt(pink(0.09), 'lp', 900), ad(0.0015, 0.05)), 0, 0.9])); };
/** A marching snare with loose wires. */
const fieldSnare = () => { const d = drift(300); return unit(mix([modes(0.2, [[205, 0.11, 0.7], [342, 0.08, 0.4], [488, 0.05, 0.2]])], [gain(filt(gain(white(0.22), (t) => 0.7 + 0.6 * d(t)), 'bp', 3800, 0.45), ad(0.0015, 0.13)), 0.001, 1.8])); };
/** Two cymbals clashed by hand: the shimmer swells just after the strike. */
const crash = (sec = 3) => unit(mix([gain(filt(white(sec), 'hp', 2500), (t) => (0.35 + 0.65 * Math.min(1, t / 0.03)) * (0.7 * Math.exp(-t / 0.25) + 0.3 * Math.exp(-t / 0.9)))], [metal(sec, 420, 2.2, 110), 0, 0.12]));
/** A drum roll by human hands, swelling from g0 to g1. */
const roll = (song, bus, drum, from, to, g0, g1, rate) => { for (let t = from; t < to; t += R(0.9, 1.1) / rate) song.put(bus, drum(), t, (g0 + (g1 - g0) * ((t - from) / (to - from)) ** 1.5) * R(0.8, 1.1), R(-0.15, 0.15)); };

const hall = () => room({ sec: 2.8, pre: 0.028, size: 0.05, early: 10, bright: 0.35 });
const cave = () => room({ sec: 5.5, pre: 0.05, size: 0.09, early: 8, bright: 0.2, low: 1.1 });
const stage = () => room({ sec: 1.3, pre: 0.012, size: 0.03, early: 12, bright: 0.45 });
const concert = () => room({ sec: 2.1, pre: 0.022, size: 0.045, early: 14, bright: 0.4 });

// ---- the tracks ----
/** Contact: 138 bpm, 32 bars. Verse, brass theme, a held breath, then everything. */
function action() {
  const beat = 60 / 138, s16 = beat / 4, bar = beat * 4, song = new Song(LOOPS.action.sec, true);
  // roots by bar over eight bars, D phrygian, each chosen to carry the theme's notes in that bar
  const ROOT = [38, 39, 41, 36, 34, 38, 34, 36], THIRD = [41, 43, 45, 39, 38, 41, 38, 39], FIFTH = [45, 46, 48, 43, 41, 45, 41, 43];
  const OST = [[0, 1], [0, 0], [12, 0], [0, 1], [0, 0], [7, 0], [0, 1], [12, 0], [0, 0], [0, 1], [7, 0], [0, 0], [12, 1], [0, 0], [8, 1], [7, 0]];
  const THEME = [[0, 62, 3], [3, 65, 1], [4, 63, 3], [7, 62, 1], [8, 69, 5], [14, 67, 2], [16, 65, 3], [19, 63, 1], [20, 62, 6], [28, 60, 2], [30, 58, 2]]; // beats, over eight bars
  for (let b = 0; b < 32; b++) {
    const sec = b >> 3, i = b % 8, t = b * bar, root = ROOT[i], quiet = sec === 2, big = sec === 3, last = i === 7;
    for (let s = 0; s < 16; s++) {
      const at = t + s * s16, acc = OST[s][1], step = OST[s][0] === 8 && root !== 38 ? 7 : OST[s][0]; // the sixth only darkens the home chord
      if (!quiet || i >= 4) {
        const g = (acc ? 1 : 0.55) * (quiet ? (i - 3) / 5 : 1);
        song.put('strings', spicc(root + 12 + step, acc ? 1 : 0.6), at + R(0, 0.004), g, -0.25);
        if (sec > 0) song.put('strings', spicc(root + 24 + step, acc ? 1 : 0.6), at + R(0, 0.005), g * 0.5, 0.35);
      }
      if (quiet ? s % 4 === 0 : s % 2 === 0 || acc) song.put('bass', growl(root, s16 * (quiet ? 2.5 : 1.7), quiet ? 0.25 : acc ? 1 : 0.5), at, acc ? 1 : 0.75);
      if (!quiet) song.put('perc', shaker(s % 4 === 2), at + R(0, 0.004), s % 4 === 2 ? 0.5 : R(0.16, 0.26), 0.4);
    }
    // drums
    if (!quiet) {
      for (const s of sec === 0 ? [0, 6, 10] : [0, 3, 6, 10, 13]) song.put('drums', taiko(s === 0), t + s * s16 + R(0, 0.004), s === 0 ? 1 : 0.62, R(-0.2, 0.2));
      for (const s of [0, 4, 8, 12]) song.put('kick', kick(), t + s * s16, 0.9);
      if (big) song.put('kick', kick(), t + 14 * s16, 0.6);
      if (sec > 0) for (const s of [4, 12]) song.put('perc', snare(), t + s * s16, 0.55, 0.05);
      if (i % 2 === 1) for (const [s, f] of [[14, 120], [15, 96]]) song.put('drums', tom(f), t + s * s16, 0.5, 0.5);
      if (big && i % 2 === 0) song.put('perc', anvil(), t + 8 * s16, 0.17, -0.5);
    } else {
      song.put('drums', taiko(false), t, 0.8); song.put('drums', taiko(false), t + 3 * s16, 0.45, 0.2);
      if (i >= 4) for (let s = 0; s < 16; s += i < 6 ? 4 : 2) song.put('drums', tom(110), t + s * s16, 0.2 + 0.05 * (i - 4) + s * 0.012, -0.4);
    }
    if (last) for (let s = 8; s < 16; s++) song.put('drums', tom([150, 150, 122, 122, 98, 98, 80, 80][s - 8]), t + s * s16, 0.4 + (s - 8) * 0.05, (s - 11.5) / 6);
    // harmony
    song.put('sub', sub(root - 12 < 24 ? root : root - 12, bar * 0.96), t, 0.8);
    if (quiet) for (const n of [root + 12, THIRD[i] + 12, FIFTH[i] + 12]) song.put('pad', strings(n, bar * 0.95, { attack: 0.7, bright: 0.5 + i * 0.08 }), t, 0.55);
    if (sec === 1 || big) for (const n of [root + 12, FIFTH[i] + 12]) song.put('pad', strings(n + 12, bar * 0.95, { attack: 0.25 }), t, 0.4);
    if (big) song.put('choir', choir(FIFTH[i] + 24, bar * 0.95, { attack: 0.3, open: 0.9, release: 0.6 }), t, 0.6);
    if (sec === 0 && (i === 3 || last)) for (const n of [root, FIFTH[i]]) song.put('brass', brass(n, beat * 1.9), t + beat * 2, 0.7);
    if (big) for (const s of [0, 6]) for (const n of [root, FIFTH[i], root + 12]) song.put('brass', brass(n, s16 * 4), t + s * s16, 0.42);
  }
  for (const sec of [1, 3]) for (const [at, n, d] of THEME) {
    const t = sec * 8 * bar + at * beat;
    song.put('lead', brass(n, d * beat * 0.98, { bright: 0.8 }), t, 0.62, 0.15);
    song.put('lead', brass(n - 12, d * beat * 0.98, { bright: 0.8 }), t, 0.6, -0.15);
    if (sec === 3) song.put('pad', strings(n + 12, d * beat * 0.95, { attack: 0.09, release: 0.25, bright: 1.4 }), t, 0.7);
  }
  // the motif, small and high, while everything waits
  [[0, 74], [2, 77], [4, 75], [8, 81], [12, 74]].forEach(([b, n]) => song.put('keys', felt(n, 3), 16 * bar + b * beat, 0.5, 0.2));
  for (const s of [0, 1, 3]) { song.put('hits', boom(), s * 8 * bar, 0.8); song.put('hits', cymbal(), s * 8 * bar, 0.32); }
  song.put('hits', boom(), 16 * bar, 0.6);
  song.put('hits', riser(bar * 2), 22 * bar, 0.55); song.put('hits', riser(bar), 7 * bar, 0.3); song.put('hits', riser(bar), 31 * bar, 0.35);
  const arc = line([0, 0.62], [7.8, 0.72], [8, 0.9], [15.9, 0.92], [16, 0.5], [20, 0.42], [23.9, 0.75], [24, 1], [31.9, 1], [32, 0.62]);
  for (const b of ['strings', 'bass', 'drums', 'perc', 'pad']) song.each(b, (x) => gain(x, (t) => arc(t / bar)));
  const h = hall(), st = stage();
  song.wet('strings', st, 0.55); song.wet('perc', st, 0.35); song.wet('drums', h, 0.5); song.wet('brass', h, 0.55); song.wet('lead', h, 0.65);
  song.wet('pad', h, 0.6); song.wet('choir', h, 0.8); song.wet('keys', h, 1); song.wet('hits', h, 0.4);
  song.shape('drums', (x) => eq(eq(x, 380, -4, 0.8), 2600, 3, 0.7));
  song.shape('strings', (x) => eq(filt(x, 'hp', 130), 2600, 3, 0.7));
  song.shape('bass', (x) => eq(filt(x, 'hp', 55), 350, -3, 0.9));
  return { song, levels: { kick: -21, drums: -18.5, perc: -26, bass: -22, sub: -26, strings: -19, pad: -25, brass: -22, lead: -17.5, choir: -26, keys: -22, hits: -20.5 }, lufs: -16, squeeze: 2 };
}

/** Search: a cold place that listens back. 60 bpm, 64 s; a felt piano asks the motif and nobody answers. */
function calm() {
  const song = new Song(LOOPS.calm.sec, true), CH = [[38, 45, 53, 57], [39, 46, 55, 58], [34, 46, 53, 62], [36, 43, 51, 58], [38, 45, 53, 64], [31, 43, 50, 58], [39, 46, 55, 62], [33, 45, 52, 55]];
  CH.forEach((ch, i) => {
    const t = i * 8;
    ch.forEach((n, k) => song.put('pad', strings(n, 8.2, { attack: 3, release: 3.4, bright: 0.35, players: 6 }), t, k ? 0.6 : 0.8));
    if (i % 2) song.put('choir', choir(ch[3], 6, { attack: 3, release: 3, open: 0.15 }), t + 1, 0.55, 0.2);
    song.put('sub', gain(osc(9.5, midi(ch[0] - (ch[0] > 36 ? 12 : 0))), (u) => Math.sin(Math.min(1, u / 9.5) * Math.PI)), t, 0.8);
  });
  [[1, 62, .8], [2.5, 65, .7], [4, 63, .8], [7, 69, .9], [17, 74, .6], [18.5, 70, .7], [20, 69, .7], [25, 67, .6], [26.5, 63, .6], [33, 62, .8], [34.5, 65, .8], [36, 64, .7], [39, 69, .9], [40.5, 70, .5], [49, 74, .6], [50.5, 75, .7], [52, 70, .7], [57, 69, .6], [58.5, 64, .6], [60, 61, .7]]
    .forEach(([t, n, g]) => { song.put('keys', felt(n, 5), t + R(0, 0.03), g, 0.15); if (rnd() < 0.45) song.put('keys', felt(n - 12, 5), t + R(0.01, 0.05), g * 0.4, -0.2); });
  [[10.5, 86], [12, 81], [29, 87], [44.5, 86], [46, 82], [55, 81]].forEach(([t, n], i) => song.put('glass', glass(n), t, R(0.4, 0.7), i % 2 ? 0.6 : -0.6));
  for (const t of [0, 16, 32, 48]) { song.put('low', bigDrum(44, 2), t, 0.6); song.put('low', bigDrum(44, 2), t + 0.75, 0.32); }
  for (const [t, p] of [[14, -0.7], [30.5, 0.7], [47, -0.4], [61, 0.5]]) song.put('metal', gain(metal(4, R(210, 330), 3.5), (u) => Math.min(1, u / 0.4)), t, 0.16, p);
  for (let t = 0; t < 64; t += 8) song.put('air', wind(13, R(420, 700)), t, 0.5);
  for (let i = 0; i < 64; i++) if (i % 8 !== 7) song.put('tick', gain(filt(pink(0.05), 'bp', 1900, 3), ad(0.001, 0.03)), i + (i % 2 ? 0.5 : 0), i % 4 ? 0.22 : 0.4, i % 2 ? 0.45 : -0.35);
  const c = cave(), h = hall();
  song.wet('pad', h, 0.6); song.wet('choir', c, 0.9); song.wet('keys', c, 0.75); song.wet('glass', c, 1.2); song.wet('low', c, 0.5); song.wet('metal', c, 1.2); song.wet('tick', c, 0.6);
  return { song, levels: { pad: -24, choir: -28, sub: -28, keys: -20, glass: -31, low: -26, metal: -32, air: -33, tick: -36 }, lufs: -20, squeeze: 1.5 };
}

/** The planet from above: D dorian, 72 bpm, 24 bars of 4. Harp-like plucks under a slow string melody. */
function planet() {
  const beat = 60 / 72, bar = beat * 4, song = new Song(LOOPS.planet.sec, true);
  const CH = [[38, 57, 62, 65], [36, 55, 60, 64], [43, 59, 62, 67], [38, 57, 62, 66], [34, 58, 62, 65], [36, 55, 60, 67], [41, 57, 60, 65], [45, 57, 61, 64]];
  const TUNE = [[0, 69, 3], [3, 74, 1], [4, 72, 3], [7, 67, 1], [8, 71, 4], [12, 69, 2], [14, 66, 2], [16, 65, 3], [19, 70, 1], [20, 67, 4], [24, 69, 3], [27, 72, 1], [28, 73, 2], [30, 76, 2]];
  for (let b = 0; b < 24; b++) {
    const ch = CH[b % 8], t = b * bar, part = b >> 3;
    ch.forEach((n, k) => song.put('pad', strings(n, bar * 0.95, { attack: 1.1, release: 1.6, bright: 0.5, players: 6 }), t, k ? 0.5 : 0.8, 0));
    song.put('sub', sub(ch[0] > 40 ? ch[0] - 12 : ch[0], bar), t, 0.5);
    const arp = [ch[0] + 12, ch[1], ch[2], ch[3], ch[1] + 12, ch[3], ch[2], ch[1]];
    if (part !== 0 || b >= 4) arp.forEach((n, i) => song.put('harp', pluck(n, 2.6, i ? 0.6 : 0.4), t + (i * beat) / 2 + R(0, 0.012), i ? R(0.45, 0.6) : 0.8, ((i % 4) - 1.5) * 0.3));
    if (part === 2) { song.put('choir', choir(ch[2], bar, { attack: 1, open: 0.5 }), t, 0.5); song.put('low', bigDrum(52, 1.6), t, 0.5); song.put('low', bigDrum(52, 1.6), t + beat * 2.5, 0.25); }
    if (b % 2 === 0) song.put('glass', glass([86, 88, 91, 93][(b / 2) % 4]), t + beat * 2, 0.35, b % 4 ? 0.6 : -0.6);
    if (b % 2 === 0) song.put('air', wind(bar * 3, 600), t, 0.5);
  }
  for (const [b, n, d] of TUNE) {
    song.put('keys', felt(n, 4), 0 * bar + b * beat + R(0, 0.02), 0.7);
    song.put('tune', strings(n, d * beat * 0.97, { attack: 0.22, release: 0.5, bright: 1 }), 8 * bar + b * beat, 0.8, -0.1);
    song.put('tune', strings(n, d * beat * 0.97, { attack: 0.2, release: 0.5, bright: 1.3 }), 16 * bar + b * beat, 0.7, -0.15);
    song.put('tune', strings(n - 12, d * beat * 0.97, { attack: 0.2, release: 0.5 }), 16 * bar + b * beat, 0.65, 0.2);
  }
  song.put('air', cymbal(), 8 * bar, 0.12); song.put('air', cymbal(), 16 * bar, 0.2); song.put('air', riser(bar), 15 * bar, 0.2);
  const h = hall(), c = cave();
  song.wet('pad', h, 0.6); song.wet('tune', h, 0.7); song.wet('harp', h, 0.5); song.wet('keys', h, 0.7); song.wet('glass', c, 1); song.wet('choir', c, 0.8); song.wet('low', c, 0.5); song.wet('air', c, 0.3);
  return { song, levels: { pad: -25, tune: -20.5, harp: -23, keys: -20, glass: -33, choir: -27, sub: -28, low: -26, air: -32 }, lufs: -18.5, squeeze: 2 };
}

/** The base: machines under the floor. 80 bpm, 20 bars; a pulse, a plan forming, the motif in low strings. */
function base() {
  const beat = 60 / 80, bar = beat * 4, song = new Song(LOOPS.base.sec, true), ROOT = [38, 38, 34, 39, 38, 39, 31, 33, 38, 39];
  for (let b = 0; b < 20; b++) {
    const root = ROOT[b % 10], t = b * bar, second = b >= 10;
    for (let s = 0; s < 16; s++) if ([0, 3, 6, 8, 11, 14].includes(s)) song.put('pulse', growl(root, beat * 0.3, 0.22 + 0.16 * Math.sin((b / 20) * 6.283) ** 2 + (s === 0 ? 0.1 : 0)), t + (s * beat) / 4, s === 0 ? 1 : 0.6, s % 3 ? 0.25 : -0.2);
    song.put('sub', sub(root > 36 ? root - 12 : root, bar), t, 0.7);
    for (const n of [root + 12, root + 19, root + (b % 2 ? 24 : root === 34 || root === 39 ? 28 : 27)]) song.put('pad', strings(n, bar * 0.96, { attack: 1.2, release: 1.4, bright: 0.4, players: 6 }), t, 0.55);
    song.put('low', bigDrum(48, 1.6), t, 0.7); if (b % 2) song.put('low', bigDrum(48, 1.6), t + beat * 2.5, 0.4);
    if (second) for (const s of [2, 6, 10, 14]) song.put('tick', shaker(s % 4 === 2 && s > 8), t + (s * beat) / 4, 0.3, 0.4);
    if (b % 4 === 3) song.put('metal', gain(metal(3.5, R(240, 420), 2.6), (u) => Math.min(1, u / 0.02)), t + beat * 3, 0.14, b % 8 === 3 ? 0.6 : -0.6);
    if (b % 2 === 0) song.put('air', gain(filt(brown(bar * 3), 'lp', 190), (u) => Math.sin(Math.min(1, u / (bar * 3)) * Math.PI)), t, 0.7);
  }
  const MOTIF = [[0, 50, 3], [3, 53, 1], [4, 51, 4], [8, 57, 6], [14, 55, 2], [16, 50, 7]];
  for (const [b, n, d] of MOTIF) {
    song.put('tune', strings(n, d * beat * 0.97, { attack: 0.3, release: 0.7, bright: 0.9 }), 4 * bar + b * beat, 0.8, -0.2);
    song.put('tune', strings(n, d * beat * 0.97, { attack: 0.3, release: 0.7 }), 12 * bar + b * beat, 0.8, -0.2);
    song.put('brass', brass(n - 12, d * beat * 0.97, { attack: 0.2, bright: 0.35, grit: 1.1 }), 12 * bar + b * beat, 0.6, 0.2);
    song.put('keys', felt(n + 24, 4), 12 * bar + (b + 0.5) * beat, 0.3, 0.4);
  }
  const h = hall(), c = cave(), st = stage();
  song.wet('pulse', st, 0.4); song.wet('pad', h, 0.6); song.wet('tune', h, 0.7); song.wet('brass', h, 0.8); song.wet('low', c, 0.4); song.wet('metal', c, 1.2); song.wet('tick', st, 0.5); song.wet('keys', c, 1);
  return { song, levels: { pulse: -22.5, sub: -26, pad: -26, tune: -21, brass: -25, low: -22, tick: -33, metal: -32, keys: -27, air: -29 }, lufs: -19, squeeze: 2 };
}

/** The Citadel has fallen: the motif in the major, full orchestra with a snare driving it. */
function victory() {
  const beat = 60 / 92, song = new Song(11, false), hit = 4 * beat;
  for (const [b, n, d] of [[0, 62, 0.7], [0.75, 66, 0.22], [1, 69, 0.95], [2, 67, 0.45], [2.5, 71, 0.45], [3, 73, 0.95], [4, 74, 5]]) {
    song.put('lead', both(brass(n, d * beat, { bright: 1, attack: 0.03 }), (x) => fadeOut(x, 0.03)), b * beat + R(0, 0.012), 0.8, -0.15);
    song.put('low', both(brass(n - 12, d * beat, { bright: 0.95, attack: 0.035 }), (x) => fadeOut(x, 0.03)), b * beat + R(0, 0.012), 0.7, 0.25);
    song.put('strings', strings(n + 12, d * beat, { attack: 0.06, release: d > 2 ? 1.8 : 0.2, bright: 1.2, players: 9 }), b * beat, 0.7);
  }
  const chord = (at, d, ns) => ns.forEach((n) => { song.put('horns', brass(n, d * beat, { bright: 0.7, attack: 0.06 }), at * beat + R(0, 0.015), 0.45, (n - 50) / 20); song.put('strings', strings(n + 12, d * beat, { attack: 0.15, release: d > 2 ? 2 : 0.3 }), at * beat, 0.35); });
  chord(0, 0.95, [38, 45, 54]); chord(1, 0.95, [38, 45, 57]); chord(2, 0.95, [43, 50, 59]); chord(3, 0.95, [45, 52, 61]); chord(4, 5, [38, 45, 50, 54, 57]);
  [38, 38, 43, 45].forEach((n, b) => song.put('drums', timp(n), b * beat, 0.8));
  for (const [b, g] of [[0, 0.8], [0.5, 0.4], [0.75, 0.5], [1, 0.8], [1.5, 0.4], [1.75, 0.5], [2, 0.8], [2.5, 0.5]]) song.put('snare', fieldSnare(), b * beat + R(0, 0.006), g);
  roll(song, 'snare', fieldSnare, 2.75 * beat, hit, 0.15, 0.8, 17); song.put('snare', fieldSnare(), hit, 1);
  roll(song, 'drums', () => fadeOut(timp(38, 0.7), 0.2), 5 * beat, 8.4 * beat, 0.15, 0.5, 13);
  for (const t of [hit, 8.5 * beat]) { song.put('drums', timp(38), t, 1); song.put('drums', bigDrum(48, 1.6), t, 0.8); }
  song.put('cym', crash(), 0, 0.5); song.put('cym', crash(4), hit, 1);
  const h = concert();
  for (const b of ['lead', 'low', 'horns', 'strings', 'cym']) song.wet(b, h, 0.75); song.wet('drums', h, 0.5); song.wet('snare', h, 0.5);
  return { song, levels: { lead: -17, low: -19, horns: -21, strings: -20, drums: -16.75, snare: -21, cym: -23 }, lufs: -16, squeeze: 1.6 };
}
/** The world is lost: the motif comes down a step at a time and the last note gives way. */
function defeat() {
  const beat = 60 / 60, song = new Song(11, false);
  for (const [b, n, d] of [[0, 69, 1.4], [1.4, 67, 0.6], [2, 65, 1.4], [3.4, 63, 0.6], [4, 62, 4.5]]) {
    song.put('strings', strings(n, d * beat, { attack: 0.18, release: d > 2 ? 2.2 : 0.4, bright: 0.8 }), b * beat, 0.8, -0.1);
    song.put('strings', strings(n - 12, d * beat, { attack: 0.18, release: d > 2 ? 2.2 : 0.4, bright: 0.8 }), b * beat, 0.7, 0.2);
    song.put('keys', felt(n, 5), b * beat, 0.5, 0.2);
  }
  const chord = (at, d, ns) => ns.forEach((n) => song.put('pad', strings(n, d, { attack: 0.5, release: 2, bright: 0.45 }), at, 0.6));
  chord(0, 2, [38, 45, 53]); chord(2, 2, [34, 46, 50]); chord(4, 4.5, [38, 45, 53]);
  for (const n of [38, 50, 53]) song.put('choir', choir(n + 12, 4, { attack: 1, open: 0.2, release: 2.5 }), 4, 0.6);
  song.put('low', boom(), 0, 0.6); song.put('low', boom(), 4, 1); song.put('low', bigDrum(46, 2), 5.6, 0.5); song.put('low', bigDrum(46, 2), 7.2, 0.3);
  song.put('low', gain(osc(4.5, (t) => 73.4 * 2 ** (-t / 9)), (t) => Math.sin(Math.min(1, t / 4.5) * Math.PI)), 5.5, 0.35);
  const h = hall(), c = cave();
  song.wet('strings', h, 0.8); song.wet('keys', c, 0.9); song.wet('pad', h, 0.7); song.wet('choir', c, 0.9); song.wet('low', c, 0.4);
  return { song, levels: { strings: -19, pad: -24, choir: -25, keys: -23, low: -21 }, lufs: -18, squeeze: 1.5 };
}

/** A mission won: a snare roll and three steps up to a bright chord, short enough to hear every time. */
function win() {
  const beat = 60 / 120, song = new Song(5, false), hit = 1.5 * beat;
  for (const [b, n, d] of [[0, 62, 0.3], [0.5, 66, 0.3], [1, 69, 0.3], [1.5, 74, 3.4]]) {
    song.put('lead', both(brass(n, d * beat, { bright: 1, attack: 0.03 }), (x) => fadeOut(x, 0.03)), b * beat + R(0, 0.012), 0.8, -0.15);
    song.put('low', both(brass(n - 12, d * beat, { bright: 0.9, attack: 0.03 }), (x) => fadeOut(x, 0.03)), b * beat, 0.7, 0.25);
    song.put('strings', strings(n + 12, d * beat, { attack: 0.05, release: d > 1 ? 1.2 : 0.12, bright: 1.1, players: 9 }), b * beat, 0.6);
    song.put('drums', timp(d > 1 ? 38 : 45), b * beat, d > 1 ? 1 : 0.55);
  }
  for (const n of [50, 54, 57, 66, 69]) song.put('horns', brass(n, 3.4 * beat, { bright: 0.75, attack: 0.05 }), hit, 0.45, (n - 58) / 20);
  song.put('low', brass(38, 3.4 * beat, { bright: 0.9 }), hit, 0.8, 0.3);
  roll(song, 'snare', fieldSnare, 0.02, hit, 0.12, 0.6, 17); song.put('snare', fieldSnare(), hit, 1);
  roll(song, 'drums', () => fadeOut(timp(38, 0.7), 0.2), hit + 0.5 * beat, hit + 2.9 * beat, 0.18, 0.5, 13); song.put('drums', timp(38), hit + 3 * beat, 0.9);
  song.put('cym', crash(), hit, 1);
  const h = concert();
  for (const b of ['lead', 'low', 'horns', 'strings', 'cym']) song.wet(b, h, 0.75); song.wet('drums', h, 0.525); song.wet('snare', h, 0.525);
  return { song, levels: { lead: -17, low: -19, horns: -21, strings: -20, drums: -18, snare: -22, cym: -24 }, lufs: -17, squeeze: 1.6 };
}
/** A mission lost: a half step down, and the floor goes. */
function lose() {
  const song = new Song(5.4, false);
  for (const [t, n, d] of [[0, 57, 0.5], [0.55, 56, 0.5], [1.1, 50, 2.2]]) {
    song.put('brass', brass(n, d, { bright: 0.5, attack: 0.08 }), t, 0.6, -0.15); song.put('brass', brass(n - 12, d, { bright: 0.5, attack: 0.08 }), t, 0.6, 0.15);
    song.put('strings', strings(n + 12, d, { attack: 0.12, release: d > 1 ? 1.4 : 0.2, bright: 0.8 }), t, 0.7);
  }
  for (const n of [38, 45, 53]) song.put('strings', strings(n, 2.2, { attack: 0.3, release: 1.4, bright: 0.6 }), 1.1, 0.5);
  song.put('drums', boom(), 1.1, 1); song.put('drums', bigDrum(46, 2), 2.2, 0.4); song.put('drums', bigDrum(46, 2), 3, 0.22);
  const h = hall();
  song.wet('brass', h, 0.7); song.wet('strings', h, 0.7); song.wet('drums', h, 0.4);
  return { song, levels: { brass: -18, strings: -18, drums: -19 }, lufs: -17.5, squeeze: 2 };
}

export const TRACKS = { action, calm, planet, base, victory, defeat, win, lose };
/** Whole-track loudness (ITU-R BS.1770, gated), in LUFS. */
export const loudness = (st) => {
  const w = st.map((x) => filt(eq(filt(x, 'hp', 38, 0.5), 5000, 4, 0.35), 'hp', 38, 0.7)), hop = Math.round(0.1 * SR), blocks = [];
  for (let o = 0; o + hop * 4 <= w[0].length; o += hop) { let e = 0; for (const x of w) for (let i = o; i < o + hop * 4; i++) e += x[i] ** 2; blocks.push(e / (hop * 4)); }
  const l = (e) => -0.691 + 10 * Math.log10(e + 1e-12), mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
  const loud = blocks.filter((e) => l(e) > -70), gate = l(mean(loud)) - 10;
  return l(mean(loud.filter((e) => l(e) > gate)));
};
export const renderTrack = (name) => {
  cache.clear();
  seed(1000 + name.length * 37 + name.charCodeAt(0));
  const { song, levels, lufs, squeeze } = TRACKS[name]();
  let st = song.mix(levels);
  if (!song.loop) st = both(st, (x) => fadeOut(x, 1.5));
  st = both(st, (x) => gain(x, db(-16 - loudness(st))));
  st = glue(st, -19, squeeze);
  for (let i = 0; i < 2; i++) { const g = db(lufs - loudness(st)); st = limit(both(st, (x) => gain(x, g)), 0.84, 0.15, song.loop); }
  return { st, sec: song.sec, loop: song.loop };
};
