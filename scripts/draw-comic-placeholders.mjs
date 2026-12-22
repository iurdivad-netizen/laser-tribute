// Draws the placeholder pictures of the mission comic into art-src/comic/. A picture that is already there is left alone,
// so a PixelLab replacement survives a rerun.
// usage: node scripts/draw-comic-placeholders.mjs [ids to overwrite...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encodePng } from './art-lib.mjs';
import { COMIC_ART_NAMES } from './build-comic-art.mjs';
import { decodePng } from './figures-lib.mjs';

const source = (path) => decodePng(readFileSync(fileURLToPath(new URL(`../art-src/${path}`, import.meta.url))));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** A half-size canvas; `png()` scales it up by 2. */
function canvas(w, h) {
  const rgba = new Uint8Array(w * h * 4);
  const set = (x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    rgba.set([...rgb(c), 255], (y * w + x) * 4);
  };
  const rect = (x, y, rw, rh, c) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(x + i, y + j, c);
  };
  const oval = (cx, cy, rx, ry, c) => {
    for (let y = -ry; y <= ry; y++) {
      for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) set(cx + x, cy + y, c);
    }
  };
  const line = (x0, y0, x1, y1, c, thick = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), thick, thick, c);
  };
  /** Pastes the opaque pixels of a decoded picture, mirrored when `flip`, leaning one pixel right per `lean` rows. */
  const paste = (img, x, y, flip = false, lean = 0) => {
    for (let j = 0; j < img.height; j++) {
      for (let i = 0; i < img.width; i++) {
        const o = (j * img.width + (flip ? img.width - 1 - i : i)) * 4;
        if (img.rgba[o + 3] < 128) continue;
        set(x + i + (lean ? Math.floor((img.height - j) / lean) : 0), y + j, `#${[0, 1, 2].map((k) => img.rgba[o + k].toString(16).padStart(2, '0')).join('')}`);
      }
    }
  };
  const png = () => {
    const out = new Uint8Array(w * h * 16);
    for (let y = 0; y < h * 2; y++) {
      for (let x = 0; x < w * 2; x++) {
        const o = ((y >> 1) * w + (x >> 1)) * 4;
        out.set(rgba.subarray(o, o + 4), (y * w * 2 + x) * 4);
      }
    }
    return new Uint8Array(encodePng({ w: w * 2, h: h * 2, rgba: out }));
  };
  return { w, h, set, rect, oval, line, paste, png };
}

/** Dusk sky bands down to the horizon, then dusty ground. */
function dusk(c, horizon) {
  const sky = ['#1c1a2a', '#262234', '#342b40', '#49344a', '#6b4450', '#94584c'];
  for (let y = 0; y < horizon; y++) c.rect(0, y, c.w, 1, sky[Math.floor((y / horizon) * sky.length)]);
  for (const [x, y] of [[7, 5], [23, 11], [41, 4], [58, 9], [69, 16], [15, 20], [96, 7], [108, 18]]) c.set(x, y, '#cfd0e8');
  c.rect(0, horizon, c.w, c.h - horizon, '#5a3a2a');
  c.rect(0, horizon, c.w, 2, '#7a4c32');
  for (let i = 0; i < 70; i++) c.rect((i * 37) % c.w, horizon + 3 + ((i * 23) % (c.h - horizon - 3)), 2, 1, i % 2 ? '#4a2f24' : '#6c4630');
}

/** A flat-topped mesa on the horizon. */
function mesa(c, x, horizon, w, h) {
  for (let j = 0; j < h; j++) c.rect(x + Math.floor((h - j) / 3), horizon - h + j, w - 2 * Math.floor((h - j) / 3), 1, '#3a2730');
}

/** The chopper, side view facing right, centred on its cabin; about 50 wide and 22 tall. */
function chopper(c, x, y) {
  const body = '#4c5a46';
  const dark = '#2b3328';
  c.line(x - 28, y - 3, x - 10, y - 1, dark, 3);
  c.rect(x - 30, y - 9, 3, 9, dark);
  c.line(x - 32, y - 8, x - 25, y - 2, '#9aa0a8');
  c.oval(x, y, 14, 8, dark);
  c.oval(x, y, 13, 7, body);
  c.oval(x + 8, y - 1, 5, 4, '#8fc3d8');
  c.set(x + 9, y - 3, '#e4f6ff');
  c.rect(x - 6, y - 2, 7, 8, '#151912');
  c.rect(x - 3, y - 11, 3, 4, dark);
  c.rect(x - 27, y - 12, 52, 1, '#c9ced6');
  c.rect(x - 8, y - 11, 14, 1, '#6d737d');
  c.rect(x - 8, y + 7, 2, 3, dark);
  c.rect(x + 6, y + 7, 2, 3, dark);
  c.rect(x - 13, y + 10, 27, 1, '#8b9198');
}

/** Dust puffs along the ground between two x positions. */
function dust(c, from, to, y, size) {
  for (let x = from, i = 0; x <= to; x += size, i++) {
    c.oval(x, y - (i % 3), size - (i % 2) * 2, Math.max(2, size - 3 - (i % 3)), i % 2 ? '#a9785a' : '#8c624a');
  }
}

