// A small offline sound studio: noise, oscillators, filters, struck-object models, a voice, reverb and mastering.
// Mono sounds are Float64Arrays, stereo ones are [left, right]. Everything is seeded, so a build is repeatable.
export const SR = 44100;
const TAU = Math.PI * 2;

let state = 1;
export const seed = (s) => { state = (s * 2654435761) >>> 0; };
export const rnd = () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const R = (a, b) => a + (b - a) * rnd();
export const db = (d) => 10 ** (d / 20);
export const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const len = (sec) => Math.max(1, Math.round(sec * SR));

/** A buffer filled by fn(seconds). */
export const make = (sec, fn) => Float64Array.from({ length: len(sec) }, (_, i) => fn(i / SR));
export const gain = (x, g) => (typeof g === 'function' ? x.map((v, i) => v * g(i / SR)) : x.map((v) => v * g));
/** Adds src into dst at `at` seconds. */
export const add = (dst, src, at = 0, g = 1) => {
  const o = Math.round(at * SR);
  for (let i = Math.max(0, -o); i < src.length && i + o < dst.length; i++) dst[i + o] += src[i] * g;
  return dst;
};
/** Mixes [sound, at, gain] parts into one buffer long enough for all of them. */
export const mix = (...parts) => {
  const out = new Float64Array(Math.max(...parts.map(([x, at = 0]) => x.length + Math.round(at * SR))));
  for (const [x, at = 0, g = 1] of parts) add(out, x, at, g);
  return out;
};

// ---- envelopes ----
/** Attack then exponential decay; `d` is the time to fall by about 60 dB. */
export const ad = (a, d) => (t) => (t < a ? t / a : Math.exp((-6.9 * (t - a)) / d));
/** Straight lines through [time, value] points. */
export const line = (...pts) => (t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (t < pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (t - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
  }
  return pts[pts.length - 1][1];
};
/** A glide from a to b that settles with time constant `tau`. */
export const fall = (a, b, tau) => (t) => b + (a - b) * Math.exp(-t / tau);

// ---- sources ----
export const white = (sec) => make(sec, () => rnd() * 2 - 1);
export const pink = (sec) => {
  let a = 0, b = 0, c = 0;
  return make(sec, () => {
    const w = rnd() * 2 - 1;
    a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913;
    return (a + b + c + w * 0.1848) * 0.3;
  });
};
export const brown = (sec) => { let y = 0; return make(sec, () => (y = y * 0.997 + (rnd() * 2 - 1) * 0.08)); };
/** Slow random movement between -1 and 1, `rate` turns a second: the life in an otherwise steady sound. */
export const drift = (rate) => {
  const pts = Array.from({ length: 4096 }, () => rnd() * 2 - 1);
  return (t) => {
    const p = t * rate, i = Math.floor(p), k = p - i, s = k * k * (3 - 2 * k);
    return pts[i & 4095] * (1 - s) + pts[(i + 1) & 4095] * s;
  };
};
const fn = (f) => (typeof f === 'function' ? f : () => f);
/** An oscillator with a frequency that may move; saw and square are band-limited. */
export const osc = (sec, f, shape = 'sine', phase = 0) => {
  const at = fn(f);
  let p = phase;
  const blep = (x, d) => (x < d ? ((x /= d), x + x - x * x - 1) : x > 1 - d ? ((x = (x - 1) / d), x * x + x + x + 1) : 0);
  return make(sec, (t) => {
    const d = at(t) / SR;
    p = (p + d) % 1;
    if (shape === 'sine') return Math.sin(TAU * p);
    if (shape === 'tri') return 1 - 4 * Math.abs(p - 0.5);
    if (shape === 'saw') return 2 * p - 1 - blep(p, d);
    return (p < 0.5 ? 1 : -1) + blep(p, d) - blep((p + 0.5) % 1, d); // square
  });
};
export const fm = (sec, f, ratio, index) => {
  const ix = fn(index);
  return make(sec, (t) => Math.sin(TAU * f * t + ix(t) * Math.sin(TAU * f * ratio * t)));
};
/** A struck object: each mode is [Hz, seconds to die away, level]. */
export const modes = (sec, list) => {
  const out = new Float64Array(len(sec));
  for (const [f, d, a] of list) {
    if (f > SR * 0.45) continue;
    const ph = rnd() * 0.6;
    const n = Math.min(out.length, len(d * 1.3));
    const w = (TAU * f) / SR, k = Math.exp(-6.9 / (d * SR));
    for (let i = 0, e = a; i < n; i++, e *= k) out[i] += e * Math.sin(w * i + ph) * Math.min(1, i / 12);
  }
  return out;
};
/** A metal plate or part whose lowest note is f: dense uneven modes, the high ones dying first. */
export const metal = (sec, f, dec, n = 36) =>
  modes(sec, Array.from({ length: n }, (_, i) => {
    const hz = f * (1 + (i * 0.42 + rnd() * 0.42) * (1 + i * 0.012));
    return [hz, (dec * R(0.5, 1)) / (1 + (hz / f - 1) * 0.16), (R(0.25, 1) * (i < 2 ? 0.6 : 1)) / (1 + i * 0.045)];
  }));

// ---- filters and colour ----
/** State-variable filter; the cutoff may move. type: lp, hp, bp (bp peaks at 1). */
export const filt = (x, type, f, q = 0.707) => {
  const at = fn(f), out = new Float64Array(x.length), k = 1 / q;
  let s1 = 0, s2 = 0, g = 0, a = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) { g = Math.tan((Math.PI * Math.min(SR * 0.45, Math.max(10, at(i / SR)))) / SR); a = 1 / (1 + g * (g + k)); }
    const hp = (x[i] - (g + k) * s1 - s2) * a, bp = g * hp + s1, lp = g * bp + s2;
    s1 = g * hp + bp; s2 = g * bp + lp;
    out[i] = type === 'lp' ? lp : type === 'hp' ? hp : bp * k;
  }
  return out;
};
/** A bell-shaped boost or cut of `d` dB. */
export const eq = (x, f, d, q = 1) => { const b = filt(x, 'bp', f, q), g = db(d) - 1; return x.map((v, i) => v + b[i] * g); };
export const drive = (x, k) => { const n = 1 / Math.tanh(k); return x.map((v) => Math.tanh(v * k) * n); };
export const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
export const unit = (x) => gain(x, 1 / peak(x));
export const fadeOut = (x, sec) => { const n = Math.min(x.length, len(sec)); return x.map((v, i) => v * Math.min(1, (x.length - i) / n) ** 1.5); };

