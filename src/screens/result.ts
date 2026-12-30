import { isSquad } from '../core/factions';
import { NO_ART, type Art } from '../art/planetimages';
import type { MissionResult } from '../core/result';
import type { Unit } from '../core/types';
import { describeStash } from '../core/stash';
import type { Settlement } from '../core/world/armory';
import { ADVANCE } from '../ui/font';
import { UI, drawButton, drawFrame } from '../ui/frame';
import { clipText, drawText } from '../ui/text';
import { wrapText } from './scene';
import { faceImage } from './faces';
import { drawShadedBackdrop, FAR, type TitleArtId } from './titleart';

export interface ResultView {
  result: MissionResult;
  missionName: string;
  fallen: string[];
  /** Budget for the next mission, null when the campaign is over, absent in the story, which has none. */
  nextBudget?: number | null;
  /** What the squad recovered from the dead enemies, e.g. '2 rifles, 1 clip'; empty when nothing. */
  loot: string;
  /** 'Name (Rank)' for each soldier promoted by this mission. */
  promoted: string[];
  /** The story's pay, sales and losses, at most three lines (see gearLines). */
  gear?: string[];
  /** The soldiers who went; with them a won mission shows the squad debrief instead of the card. */
  squad?: DebriefSoldier[];
  /** A lost story attack, with the story still going: the card advises rebuilding before the next one. */
  lostAttack?: boolean;
}

export interface DebriefSoldier {
  name: string;
  alive: boolean;
  /** Came back with less than full health: the face wears a bandage. */
  hurt: boolean;
  kills: number;
  /** The new rank when this mission promoted them. */
  rank?: string;
}

/** The mission's soldiers in squad order; `promoted` holds 'Name (Rank)' lines. */
export function debriefSoldiers(units: Unit[], promoted: string[]): DebriefSoldier[] {
  return units.filter(isSquad).slice(0, 4).map((u) => {
    const line = promoted.find((p) => p.startsWith(`${u.name} (`));
    return { name: u.name, alive: u.alive, hurt: u.alive && u.hp < u.maxHp, kills: u.kills, rank: line?.slice(u.name.length + 2, -1) };
  });
}

export const RESULT = {
  card: { x: 110, y: 50, w: 260, h: 222 },
  again: { x: 186, y: 234, w: 108, h: 26 },
  gear: { x: 110, y: 276, w: 260, h: 44 },
} as const;

const GEAR_ROOM = RESULT.gear.w - 16;

/** The story's extra result lines: the pay, what did not fit and was sold, and what a defeat cost. */
export function gearLines(g: Settlement, pay: number, bonus?: { met: boolean; pay: number }, freed = ''): string[] {
  const sold = describeStash(g.sold);
  const lost = describeStash(g.lost);
  const lines = [
    pay > 0 ? `Mission pay ${pay}${bonus ? (bonus.met ? ` + bonus ${bonus.pay}` : ', bonus missed') : ''}` : '',
    freed,
    sold ? `Sold: ${sold} (+${g.saleCredits})` : '',
    lost ? `Lost: ${lost}` : '',
  ].filter(Boolean).flatMap((line) => wrapText(line, GEAR_ROOM));
  return lines.length <= 3 ? lines : [...lines.slice(0, 2), clipText(lines.slice(2).join(' '), GEAR_ROOM)];
}

/** One line per promotion, at most four, so no name is cut off. */
export function promotionLines(promoted: string[]): string[] {
  return promoted.slice(0, 4).map((p) => `Promoted: ${p}`);
}

export function resultHit(px: number, py: number, slop = 0): 'again' | null {
  const b = RESULT.again;
  return px >= b.x - slop && px < b.x + b.w + slop && py >= b.y - slop && py < b.y + b.h + slop ? 'again' : null;
}

