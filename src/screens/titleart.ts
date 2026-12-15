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

/** Where a portal opens on the mountain at the left of the title painting, in the 480x400 menu space: each on a ledge. */
const PORTAL_SPOTS = [{ x: 3, y: 140 }, { x: 60, y: 192 }, { x: 37, y: 173 }] as const;
/** One round: a portal opens on a ledge, stays, and vanishes; then a meteor crashes on the next ledge; then quiet. */
const ROUND = 18000;
const OPEN_FADE = 600;
const CLOSE_AT = 6000;
const CLOSE_FADE = 1200;
const METEOR_AT = 9000;
const METEOR_FLIGHT = 1400;
const IMPACT_FLASH = 900;
/** The first portal opens a few seconds after the screen opens. */
const PHASE = 15000;

/** True while the portal opens or closes, a meteor flies or its flash fades: the title then needs a frame every tick. */
export function arrivalActive(now: number): boolean {
  const t = (now + PHASE) % ROUND;
  return t < OPEN_FADE || (t >= CLOSE_AT && t < CLOSE_AT + CLOSE_FADE) || (t >= METEOR_AT && t < METEOR_AT + METEOR_FLIGHT + IMPACT_FLASH);
}

/**
 * A hint of what the missions hold: a violet portal opens on the mountain at the left of the painting, glimmers and
 * vanishes; then a meteor streaks in from the top right and crashes on another ledge with a flash. The next round
 * starts elsewhere. Without `motion` (reduced motion) there is no meteor and no flash: the portal only fades in and out.
 */
export function drawArrival(ctx: CanvasRenderingContext2D, now: number, motion = true): void {
  const t = (now + PHASE) % ROUND;
  const round = Math.floor((now + PHASE) / ROUND);
  const { x, y } = PORTAL_SPOTS[round % PORTAL_SPOTS.length];
  const alpha = Math.min(1, Math.max(0, t / OPEN_FADE)) * Math.min(1, Math.max(0, (CLOSE_AT + CLOSE_FADE - t) / CLOSE_FADE));
  const hit = PORTAL_SPOTS[(round + 1) % PORTAL_SPOTS.length]; // the meteor crashes on the next ledge
  const since = t - METEOR_AT;
  const flash = motion && since >= METEOR_FLIGHT && since < METEOR_FLIGHT + IMPACT_FLASH ? 1 - (since - METEOR_FLIGHT) / IMPACT_FLASH : 0;
  if (motion && since >= 0 && since < METEOR_FLIGHT) { // the meteor: a bright head and a trail that fades
    const p = since / METEOR_FLIGHT;
    const from = { x: 430, y: -6 };
    const to = { x: hit.x + 10, y: hit.y + 6 };
    for (let i = 0; i < 26; i++) {
      const q = Math.max(0, p - i * 0.007);
      ctx.fillStyle = i < 2 ? '#ffffff' : `rgba(255,${200 - i * 6},90,${1 - i / 26})`;
      const size = i < 3 ? 4 : i < 12 ? 3 : 2;
      ctx.fillRect(Math.round(from.x + (to.x - from.x) * q), Math.round(from.y + (to.y - from.y) * q), size, size);
    }
  }
  if (flash > 0) { // light on the ground where it landed
    const r = Math.round(6 + 24 * (1 - flash));
    ctx.fillStyle = `rgba(255,200,140,${0.35 * flash})`;
    ctx.fillRect(hit.x + 10 - r, hit.y + 5, 2 * r, 3);
    ctx.fillRect(hit.x + 10 - r + 3, hit.y + 3, 2 * r - 6, 7);
    ctx.fillStyle = `rgba(255,245,225,${0.7 * flash})`;
    ctx.fillRect(hit.x + 10 - 4, hit.y + 3, 8, 7);
  }
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const pulse = 0.5 + 0.5 * Math.sin(now / 420);
  const half = (dy: number): number => Math.round(4.5 * Math.sqrt(Math.max(0, 1 - (dy / 7.5) ** 2)));
  for (let dy = -9; dy <= 9; dy++) { // the glow
    const w = 4 + 3 * Math.sqrt(Math.max(0, 1 - (dy / 9.5) ** 2));
    ctx.fillStyle = `rgba(150,80,255,${0.1 + 0.08 * pulse})`;
    ctx.fillRect(Math.round(x - w), y + dy, Math.round(2 * w), 1);
  }
  for (let dy = -7; dy <= 7; dy++) { // the ring around a dark core
    const w = half(dy);
    ctx.fillStyle = '#2a0f4d';
    ctx.fillRect(x - w, y + dy, 2 * w + 1, 1);
    ctx.fillStyle = pulse > 0.6 ? '#e2c4ff' : '#b46cff';
    ctx.fillRect(x - w, y + dy, 1, 1);
    ctx.fillRect(x + w, y + dy, 1, 1);
  }
  ctx.fillStyle = '#e2c4ff';
  ctx.fillRect(x - 2, y - 8, 5, 1);
  ctx.fillRect(x - 2, y + 8, 5, 1);
  for (let i = 0; i < 3; i++) { // sparks rising off it
    const rise = (now / 900 + i / 3) % 1;
    ctx.fillStyle = `rgba(226,196,255,${1 - rise})`;
    ctx.fillRect(x - 3 + i * 3 + Math.round(Math.sin(now / 300 + i * 2)), Math.round(y - 8 - rise * 12), 1, 1);
  }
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