function run() {
  const c = canvas(76, 84);
  dusk(c, 46);
  mesa(c, 2, 46, 26, 12);
  chopper(c, 53, 34);
  const east = source('pixellab/squad/e.png');
  const squad = [[-12, 29], [18, 27], [3, 35]];
  // Trails first, so no runner has another's lines across the face; feet stay above the caption bar.
  for (const [x, y] of squad) {
    for (const [dx, dy, w] of [[3, 23, 10], [0, 29, 12], [6, 35, 8]]) c.rect(x + dx, y + dy, w, 1, '#d8b48c');
    dust(c, x + 8, x + 16, y + 39, 4);
  }
  for (const [x, y] of squad) {
    c.oval(x + 25, y + 40, 8, 2, '#3c261d');
    c.paste(east, x, y, false, 6);
  }
  return c.png();
}

function takeoff() {
  const c = canvas(76, 84);
  dusk(c, 58);
  mesa(c, 46, 58, 28, 14);
  c.oval(38, 68, 18, 3, '#3c261d');
  chopper(c, 40, 30);
  for (const [x, dx] of [[28, -9], [34, -4], [46, 4], [52, 9]]) {
    c.line(x, 45, x + Math.round(dx / 3), 49, '#d8c0b0');
    c.line(x + Math.round(dx / 2), 52, x + dx, 56, '#d8c0b0');
  }
  dust(c, 22, 58, 62, 9);
  dust(c, 4, 72, 70, 8);
  return c.png();
}

function flight() {
  const c = canvas(76, 84);
  dusk(c, 54);
  mesa(c, -4, 54, 22, 8);
  mesa(c, 30, 54, 18, 5);
  mesa(c, 54, 54, 28, 10);
  const river = [[0, 79], [10, 76], [18, 70], [28, 67], [40, 68], [50, 64], [58, 60], [68, 59], [76, 57]];
  river.slice(1).forEach(([x, y], i) => c.line(...river[i], x, y, '#3b4a58', 3));
  chopper(c, 44, 26);
  for (const [x, y, w] of [[2, 18, 11], [0, 27, 8], [5, 35, 13], [56, 44, 14], [18, 46, 9]]) c.rect(x, y, w, 1, '#d8c0b0');
  return c.png();
}

function deploy() {
  const c = canvas(116, 84);
  dusk(c, 44);
  mesa(c, 4, 44, 30, 11);
  mesa(c, 84, 44, 28, 16);
  c.oval(42, 62, 20, 3, '#3c261d');
  chopper(c, 44, 38);
  dust(c, 14, 76, 58, 7);
  for (const [name, x, y, flip] of [['e', 72, 28, false], ['se', 4, 32, true], ['se', 56, 35, false], ['s', 34, 36, false]]) {
    c.oval(x + 24, y + 40, 8, 2, '#3c261d');
    c.paste(source(`pixellab/squad/${name}.png`), x, y, flip);
  }
  return c.png();
}

/** Where each area's view is cut from the planet map backdrop (centre of the cut). */
const ARRIVALS = { south: [80, 310], west: [60, 170], centre: [165, 170], east: [270, 260], north: [230, 50] };

function arrival([cx, cy]) {
  const c = canvas(116, 84);
  const map = source('planet/backdrop.png');
  const left = cx - c.w / 2;
  const top = cy - c.h / 2;
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      const o = ((top + y) * map.width + left + x) * 4;
      c.set(x, y, `#${[0, 1, 2].map((k) => map.rgba[o + k].toString(16).padStart(2, '0')).join('')}`);
    }
  }
  const mx = c.w / 2;
  const my = c.h / 2;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    c.line(mx + dx * 4, my + dy * 4, mx + dx * 9, my + dy * 9, '#ff4438');
  }
  c.rect(mx - 1, my - 1, 3, 3, '#ff4438');
  return c.png();
}

/** The ending panels are painted pictures; a missing one is a plain dusk. */
function ending() {
  const c = canvas(76, 84);
  dusk(c, 60);
  return c.png();
}

const DRAW = {
  comic_run: run,
  comic_takeoff: takeoff,
  comic_flight: flight,
  ...Object.fromEntries(Object.entries(ARRIVALS).map(([area, at]) => [`comic_arrival_${area}`, () => arrival(at)])),
  ...Object.fromEntries(Object.keys(ARRIVALS).map((area) => [`comic_deploy_${area}`, deploy])),
  ...Object.fromEntries(['victory', 'defeat'].flatMap((end) => [1, 2, 3].map((n) => [`comic_${end}_${n}`, ending]))),
};

function known(name) {
  if (!Object.hasOwn(DRAW, name)) throw new Error(`unknown comic picture: ${name}`);
  return name;
}

export const drawPlaceholder = (name) => DRAW[known(name)]();

const nodeIo = {
  exists: (path) => existsSync(path),
  mkdir: (dir) => mkdirSync(dir, { recursive: true }),
  write: (path, bytes) => writeFileSync(path, bytes),
};

/** Writes every missing picture, plus the `forced` ones; returns the names written. */
export function writePlaceholders(dir, forced, io = nodeIo) {
  forced.forEach(known);
  io.mkdir(dir);
  return COMIC_ART_NAMES.filter((name) => {
    const path = join(dir, `${name}.png`);
    if (io.exists(path) && !forced.includes(name)) return false;
    io.write(path, drawPlaceholder(name));
    return true;
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const written = writePlaceholders('art-src/comic', process.argv.slice(2));
  console.log(written.length ? written.join('\n') : 'nothing to write');
}
