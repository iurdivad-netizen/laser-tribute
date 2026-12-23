import { HOLD_TURNS } from '../core/objectives';
import { NO_ART, type PlanetArt } from '../art/planetimages';
import { CAPITAL_REGION, REGIONS, START_REGION, type RegionGoal, type Reward } from '../core/world/planet';
import { bonusFor, bonusText } from '../core/world/bonus';
import { COMMANDER, officerFor } from '../core/world/commander';
import { RECIPES } from '../core/gen';
import { DAYS, DIFFICULTIES } from '../core/world/difficulty';
import {
  attackersOf, canAttack, canVisit, capitalOpen, regionsHeld, type Holder, type World,
} from '../core/world/world';
import { VIEW } from '../render/layout';
import { UI, drawButton, drawFrame, type Rect } from '../ui/frame';
import { clipText, drawText } from '../ui/text';
import { FOOTPRINT, VIEW_PICTURE, regionLook, regionViews } from './planetart';
import { wrapText } from './scene';

/** How far down the side panel the picture of the picked region starts: under its text, above the notice. */
export const VIEW_TOP = 114;

/** Where things are on the planet screen, in the 480x400 menu space. Region positions are relative to `map`. */
export const PLANET = {
  map: { x: 6, y: 22, w: 330, h: 372 },
  panel: { x: 342, y: 22, w: 132, h: 372 },
  base: { x: 350, y: 258, w: 116, h: 24 },
  act: { x: 350, y: 290, w: 116, h: 28 },
  abandon: { x: 350, y: 326, w: 116, h: 22 },
  back: { x: 350, y: 358, w: 116, h: 22 },
  /** The answers to a counterattack, on a card over the map. */
  defend: { x: 81, y: 200, w: 180, h: 24 },
  leave: { x: 81, y: 236, w: 180, h: 24 },
} as const satisfies Record<string, Rect>;

/** BACK on the story equipment screen: returns to the planet without fighting. Menu space; clear of the equipment rows. */
export const STORY_EQUIPMENT_BACK = { x: 20, y: 330, w: 80, h: 30 } as const satisfies Rect;

export const storyEquipmentBackHit = (px: number, py: number, slop = 0): boolean =>
  inside(STORY_EQUIPMENT_BACK, px, py, slop);

export interface PlanetView {
  world: World;
  selected: number | null;
  /** The first press of ABANDON happened; a second one ends the story. */
  armedAbandon: boolean;
  /** A line of news (loot found, an ally gained); empty for none. */
  notice: string;
}

export type PlanetHit = { kind: 'region'; id: number } | { kind: 'act' } | { kind: 'base' } | { kind: 'abandon' } | { kind: 'back' } | { kind: 'defend' } | { kind: 'leave' };

const REGION_HIT = 10;
/** The landing ship (24 px) and the citadel (32 px) are bigger, so their reach is half their art. */
const START_HIT = 12;
const CAPITAL_HIT = 16;

const inside = (b: Rect, px: number, py: number, slop: number): boolean =>
  px >= b.x - slop && px < b.x + b.w + slop && py >= b.y - slop && py < b.y + b.h + slop;

/** What a menu-space point is on: the nearest region within reach, or a button. The slop widens everything for a finger. */
export function planetHit(px: number, py: number, slop = 0, assault = false): PlanetHit | null {
  if (assault) { // an attack must be answered first; only the base (to kit out) and the way back to the title stay open
    if (inside(PLANET.base, px, py, slop)) return { kind: 'base' };
    if (inside(PLANET.defend, px, py, slop)) return { kind: 'defend' };
    if (inside(PLANET.leave, px, py, slop)) return { kind: 'leave' };
    return inside(PLANET.back, px, py, slop) ? { kind: 'back' } : null;
  }
  let best: number | null = null;
  let bestDist = Infinity;
  for (const r of REGIONS) {
    const d = Math.hypot(px - (PLANET.map.x + r.x), py - (PLANET.map.y + r.y));
    const reach = (r.id === CAPITAL_REGION ? CAPITAL_HIT : r.id === START_REGION ? START_HIT : REGION_HIT) + slop;
    if (d <= reach && d <= bestDist) { best = r.id; bestDist = d; }
  }
  if (best !== null) return { kind: 'region', id: best };
  if (inside(PLANET.act, px, py, slop)) return { kind: 'act' };
  if (inside(PLANET.base, px, py, slop)) return { kind: 'base' };
  if (inside(PLANET.abandon, px, py, slop)) return { kind: 'abandon' };
  if (inside(PLANET.back, px, py, slop)) return { kind: 'back' };
  return null;
}

