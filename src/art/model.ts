/**
 * A small 3D-to-pixel-art renderer. A figure is a list of solid parts in its own space (x to its left, y up, z forward,
 * one unit a pixel); it is turned to its facing, seen from a little above, lit from the top left of the screen and
 * drawn in the few colours of each part's ramp, with an outline.
 */
export type V3 = readonly [number, number, number];
/** A place and three axes: how a part or a bone stands in the figure. */
export interface Frame { o: V3; x: V3; y: V3; z: V3 }
/** Dark to light. */
export type Shades = readonly [string, string, string, string, string];

type Shape =
  | { kind: 'cone'; a: V3; b: V3; ra: number; rb: number }
  | { kind: 'ball'; f: Frame; r: V3 }
  | { kind: 'box'; f: Frame; r: V3; round: number };
export type Part = Shape & {
  shades: Shades;
  /** Steps lighter or darker than the light makes it. */
  tone?: number;
  /** Only the side of this plane that `n` points away from is kept, in the figure's space. */
  cut?: { p: V3; n: V3 };
  /** Glows: always drawn in its lightest shades, whatever the light. */
  glow?: boolean;
  /** Never falls into shadow, but for the edge under a hat: a face has to be read. */
  soft?: boolean;
};
/** A single pixel painted on the surface, where it can be seen: an eye, a buckle. */
export interface Dot { at: V3; colour: string; reach?: number }

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));

/** Where a point given in a frame is in the space the frame stands in. */
export const at = (f: Frame, p: V3): V3 => add(f.o, add(mul(f.x, p[0]), add(mul(f.y, p[1]), mul(f.z, p[2]))));
const turned = (f: Frame, p: V3): V3 => sub(at(f, p), f.o);
/** A frame inside another: moved to `o`, then turned by yaw (to its left), pitch (its front down) and roll, in degrees. */
export function frame(parent: Frame, o: V3, yaw = 0, pitch = 0, roll = 0): Frame {
  const [sy, cy, sp, cp, sr, cr] = [yaw, pitch, roll].flatMap((d) => [Math.sin((d * Math.PI) / 180), Math.cos((d * Math.PI) / 180)]);
  const spin = ([x, y, z]: V3): V3 => {
    const [x1, y1] = [x * cr - y * sr, x * sr + y * cr];
    const [y2, z2] = [y1 * cp - z * sp, y1 * sp + z * cp];
    return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
  };
  return { o: at(parent, o), x: turned(parent, spin([1, 0, 0])), y: turned(parent, spin([0, 1, 0])), z: turned(parent, spin([0, 0, 1])) };
}
export const ORIGIN: Frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** The knee or elbow of a limb of two bones from `a` to `b`, bent towards `pole`; and its end, short of `b` when that is too far. */
export function bend(a: V3, b: V3, upper: number, lower: number, pole: V3): { joint: V3; end: V3 } {
  const far = Math.hypot(...sub(b, a));
  const reach = Math.min(far, (upper + lower) * 0.995);
  const dir = unit(sub(b, a));
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach || 1);
  const out = unit(sub(pole, mul(dir, dot(pole, dir))));
  const joint = add(a, add(mul(dir, along), mul(out, Math.sqrt(Math.max(0, upper * upper - along * along)))));
  return { joint, end: add(a, mul(dir, reach)) };
}

const LIGHT = unit([-0.55, 0.72, 0.42]);
/** Samples across a pixel. */
const FINE = 2;
const OUTLINE = '#0a0b12';

