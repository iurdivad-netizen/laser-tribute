import { SPAWNER_FRAME_MS, creatureFigure } from '../art/creatures';
import type { Art } from '../art/planetimages';
import { ORIGINALS } from '../core/world/story';
import { VIEW } from '../render/layout';
import { UI } from '../ui/frame';
import { drawText } from '../ui/text';
import { faceImage } from './faces';

export type TitleArtId = 'title_backdrop' | 'story_camp' | 'story_memorial' | 'story_victory' | 'story_defeat' | 'equipment_backdrop'
  | 'base_lab' | 'base_barracks' | 'base_training' | 'base_hospital' | 'squad_barracks';
export const TITLE_ART_IDS: readonly TitleArtId[] = ['title_backdrop', 'story_camp', 'story_memorial', 'story_victory', 'story_defeat', 'equipment_backdrop',
  'base_lab', 'base_barracks', 'base_training', 'base_hospital', 'squad_barracks',
];

/** Where the painted picture goes in the 480x400 menu space: wider than the menu, so wider windows still see painting. */
export const BACKDROP = { x: -80, y: 0, w: 640, h: 400 } as const;
/** The four faces under the buttons: the left one's corner, their size and the distance from one to the next. */
export const FACE_ROW = { x: 94, y: 300, size: 64, step: 76 } as const;

/** How far past the picture the fills reach: more than any window shows. */
export const FAR = 3000;
const BEHIND = '#141213';
/** Each picture's own colours along its top and bottom edge (red, green, blue), carried on above and below it. */
const EDGES: Record<TitleArtId, { sky: string; ground: string }> = {
  title_backdrop: { sky: '50,38,30', ground: '39,20,15' },
  story_camp: { sky: '27,28,39', ground: '24,16,17' },
  story_memorial: { sky: '52,41,38', ground: '42,31,28' },
  story_victory: { sky: '72,61,61', ground: '26,16,9' },
  story_defeat: { sky: '16,18,22', ground: '40,35,34' },
  equipment_backdrop: { sky: '13,16,15', ground: '33,33,25' },
  base_lab: { sky: '30,29,23', ground: '27,26,20' },
  base_barracks: { sky: '26,21,15', ground: '38,31,22' },
  base_training: { sky: '50,42,54', ground: '64,41,35' },
  base_hospital: { sky: '18,15,10', ground: '30,26,18' },
  squad_barracks: { sky: '58,62,83', ground: '59,45,42' },
};

/** The painting a story scene plays over. */
export function scenePainting(sceneId: string): TitleArtId {
  if (sceneId.startsWith('memorial-')) return 'story_memorial';
  if (sceneId === 'victory') return 'story_victory';
  if (sceneId === 'defeat') return 'story_defeat';
  return 'story_camp';
}
/** The fade into those colours: this many steps, each this tall. */
const STEPS = 4;
const STEP = 6;
/** The dimming of the side mirrors: this many strips of this width, up to this much dark. */
const SIDE_STEPS = 8;
const SIDE_STEP = 8;
const SIDE_DARK = 0.85;
/** The title's right mirror shows a second tower, so that side is solid dark before the tower starts. */
const TOWER_STEPS = 6;

/**
 * A painting behind a menu screen, reaching every edge of the window: mirror images continue it to the sides, and above
 * and below it fades in steps into the colour of that edge. A flat dark fill stands in until the image has loaded.
 * `lift` moves the picture up, for a screen that covers its lower part.
 */