/** The action button's label for the selected region, or null when nothing can be done there. */
export function actLabel(v: PlanetView): string | null {
  const id = v.selected;
  if (id === null) return null;
  if (canAttack(v.world, id)) return 'ATTACK';
  if (canVisit(v.world, id)) return 'VISIT';
  if (id === CAPITAL_REGION && v.world.regions[id].holder === 'enemy' && !capitalOpen(v.world)) return 'LOCKED';
  return null;
}

const HOLDER_COLOUR: Record<Holder, string> = {
  enemy: UI.red, player: UI.green, allied: UI.blue, neutral: UI.accent, wild: UI.dim,
};
const HOLDER_TEXT: Record<Holder, string> = {
  enemy: 'ENEMY-HELD', player: 'YOURS', allied: 'ALLIED', neutral: 'NEUTRAL SETTLEMENT', wild: 'WILDERNESS',
};

const REWARD_TEXT: Record<Reward, string> = {
  income: 'INCOME +3 CR A DAY', market: 'MARKET 3% CHEAPER', clinic: 'CLINIC +2 HP A DAY', works: 'LAB WORK 10% OFF',
};

const GOAL_TEXT: Record<RegionGoal, string> = { officer: 'GOAL: KILL OFFICER', sabotage: 'GOAL: SABOTAGE', rescue: 'GOAL: RESCUE' };

/** A few stable specks so the plain map backdrop does not look empty; placeholder art until project 3. */
function drawBackdrop(ctx: CanvasRenderingContext2D): void {
  const m = PLANET.map;
  ctx.fillStyle = '#0d1824';
  ctx.fillRect(m.x, m.y, m.w, m.h);
  ctx.fillStyle = '#13243a';
  for (let i = 0; i < 70; i++) {
    const x = m.x + 4 + ((i * 97 + 13) % (m.w - 8));
    const y = m.y + 4 + ((i * 53 + 29) % (m.h - 8));
    ctx.fillRect(x, y, 2, 1);
  }
}

const rgba = (hex: string, alpha: number): string =>
  `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${alpha})`;

const glowStops = new Map<string, [string, string]>();
/** The two colour stops of an owner's glow, built once per colour. */
function stopsFor(tint: string): [string, string] {
  let stops = glowStops.get(tint);
  if (!stops) {
    stops = [rgba(tint, 0.45), rgba(tint, 0)];
    glowStops.set(tint, stops);
  }
  return stops;
}