const rims = new Map<string, string>();
function rimmed(colour: string): string {
  let c = rims.get(colour);
  if (!c) {
    c = '#' + [1, 3, 5].map((i, k) => { const v = parseInt(colour.slice(i, i + 2), 16); return Math.round(v + ([134, 166, 224][k] - v) * 0.27).toString(16).padStart(2, '0'); }).join('');
    rims.set(colour, c);
  }
  return c;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

type Distance = (x: number, y: number, z: number) => number;

/** Signed distance from a point to a part. Plain numbers throughout: it runs some hundred thousand times a picture. */
function distanceTo(s: Part): Distance {
  let body: Distance;
  if (s.kind === 'cone') {
    const [ax, ay, az] = s.a;
    const [bx, by, bz] = sub(s.b, s.a);
    const long = bx * bx + by * by + bz * bz || 1;
    const { ra } = s;
    const more = s.rb - s.ra;
    body = (x, y, z) => {
      const px = x - ax;
      const py = y - ay;
      const pz = z - az;
      const k = (px * bx + py * by + pz * bz) / long;
      const t = k < 0 ? 0 : k > 1 ? 1 : k;
      const dx = px - bx * t;
      const dy = py - by * t;
      const dz = pz - bz * t;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - ra - more * t;
    };
  } else {
    const [ox, oy, oz] = s.f.o;
    const [xx, xy, xz] = s.f.x;
    const [yx, yy, yz] = s.f.y;
    const [zx, zy, zz] = s.f.z;
    const [rx, ry, rz] = s.r;
    if (s.kind === 'ball') {
      body = (x, y, z) => {
        const px = x - ox;
        const py = y - oy;
        const pz = z - oz;
        const a = (px * xx + py * xy + pz * xz) / rx;
        const b = (px * yx + py * yy + pz * yz) / ry;
        const c = (px * zx + py * zy + pz * zz) / rz;
        const k0 = Math.sqrt(a * a + b * b + c * c);
        const k1 = Math.sqrt((a * a) / (rx * rx) + (b * b) / (ry * ry) + (c * c) / (rz * rz));
        return k1 === 0 ? -1 : (k0 * (k0 - 1)) / k1;
      };
    } else {
      const { round } = s;
      body = (x, y, z) => {
        const px = x - ox;
        const py = y - oy;
        const pz = z - oz;
        const a = Math.abs(px * xx + py * xy + pz * xz) - rx + round;
        const b = Math.abs(px * yx + py * yy + pz * yz) - ry + round;
        const c = Math.abs(px * zx + py * zy + pz * zz) - rz + round;
        const u = a > 0 ? a : 0;
        const v = b > 0 ? b : 0;
        const w = c > 0 ? c : 0;
        const inner = a > b ? (a > c ? a : c) : b > c ? b : c;
        return Math.sqrt(u * u + v * v + w * w) + (inner < 0 ? inner : 0) - round;
      };
    }
  }
  if (!s.cut) return body;
  const [nx, ny, nz] = s.cut.n;
  const off = dot(s.cut.p, s.cut.n);
  return (x, y, z) => Math.max(body(x, y, z), x * nx + y * ny + z * nz - off);
}

/** The figure's space seen on the screen: x right, y up, z towards the eye. */
export function look(yaw: number, pitch: number): (v: V3) => V3 {
  const [st, ct, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  return ([x, y, z]) => {
    const [x1, z1] = [x * ct + z * st, -x * st + z * ct];
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
}

function seen(s: Part, turn: (v: V3) => V3, scale: number): Part {
  const to = (p: V3): V3 => mul(turn(p), scale);
  const cut = s.cut && { p: to(s.cut.p), n: turn(s.cut.n) };
  if (s.kind === 'cone') return { ...s, a: to(s.a), b: to(s.b), ra: s.ra * scale, rb: s.rb * scale, cut };
  return { ...s, f: { o: to(s.f.o), x: turn(s.f.x), y: turn(s.f.y), z: turn(s.f.z) }, r: mul(s.r, scale), cut };
}

/** The middle of a part and how far it reaches from there along the screen's axes. */
function extent(s: Part): { lo: V3; hi: V3 } {
  if (s.kind === 'cone') {
    const ends = (f: (...n: number[]) => number, k: number) => [0, 1, 2].map((i) => f(s.a[i] + k * s.ra, s.b[i] + k * s.rb)) as unknown as V3;
    return { lo: ends(Math.min, -1), hi: ends(Math.max, 1) };
  }
  const r = [0, 1, 2].map((i) => {
    const e = [s.f.x[i] * s.r[0], s.f.y[i] * s.r[1], s.f.z[i] * s.r[2]];
    return s.kind === 'ball' ? Math.hypot(...e) : Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2]);
  }) as unknown as V3;
  return { lo: sub(s.f.o, r), hi: add(s.f.o, r) };
}

export interface Shot { width: number; height: number; /** Where the figure's origin is in the picture. */ foot: [number, number]; yaw: number; pitch: number; scale?: number }

/** Draws the parts: a row-major grid of colours, null where there is nothing. */
export function renderModel(parts: Part[], dots: Dot[], shot: Shot): (string | null)[] {
  const { width, height, foot, scale = 1 } = shot;
  const turn = look((shot.yaw * Math.PI) / 180, (shot.pitch * Math.PI) / 180);
  const [W, H] = [width * FINE, height * FINE];
  const depth = new Float32Array(W * H).fill(-1e9);
  const who = new Int16Array(W * H).fill(-1);
  const lit = new Float32Array(W * H);
  const xOf = (i: number): number => (i + 0.5) / FINE - foot[0];
  const yOf = (j: number): number => foot[1] - (j + 0.5) / FINE;
  const turned = parts.map((part, id) => {
    const s = seen(part, turn, scale);
    return { id, distance: distanceTo(s), ...extent(s) };
  });
  const away = turned.map((s) => s.distance);
  // the nearest first: what they cover need not be traced
  for (const { id, distance, lo, hi } of turned.sort((a, b) => b.hi[2] - a.hi[2])) {
    const [i0, i1] = [Math.max(0, Math.floor((lo[0] + foot[0]) * FINE)), Math.min(W - 1, Math.ceil((hi[0] + foot[0]) * FINE))];
    const [j0, j1] = [Math.max(0, Math.floor((foot[1] - hi[1]) * FINE)), Math.min(H - 1, Math.ceil((foot[1] - lo[1]) * FINE))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const n = j * W + i;
      if (hi[2] <= depth[n]) continue;
      const x = xOf(i);
      const y = yOf(j);
      let z = hi[2];
      const end = Math.max(lo[2], depth[n]);
      for (let k = 0; k < 24 && z > end; k++) {
        const d = distance(x, y, z);
        if (d < 0.04) {
          depth[n] = z;
          who[n] = id;
          break;
        }
        z -= d;
      }
    }
  }
  // the light on what is left in front, from the slope of the distance
  for (let n = 0; n < who.length; n++) {
    if (who[n] < 0) continue;
    const distance = away[who[n]];
    const x = xOf(n % W);
    const y = yOf(Math.floor(n / W));
    const z = depth[n];
    const here = distance(x, y, z);
    const a = distance(x + 0.05, y, z) - here;
    const b = distance(x, y + 0.05, z) - here;
    const c = distance(x, y, z + 0.05) - here;
    lit[n] = (a * LIGHT[0] + b * LIGHT[1] + c * LIGHT[2]) / (Math.sqrt(a * a + b * b + c * c) || 1);
  }

  // one part and one shade a pixel: the part most of its samples show, at their mean light
  const part = new Int16Array(width * height).fill(-1);
  const deep = new Float32Array(width * height).fill(-1e9);
  const light = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const votes = new Map<number, [number, number, number]>();
    let filled = 0;
    for (let b = 0; b < FINE; b++) for (let a = 0; a < FINE; a++) {
      const n = (y * FINE + b) * W + x * FINE + a;
      if (who[n] < 0) continue;
      filled++;
      const v = votes.get(who[n]) ?? [0, 0, 0];
      votes.set(who[n], [v[0] + 1, v[1] + depth[n], v[2] + lit[n]]);
    }
    if (filled * 2 < FINE * FINE) continue; // less than half covered
    const [id, [count, z, l]] = [...votes].reduce((p, q) => (q[1][0] > p[1][0] ? q : p));
    const p = y * width + x;
    part[p] = id;
    deep[p] = z / count;
    light[p] = l / count;
  }
  const depthAt = (x: number, y: number): number => (x < 0 || y < 0 || x >= width || y >= height ? -1e9 : deep[y * width + x]);

  const out: (string | null)[] = new Array(width * height).fill(null);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    const s = parts[part[p]];
    if (!s) continue;
    if (s.glow) {
      out[p] = s.shades[light[p] > 0.55 ? 4 : 3];
      continue;
    }
    const l = light[p];
    let shade = s.soft ? (l > 0.72 ? 3 : l > -0.15 ? 2 : 1) : l > 0.86 ? 4 : l > 0.52 ? 3 : l > 0.08 ? 2 : l > -0.35 ? 1 : 0;
    shade += s.tone ?? 0;
    // in the shadow of something nearer the light
    const here = deep[p];
    if ([1, 2, 3].some((k) => { const d = depthAt(x - Math.round(k * 0.6), y - k); return d > here + k * 0.6 + 0.9 && d < here + 9; })) shade -= s.soft ? 0.5 : 1;
    // a dark line behind the edge of whatever stands in front
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => depthAt(x + dx, y + dy) > here + 2.2)) shade -= s.soft ? 0.6 : 1.5;
    const colour = s.shades[clamp(Math.round(shade), s.soft ? 1 : 0, 4)];
    // a cool light from behind on the edge away from the lamp lifts the figure off a dark floor
    out[p] = l < 0.3 && depthAt(x + 1, y) < -1e8 ? rimmed(colour) : colour;
  }
  for (const d of dots) {
    const [x, y, z] = mul(turn(d.at), scale);
    const [i, j] = [Math.floor(x + foot[0]), Math.floor(foot[1] - y)];
    if (i >= 0 && j >= 0 && i < width && j < height && part[j * width + i] >= 0 && z > depthAt(i, j) - (d.reach ?? 0.9)) out[j * width + i] = d.colour;
  }
  const edged = [...out];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (part[y * width + x] >= 0) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => depthAt(x + dx, y + dy) > -1e8)) edged[y * width + x] = OUTLINE;
  }
  return edged;
}