/** Sharp tiny events at random times: `rate(t)` a second, each made by grain(). */
export const scatter = (sec, rate, grain) => {
  const out = new Float64Array(len(sec)), at = fn(rate);
  for (let t = 0; t < sec; t += 0.001) if (rnd() < at(t) * 0.001) add(out, grain(t), t);
  return out;
};

// ---- a voice ----
/** Vocal cords with uneven, breathy pulses. `rough` (0 to 1) adds the broken edge of a strained voice. */
export const cords = (sec, f0, { rough = 0.2, breath = 0.15 } = {}) => {
  const at = fn(f0), rg = fn(rough), wob = drift(28), sub = drift(60);
  let p = 0, jit = 1, shim = 1, prev = 0, odd = 0;
  return make(sec, (t) => {
    p += (at(t) * jit * (1 + 0.012 * wob(t))) / SR;
    if (p >= 1) { p -= 1; odd ^= 1; const r = rg(t); jit = 1 + R(-0.05, 0.05) * (0.25 + r); shim = 1 - r * (odd ? 0.5 : 0) - R(0, 0.3) * r; }
    const flow = p < 0.42 ? 0.5 * (1 - Math.cos((Math.PI * p) / 0.42)) : p < 0.6 ? Math.cos((Math.PI * (p - 0.42)) / 0.36) : 0;
    const v = (flow - prev) * 14; prev = flow;
    return (v + (rnd() * 2 - 1) * breath * (0.3 + flow)) * shim * (1 + rg(t) * 0.5 * sub(t));
  });
};
/** Shapes a source by a throat: formants are [Hz or fn, Q, level]. */
export const throat = (x, formants) => {
  const out = new Float64Array(x.length);
  for (const [f, q, a] of formants) add(out, filt(x, 'bp', f, q), 0, a);
  return out;
};

// ---- space ----
const fft = (re, im, inv) => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const h = size >> 1, st = ((inv ? 1 : -1) * TAU) / size, cs = new Float64Array(h), sn = new Float64Array(h);
    for (let k = 0; k < h; k++) { cs[k] = Math.cos(st * k); sn[k] = Math.sin(st * k); }
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < h; k++) {
        const a = i + k, b = a + h, xr = re[b] * cs[k] - im[b] * sn[k], xi = re[b] * sn[k] + im[b] * cs[k];
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
};
export const convolve = (x, h) => {
  const n = 2 ** Math.ceil(Math.log2(x.length + h.length));
  const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  a.set(x); c.set(h);
  fft(a, b); fft(c, d);
  for (let i = 0; i < n; i++) { const r = a[i] * c[i] - b[i] * d[i]; b[i] = a[i] * d[i] + b[i] * c[i]; a[i] = r; }
  fft(a, b, true);
  return a.slice(0, x.length + h.length - 1);
};
/** A room as a stereo impulse response: a few early echoes, then a tail whose highs die sooner than its lows. */
export const room = ({ sec = 1, pre = 0.01, early = 8, size = 0.03, bright = 0.5, low = 1 } = {}) => {
  const one = () => {
    const n = white(sec * 1.2), out = new Float64Array(n.length);
    [[120, 1.15 * low, 1], [500, 1, 1], [1800, 0.45 + 0.5 * bright, 0.9], [5500, 0.18 + 0.5 * bright, 0.35 + 0.6 * bright]].forEach(([f, k, a]) => {
      add(out, gain(filt(n, 'bp', f, 0.6), (t) => a * Math.exp((-6.9 * t) / (sec * k)) * Math.min(1, t / (size * 0.7))), pre);
    });
    // early echoes, each smeared as a rough wall smears it: clean copies would rattle
    for (let i = 0; i < early * 3; i++) {
      const t = pre * 0.4 + size * 2 * ((i + rnd()) / (early * 3)), d = R(0.0012, 0.005);
      add(out, filt(gain(white(d), (u) => 1 - u / d), 'lp', 1800 + 6000 * bright), t, 1.6 * (1 - i / (early * 3 + 2)));
    }
    const e = Math.sqrt(out.reduce((s, v) => s + v * v, 0));
    return out.map((v) => v / e);
  };
  return [one(), one()];
};
/** Dry sound in the middle (or panned), its room on both sides. */
export const inRoom = (x, ir, wet, pan = 0) => {
  const [l, r] = Array.isArray(x) ? x : [x, x];
  return [0, 1].map((c) => {
    const src = c ? r : l;
    const out = gain(convolve(src, ir[c]), wet);
    return add(out, src, 0, 1 - Math.max(0, c ? -pan : pan));
  });
};