export function drawPlanet(ctx: CanvasRenderingContext2D, v: PlanetView, art: PlanetArt = NO_ART): void {
  ctx.fillStyle = UI.black;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = v.world;
  drawText(ctx, `STORY: ${DIFFICULTIES[w.difficulty].name}`, 8, 8, UI.accent, 'left');
  const backdrop = art.image('backdrop');
  drawFrame(ctx, PLANET.map.x - 2, PLANET.map.y - 2, PLANET.map.w + 4, PLANET.map.h + 4, 'inset');
  const m = PLANET.map;
  const pos = (id: number) => ({ x: m.x + REGIONS[id].x, y: m.y + REGIONS[id].y });
  const looks = REGIONS.map((r) => regionLook(w, r.id));

  // everything painted stays inside the map, whatever sticks out of it (the citadel, the edge places)
  ctx.save();
  ctx.beginPath();
  ctx.rect(m.x, m.y, m.w, m.h);
  ctx.clip();
  const reach: number[] = [];
  try {
    if (backdrop) ctx.drawImage(backdrop, m.x, m.y, m.w, m.h);
    else drawBackdrop(ctx);
    for (const r of REGIONS) {
      const stamp = looks[r.id].stamp;
      const image = stamp ? art.image(`stamp_${stamp}`) : null;
      if (!image) continue;
      const p = pos(r.id);
      ctx.drawImage(image, p.x - 24, p.y - 24, 48, 48);
    }
    // the owner's colour as a soft glow behind each painted emblem, so ownership reads on any ground
    for (const r of REGIONS) {
      if (r.kind === 'wild' || !art.image(looks[r.id].emblem)) continue;
      const p = pos(r.id);
      const radius = r.id === CAPITAL_REGION ? 28 : 22;
      const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, radius);
      const [inner, outer] = stopsFor(looks[r.id].tint);
      glow.addColorStop(0, inner);
      glow.addColorStop(1, outer);
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
    }
    for (const r of REGIONS) {
      for (const l of r.links) {
        if (l < r.id) continue;
        const a = pos(r.id);
        const b = pos(l);
        const friendly = ['player', 'allied'].includes(w.regions[r.id].holder) && ['player', 'allied'].includes(w.regions[l].holder);
        ctx.strokeStyle = friendly ? UI.green : UI.hint;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    for (const r of REGIONS) {
      const p = pos(r.id);
      const look = looks[r.id];
      const image = art.image(look.emblem);
      if (image) {
        const f = FOOTPRINT[look.emblem];
        ctx.drawImage(image, p.x - f / 2, p.y - f / 2, f, f);
        reach[r.id] = f;
      } else {
        const size = r.id === CAPITAL_REGION ? 13 : 9;
        ctx.fillStyle = UI.black;
        ctx.fillRect(p.x - size / 2 - 1, p.y - size / 2 - 1, size + 2, size + 2);
        ctx.fillStyle = HOLDER_COLOUR[w.regions[r.id].holder];
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
        reach[r.id] = size;
      }
    }
  } finally {
    ctx.restore();
  }
  if (v.selected !== null) {
    const p = pos(v.selected);
    const size = reach[v.selected];
    ctx.strokeStyle = UI.text;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x - size / 2 - 3, p.y - size / 2 - 3, size + 6, size + 6);
  }

  const P = PLANET.panel;
  drawFrame(ctx, P.x, P.y, P.w, P.h, 'raised');
  const col = P.x + 8;
  const maxPx = P.w - 14;
  drawText(ctx, `DAY ${w.day}`, col, P.y + 10, UI.text, 'left');
  drawText(ctx, `HELD ${regionsHeld(w)}   ${w.credits} CR`, col, P.y + 22, UI.dim, 'left');
  const sel = v.selected;
  if (sel !== null) {
    const r = REGIONS[sel];
    const s = w.regions[sel];
    drawText(ctx, clipText(r.name.toUpperCase(), maxPx), col, P.y + 44, UI.accent, 'left');
    drawText(ctx, clipText(HOLDER_TEXT[s.holder], maxPx), col, P.y + 56, HOLDER_COLOUR[s.holder], 'left');
    if (s.holder === 'enemy' || r.kind === 'start') {
      drawText(ctx, `${s.garrison} ENEMIES`, col, P.y + 68, UI.text, 'left');
      drawText(ctx, clipText(`MAP: ${RECIPES[r.type].name.toUpperCase()}`, maxPx), col, P.y + 78, UI.dim, 'left');
    }
    if (r.reward) drawText(ctx, clipText(REWARD_TEXT[r.reward], maxPx), col, P.y + 89, UI.green, 'left');
    const officer = officerFor(w, sel);
    if (r.objective && s.holder === 'enemy') drawText(ctx, officer ? `GOAL: KILL ${officer.name.toUpperCase()}` : GOAL_TEXT[r.objective], col, P.y + 100, UI.accent, 'left');
    if (sel === CAPITAL_REGION && s.holder === 'enemy' && !capitalOpen(w)) {
      drawText(ctx, '2 GATES, 8 HELD', col, P.y + 100, UI.hint, 'left');
    }
    const label = actLabel(v);
    if (label === 'ATTACK' && !v.notice) {
      drawText(ctx, sel === CAPITAL_REGION ? `HELD BY ${COMMANDER.toUpperCase()}` : bonusText(bonusFor(r)), col, P.y + 210, UI.accent, 'left');
      drawText(ctx, `${DAYS.attack} DAYS`, col, P.y + 222, UI.dim, 'left');
    }
    if (label === 'VISIT') drawText(ctx, `${DAYS.visit} DAYS`, col, P.y + 100, UI.dim, 'left');
    const picture = regionViews(w, sel).map((id) => art.image(id)).find((img) => img) ?? null;
    // a notice longer than three rows reaches up into the picture's place, so it wins
    const noticeRows = v.notice ? wrapText(v.notice.toUpperCase(), maxPx).length : 0;
    if (picture && noticeRows <= 3) {
      const at = { x: P.x + 8, y: P.y + VIEW_TOP };
      drawFrame(ctx, at.x - 2, at.y - 2, VIEW_PICTURE.w + 4, VIEW_PICTURE.h + 4, 'inset');
      ctx.drawImage(picture, at.x, at.y, VIEW_PICTURE.w, VIEW_PICTURE.h);
    }
  } else {
    drawText(ctx, 'PICK A REGION', col, P.y + 44, UI.hint, 'left');
  }
  if (v.notice) {
    // wrapped upwards from just above the buttons: the panel is too narrow for one line
    const rows = wrapText(v.notice.toUpperCase(), maxPx);
    rows.forEach((row, i) => drawText(ctx, clipText(row, maxPx), col, P.y + 226 - (rows.length - 1 - i) * 11, UI.accent, 'left'));
  }
  const label = actLabel(v);
  const open = !w.assault;
  drawButton(ctx, PLANET.base, 'BASE', 'raised');
  drawButton(ctx, PLANET.act, label ?? 'NO ACTION', open && (label === 'ATTACK' || label === 'VISIT') ? 'raised' : 'disabled');
  if (v.armedAbandon) {
    drawFrame(ctx, PLANET.abandon.x, PLANET.abandon.y, PLANET.abandon.w, PLANET.abandon.h, 'raised');
    drawText(ctx, 'ERASE? PRESS AGAIN', PLANET.abandon.x + PLANET.abandon.w / 2, PLANET.abandon.y + 8, UI.red, 'center');
  } else {
    drawButton(ctx, PLANET.abandon, 'ABANDON', open ? 'raised' : 'disabled');
  }
  drawButton(ctx, PLANET.back, 'BACK', 'raised');
  if (w.assault) {
    const r = REGIONS[w.assault.region];
    drawFrame(ctx, 61, 132, 220, 140, 'raised');
    drawText(ctx, 'THE ENEMY ATTACKS', 171, 146, UI.red, 'center');
    drawText(ctx, r.name.toUpperCase(), 171, 162, UI.accent, 'center');
    drawText(ctx, `${attackersOf(w, r.id)} ENEMIES, HOLD ${HOLD_TURNS} TURNS`, 171, 178, UI.text, 'center');
    drawButton(ctx, PLANET.defend, 'DEFEND', 'raised');
    drawButton(ctx, PLANET.leave, 'LEAVE IT TO THE GARRISON', 'raised');
  }
}