export function drawResult(ctx: CanvasRenderingContext2D, v: ResultView, art: Art<TitleArtId> = NO_ART): void {
  const r = v.result;
  if (r.won && v.squad) {
    drawDebrief(ctx, v, v.squad, art);
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(-FAR, -FAR, FAR * 2, FAR * 2); // past the menu's edges: a window of another shape shows more

  const c = RESULT.card;
  drawFrame(ctx, c.x, c.y, c.w, c.h, 'raised');
  drawFrame(ctx, c.x + 8, c.y + 8, c.w - 16, 28, 'inset');
  drawText(ctx, r.won ? 'MISSION COMPLETE' : 'MISSION FAILED', c.x + c.w / 2, c.y + 12, r.won ? UI.green : UI.red, 'center');
  drawText(ctx, v.missionName, c.x + c.w / 2, c.y + 24, UI.dim, 'center');

  const x = c.x + 30;
  const room = c.w - 30 - 8; // 222 px of card to the right of the text start
  drawText(ctx, `Survivors     ${r.survivors} of ${r.squadSize}`, x, c.y + 52, UI.text);
  drawText(ctx, `Enemies down  ${r.enemiesKilled} of ${r.enemyCount}`, x, c.y + 68, UI.text);
  drawText(ctx, `Turns taken   ${r.turns}`, x, c.y + 84, UI.text);
  const fallen = v.fallen.length > 0 ? v.fallen.join(', ') : 'none';
  drawText(ctx, `Fallen: ${clipText(fallen, room - 'Fallen: '.length * ADVANCE)}`, x, c.y + 100, UI.text);
  if (v.nextBudget !== undefined) {
    drawText(ctx, v.nextBudget === null ? 'The campaign is over' : `Next mission budget: ${v.nextBudget}`, x, c.y + 116, UI.accent);
  }
  if (v.lostAttack) drawText(ctx, 'Rest and rebuild, then attack again', x, c.y + 116, UI.accent);
  if (v.loot) drawText(ctx, clipText(`Loot: ${v.loot}`, room), x, c.y + 128, UI.accent);
  const promoTop = v.loot ? c.y + 140 : c.y + 128;
  promotionLines(v.promoted).forEach((line, i) => {
    drawText(ctx, clipText(line, room), x, promoTop + i * 10, UI.green);
  });

  drawFooter(ctx, v);
}

/** The story's pay box and the Continue button, under either result. */
function drawFooter(ctx: CanvasRenderingContext2D, v: ResultView): void {
  if (v.gear?.length) {
    const g = RESULT.gear;
    drawFrame(ctx, g.x, g.y, g.w, g.h, 'raised');
    v.gear.forEach((line, i) => drawText(ctx, clipText(line, GEAR_ROOM), g.x + 8, g.y + 6 + i * 12, UI.text));
  }

  const b = RESULT.again;
  drawButton(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, 'CONTINUE (Enter)', 'raised');
}

const DEBRIEF = { x: 60, y: 30, w: 360, h: 236, column: 88 } as const;

const FACE = 64;

/** A soldier's painted face, its middle at `cx`; a fallen soldier's is darkened. */
function drawFace(ctx: CanvasRenderingContext2D, s: DebriefSoldier, cx: number, top: number): void {
  const face = faceImage(s.name, false, undefined, s.hurt);
  if (!face) return;
  ctx.drawImage(face, cx - FACE / 2, top, FACE, FACE);
  if (s.alive) return;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(cx - FACE / 2, top, FACE, FACE);
}

/** The won mission: the squad in a row, the fallen greyed, then what the mission brought. */
function drawDebrief(ctx: CanvasRenderingContext2D, v: ResultView, squad: DebriefSoldier[], art: Art<TitleArtId>): void {
  const r = v.result;
  drawShadedBackdrop(ctx, art, 'story_victory');

  const c = DEBRIEF;
  const middle = c.x + c.w / 2;
  drawFrame(ctx, c.x, c.y, c.w, c.h, 'raised');
  drawFrame(ctx, c.x + 8, c.y + 8, c.w - 16, 28, 'inset');
  drawText(ctx, 'MISSION COMPLETE', middle, c.y + 12, UI.green, 'center');
  drawText(ctx, v.missionName, middle, c.y + 24, UI.dim, 'center');

  squad.forEach((s, i) => {
    const cx = middle + (i - (squad.length - 1) / 2) * c.column;
    const line = (text: string, y: number, colour: string): void =>
      drawText(ctx, clipText(text, c.column - 4), cx, y, colour, 'center');
    drawFace(ctx, s, cx, c.y + 44);
    line(s.name, c.y + 114, s.alive ? UI.text : UI.dim);
    line(`${s.kills} ${s.kills === 1 ? 'kill' : 'kills'}`, c.y + 126, UI.dim);
    if (!s.alive) line('FALLEN', c.y + 138, UI.red);
    else if (s.rank) {
      line('PROMOTED', c.y + 138, UI.green);
      line(s.rank, c.y + 148, UI.green);
    }
  });

  const room = c.w - 16;
  const summary = (text: string, y: number, colour: string): void => drawText(ctx, clipText(text, room), middle, y, colour, 'center');
  summary(`Enemies down ${r.enemiesKilled} of ${r.enemyCount}   Turns ${r.turns}`, c.y + 164, UI.text);
  if (v.loot) summary(`Loot: ${v.loot}`, c.y + 176, UI.accent);
  if (v.nextBudget !== undefined) {
    summary(v.nextBudget === null ? 'The campaign is over' : `Next mission budget: ${v.nextBudget}`, c.y + 188, UI.accent);
  }
  drawFooter(ctx, v);
}