// ---- mastering ----
export const both = (st, f) => st.map((x, i) => f(x, i));
/** Loudest 80 ms of the sound after a rough ear weighting, in dB: what makes one effect seem louder than another. */
export const punch = (st) => {
  const w = st.map((x) => eq(filt(x, 'hp', 90), 3000, 4, 0.5)), n = len(0.08);
  let e = 0, best = 0;
  for (let i = 0; i < w[0].length; i++) {
    e += w[0][i] ** 2 + w[1][i] ** 2;
    if (i >= n) e -= w[0][i - n] ** 2 + w[1][i - n] ** 2;
    best = Math.max(best, e);
  }
  return 10 * Math.log10(best / Math.min(n, w[0].length) / 2 + 1e-12);
};
/** Look-ahead limiter: nothing passes `top`, and the gain moves smoothly. `wrap` treats the sound as a loop. */
export const limit = (st, top = 0.89, release = 0.08, wrap = false) => {
  const n = st[0].length, look = len(0.004), need = new Float64Array(n + look).fill(1);
  for (let i = 0; i < n + look; i++) {
    const j = i < n ? i : wrap ? i - n : -1;
    if (j >= 0) need[i] = Math.min(1, top / Math.max(1e-9, Math.abs(st[0][j]), Math.abs(st[1][j])));
  }
  // the lowest gain needed in the coming window, then released slowly and smoothed over the window
  const g = new Float64Array(n + look), q = [];
  let head = 0;
  for (let i = n + look - 1; i >= 0; i--) {
    while (q.length > head && need[q[q.length - 1]] >= need[i]) q.pop();
    q.push(i);
    while (q[head] >= i + look) head++;
    g[i] = need[q[head]];
  }
  const k = 1 - Math.exp(-1 / (release * SR));
  let cur = g[0];
  if (wrap) for (let i = Math.max(0, n - SR); i < n; i++) cur = Math.min(g[i], cur + (1 - cur) * k);
  for (let i = 0; i < n; i++) { cur = Math.min(g[i], cur + (1 - cur) * k); g[i] = cur; }
  let sum = 0;
  const win = [];
  const smooth = new Float64Array(n);
  for (let i = -look; i < n; i++) {
    const v = i >= 0 ? g[i] : wrap ? g[n + i] : g[0];
    win.push(v); sum += v;
    if (win.length > look) sum -= win[win.length - 1 - look];
    if (i >= 0) smooth[i] = Math.min(sum / look, need[i]);
  }
  return st.map((x) => x.map((v, i) => v * smooth[i]));
};
/** Bus compressor with a soft pull, for glue. */
export const glue = (st, threshold = -18, ratio = 2.5, attack = 0.02, release = 0.2) => {
  const a = Math.exp(-1 / (attack * SR)), r = Math.exp(-1 / (release * SR)), n = st[0].length;
  let e = 1e-6;
  const g = new Float64Array(n);
  for (let pass = 0; pass < 2; pass++) { // the first pass settles the detector, so a loop starts as it ends
    for (let i = 0; i < n; i++) {
      const p = (st[0][i] ** 2 + st[1][i] ** 2) / 2, k = p > e ? a : r;
      e = e * k + p * (1 - k);
      const over = 10 * Math.log10(e + 1e-12) - threshold;
      g[i] = over > 0 ? db(-over * (1 - 1 / ratio)) : 1;
    }
  }
  return st.map((x) => x.map((v, i) => v * g[i]));
};
/** 16-bit WAV bytes. */
export const wav = (st) => {
  const n = st[0].length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, st[c][i])) * 32767), 44 + i * 4 + c * 2);
  return b;
};
