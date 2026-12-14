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