export function drawBackdrop(
  ctx: CanvasRenderingContext2D, art: Art<TitleArtId>, id: TitleArtId = 'title_backdrop', lift = 0,
): void {
  const { x, w, h } = BACKDROP;
  const y = BACKDROP.y - lift;
  ctx.fillStyle = BEHIND;
  ctx.fillRect(x - FAR, y - FAR, w + 2 * FAR, h + 2 * FAR);
  const image = art.image(id);
  if (!image) return;
  // everything overlaps the picture by a pixel: at a fractional scale, edges that only touch show a dark line
  for (const mirrorAt of [2 * x + 1, 2 * (x + w) - 1]) {
    ctx.save();
    ctx.translate(mirrorAt, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(image, x, y, w, h);
    ctx.restore();
  }
  ctx.drawImage(image, x, y, w, h);
  // the mirror images repeat the fortress and the tent, so they sink into the dark in steps
  for (let i = 0; i < SIDE_STEPS; i++) {
    const left = ((i + 1) / SIDE_STEPS) * SIDE_DARK;
    const right = id === 'title_backdrop' ? Math.min(1, (i + 1) / TOWER_STEPS) : left;
    const to = i === SIDE_STEPS - 1 ? FAR : SIDE_STEP;
    ctx.fillStyle = `rgba(8,9,16,${right})`;
    ctx.fillRect(x + w + i * SIDE_STEP, y - FAR, to, h + 2 * FAR);
    ctx.fillStyle = `rgba(8,9,16,${left})`;
    ctx.fillRect(x - i * SIDE_STEP - to, y - FAR, to, h + 2 * FAR);
  }
  const fill = (rgb: string, alpha: number, top: number, height: number): void => {
    ctx.fillStyle = `rgba(${rgb},${alpha})`;
    ctx.fillRect(x - FAR, top, w + 2 * FAR, height);
  };
  const { sky, ground } = EDGES[id];
  fill(sky, 1, y - FAR, FAR + 1);
  fill(ground, 1, y + h - 1, FAR + 1);
  for (let i = 0; i < STEPS; i++) {
    const alpha = (STEPS - i) / STEPS;
    fill(sky, alpha, y + i * STEP, STEP);
    fill(ground, alpha, y + h - (i + 1) * STEP, STEP);
  }
}

/** Where a portal may open on the mountain at the left of the title painting, in the 480x400 menu space: the top
 *  and the ledges, clear of the buttons and the faces. */
export const PORTAL_SPOTS = [
  { x: 3, y: 141 }, { x: 22, y: 150 }, { x: 36, y: 173 }, { x: 46, y: 192 }, { x: 64, y: 194 }, { x: 6, y: 214 },
  { x: 48, y: 234 }, { x: 18, y: 262 }, { x: 72, y: 264 }, { x: 122, y: 262 }, { x: 156, y: 268 },
] as const;
/**
 * Where a meteor may come down. `behind` the mountain: it drops out of sight past the ridge, and the flash and the
 * smoke rise over the top. Otherwise it hits the open ground in front.
 */
export const IMPACTS = [
  { x: -4, y: 170, behind: true }, { x: 14, y: 176, behind: true }, { x: 58, y: 214, behind: true },
  { x: 126, y: 246, behind: true }, { x: 204, y: 270, behind: true }, { x: 284, y: 286, behind: true },
  { x: 108, y: 282, behind: false }, { x: 176, y: 278, behind: false }, { x: 250, y: 284, behind: false }, { x: 318, y: 280, behind: true },
] as const;
/** The top edge of the mountain and the mesas behind it, left to right, traced from the painting. */
const RIDGE = [
  [-80, 143], [-55, 150], [-42, 147], [-10, 153], [15, 158], [23, 194], [45, 198], [63, 196], [100, 202], [110, 230],
  [152, 232], [168, 255], [190, 252], [230, 250], [250, 267], [285, 272], [330, 262], [480, 262],
] as const;
/** The outline of the base and its mast, traced from the painting. Nothing that falls passes in front of it. */
const BASE = [
  [282, 288], [297, 247], [328, 248], [329, 255], [364, 255], [375, 236], [411, 235], [416, 255], [420, 238], [429, 238],
  [429, 220], [434, 208], [452, 202], [467, 202], [468, 124], [473, 124], [479, 202], [490, 202], [510, 208], [518, 220],
  [518, 248], [534, 248], [540, 234], [FAR, 234], [FAR, 288],
] as const;

/** One round: a portal opens, stays, and vanishes; then a meteor comes down and its smoke drifts off; then quiet. */
const ROUND = 18000;
const OPEN_FADE = 600;
const CLOSE_AT = 6000;
const CLOSE_FADE = 1200;
const METEOR_AT = 9000;
const METEOR_FLIGHT = 1400;
const IMPACT_FLASH = 900;
const SMOKE_MS = 5500;
const PUFFS = 12;
/** The first portal opens a few seconds after the screen opens. */
const PHASE = 15000;
/** Differs from one visit to the next, so the places do too. */
const VISIT = Math.floor(Math.random() * 10000);

/** The middle of the dark eye in the portal sprite. */
const EYE = { x: 15, y: 17 };

/** A '#rrggbb' colour a quarter of the way to the painting's dusk. */
const dusk = (colour: string): string => {
  const mix = [125, 70, 75].map((tone, i) => Math.round(parseInt(colour.slice(1 + 2 * i, 3 + 2 * i), 16) * 0.75 + tone * 0.25));
  return `rgb(${mix.join(',')})`;
};

/** A number from 0 up to 1 that looks random and is always the same for the same pair. */
const roll = (n: number, salt: number): number => {
  const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** True while the portal opens or closes, a meteor flies or its smoke drifts: the title then needs a frame every tick. */
export function arrivalActive(now: number): boolean {
  const t = (now + PHASE) % ROUND;
  return t < OPEN_FADE || (t >= CLOSE_AT && t < CLOSE_AT + CLOSE_FADE) || (t >= METEOR_AT && t < METEOR_AT + METEOR_FLIGHT + SMOKE_MS);
}

/** Keeps what follows above the ridge, so it passes behind the mountain. */
function clipToSky(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(-FAR, -FAR);
  ctx.lineTo(FAR, -FAR);
  ctx.lineTo(FAR, RIDGE[RIDGE.length - 1][1]);
  for (let i = RIDGE.length - 1; i >= 0; i--) ctx.lineTo(RIDGE[i][0], RIDGE[i][1]);
  ctx.lineTo(-FAR, RIDGE[0][1]);
  ctx.closePath();
  ctx.clip();
}

/** Keeps what follows off the base, so it passes behind the building. */
function clipOffBase(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.rect(-FAR, -FAR, 3 * FAR, 3 * FAR);
  BASE.forEach(([bx, by], i) => (i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by)));
  ctx.closePath();
  ctx.clip('evenodd');
}

/** A round puff made of two crossed rectangles. */
function puff(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const inner = Math.max(1, Math.round(r * 0.6));
  ctx.fillRect(x - r, y - inner, 2 * r, 2 * inner);
  ctx.fillRect(x - inner, y - r, 2 * inner, 2 * r);
}

/**
 * The meteor, its flash and the smoke after it. Without `motion` there is only a still column of smoke that fades
 * in and out.
 */
function drawImpact(ctx: CanvasRenderingContext2D, since: number, round: number, visit: number, motion: boolean): void {
  if (since < 0 || since >= METEOR_FLIGHT + SMOKE_MS) return;
  const hit = IMPACTS[Math.floor(roll(round + visit, 2) * IMPACTS.length)];
  const after = since - METEOR_FLIGHT;
  ctx.save();
  clipOffBase(ctx);
  if (hit.behind) clipToSky(ctx);
  if (motion && after < 0) { // a bright head and a trail that fades
    const p = since / METEOR_FLIGHT;
    const from = { x: 180 + Math.round(roll(round + visit, 3) * 290), y: -6 };
    for (let i = 0; i < 26; i++) {
      const q = Math.max(0, p - i * 0.007);
      ctx.fillStyle = i < 2 ? '#ffffff' : `rgba(255,${200 - i * 6},90,${1 - i / 26})`;
      const size = i < 3 ? 4 : i < 12 ? 3 : 2;
      ctx.fillRect(Math.round(from.x + (hit.x - from.x) * q), Math.round(from.y + (hit.y - from.y) * q), size, size);
    }
  }
  if (motion && after >= 0 && after < IMPACT_FLASH) { // the light of the blow; from behind it glows higher, over the ridge
    const flash = 1 - after / IMPACT_FLASH;
    const r = Math.round(8 + 26 * (1 - flash));
    const up = hit.behind ? 3 : 1;
    ctx.fillStyle = `rgba(255,200,140,${0.35 * flash})`;
    puff(ctx, hit.x, hit.y - (hit.behind ? 14 : 0), r);
    ctx.fillStyle = `rgba(255,245,225,${0.7 * flash})`;
    ctx.fillRect(hit.x - 4, hit.y - 3 * up, 8, 4 * up);
  }
  if (after >= 0) {
    for (let i = 0; i < PUFFS; i++) {
      // each puff leaves a little after the last, climbs, drifts on the wind, swells and thins out
      const age = motion ? (after - i * 180) / (SMOKE_MS - PUFFS * 180) : i / PUFFS;
      if (age < 0 || age >= 1) continue;
      const fadeAll = motion ? 1 : Math.min(1, after / 800, (SMOKE_MS - after) / 1500);
      const grey = 120 + Math.round(60 * age); // pale enough to read against the dusk
      ctx.fillStyle = `rgba(${grey},${grey - 8},${grey - 12},${0.85 * (1 - age) ** 0.6 * fadeAll})`;
      puff(ctx, Math.round(hit.x + 26 * age * age + 4 * Math.sin(i * 2.4)), Math.round(hit.y - (hit.behind ? 95 : 75) * age), Math.round(3 + 7 * age));
    }
  }
  ctx.restore();
}

/** The two lamps on the mast, and the way the painted beam of each points (radians, 0 is right, down is positive). */
const LAMPS = [{ x: 467, y: 177, aim: 2.45 }, { x: 481, y: 177, aim: 0.55 }] as const;
const BEAM = 130;

/**
 * Searchlights from the mast, sweeping slowly about the painted beams. Without `motion` they hold still and only
 * brighten and dim.
 */
function drawFloodlights(ctx: CanvasRenderingContext2D, now: number, motion: boolean): void {
  ctx.save();
  clipOffBase(ctx); // the dome stands in front of a beam that swings low
  LAMPS.forEach((lamp, i) => {
    const aim = lamp.aim + (motion ? 0.6 * Math.sin(now / (1900 + 500 * i) + 2 * i) : 0);
    const bright = motion ? 1 : 0.6 + 0.6 * Math.sin(now / 1300 + 2 * i);
    ctx.fillStyle = `rgba(255,215,150,${0.12 * bright})`;
    for (const [length, spread] of [[BEAM, 0.11], [0.7 * BEAM, 0.08], [0.4 * BEAM, 0.05]]) { // brighter near the lamp
      ctx.beginPath();
      ctx.moveTo(lamp.x, lamp.y);
      ctx.lineTo(lamp.x + length * Math.cos(aim - spread), lamp.y + length * Math.sin(aim - spread));
      ctx.lineTo(lamp.x + length * Math.cos(aim + spread), lamp.y + length * Math.sin(aim + spread));
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();
}

/** The painted warning lights on the mast: two red pairs, and the amber one at the tip. */
const BEACONS = [
  { x: 469, y: 144, rgb: '255,60,50' }, { x: 478, y: 144, rgb: '255,60,50' },
  { x: 469, y: 164, rgb: '255,60,50' }, { x: 478, y: 164, rgb: '255,60,50' },
  { x: 473, y: 123, rgb: '255,160,80' },
] as const;
const BLINK = 400;

/** Each mast light blinks on its own, at random: lit it flares, unlit its painted glow is shaded out. */
function drawBeacons(ctx: CanvasRenderingContext2D, now: number): void {
  for (const [i, light] of BEACONS.entries()) {
    const lit = roll(Math.floor(now / BLINK), 10 + i) < 0.5;
    for (const [radius, alpha] of lit ? [[5, 0.25], [2, 0.9]] : [[4, 0.8]]) {
      ctx.fillStyle = `rgba(${lit ? light.rgb : '60,30,34'},${alpha})`;
      ctx.beginPath();
      ctx.arc(light.x, light.y, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}

/**
 * A hint of what the missions hold: the portal opens somewhere on the mountain, turns and vanishes; then a
 * meteor streaks in and comes down behind the mountain or out on the plain, and smoke rises where it fell. The places
 * change every round. Without `motion` (reduced motion) there is no meteor and no flash: portal and smoke fade.
 */
export function drawArrival(ctx: CanvasRenderingContext2D, now: number, motion = true, visit = VISIT): void {
  const t = (now + PHASE) % ROUND;
  const round = Math.floor((now + PHASE) / ROUND);
  const { x, y } = PORTAL_SPOTS[Math.floor(roll(round + visit, 1) * PORTAL_SPOTS.length)];
  const alpha = Math.min(1, Math.max(0, t / OPEN_FADE)) * Math.min(1, Math.max(0, (CLOSE_AT + CLOSE_FADE - t) / CLOSE_FADE));
  drawFloodlights(ctx, now, motion);
  drawBeacons(ctx, now);
  drawImpact(ctx, t - METEOR_AT, round, visit, motion);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  // the battlefield portal, weathered to sit in the painting: its splashes trimmed off, its colours pulled toward the
  // dusk, a soft rim, the rock showing through, and a faint light around it
  const glow = ctx.createRadialGradient(x, y, 3, x, y, 22);
  glow.addColorStop(0, 'rgba(200,100,170,0.28)');
  glow.addColorStop(1, 'rgba(200,100,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 22, y - 22, 44, 44);
  const art = creatureFigure('portal', 's', 'stand', Math.floor(now / SPAWNER_FRAME_MS))!;
  art.pixels.forEach((colour, k) => {
    if (!colour) return;
    const dx = (k % art.width) - EYE.x;
    const dy = Math.floor(k / art.width) - EYE.y;
    const out = Math.hypot(dx, dy);
    if (out > 11.5) return;
    ctx.globalAlpha = alpha * (out > 9 ? 0.3 : 0.62);
    ctx.fillStyle = dusk(colour);
    ctx.fillRect(x + dx, y + dy, 1, 1);
  });
  ctx.restore();
}

/** The shade over a painting behind a screen of rows, so the rows stay readable. */
export const BACKDROP_DIM = 'rgba(0,0,0,0.6)';

/** A painting behind a screen of rows (equipment, base buildings), darkened by `BACKDROP_DIM`. */
export function drawShadedBackdrop(ctx: CanvasRenderingContext2D, art: Art<TitleArtId>, id: TitleArtId): void {
  drawBackdrop(ctx, art, id);
  ctx.fillStyle = BACKDROP_DIM;
  ctx.fillRect(-FAR, -FAR, VIEW.width + 2 * FAR, VIEW.height + 2 * FAR);
}

/** The four mercenaries the story is about, framed, each with a name. */
export function drawFaces(
  ctx: CanvasRenderingContext2D, face: (name: string) => CanvasImageSource | null = (name) => faceImage(name, false),
): void {
  const { x, y, size, step } = FACE_ROW;
  ORIGINALS.forEach((name, i) => {
    const fx = x + i * step;
    ctx.fillStyle = BEHIND;
    ctx.fillRect(fx - 1, y - 1, size + 2, size + 2);
    const image = face(name);
    if (image) ctx.drawImage(image, fx, y, size, size);
    ctx.fillStyle = 'rgba(8,9,16,0.8)';
    ctx.fillRect(fx - 1, y + size + 2, size + 2, 11);
    drawText(ctx, name.toUpperCase(), fx + size / 2, y + size + 5, UI.text, 'center');
  });
}
