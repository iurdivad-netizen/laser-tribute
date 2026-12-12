import type { MissionResult } from '../core/result';
import { describeStash } from '../core/stash';
import type { Settlement } from '../core/world/armory';
import { VIEW } from '../render/layout';
import { ADVANCE } from '../ui/font';
import { UI, drawButton, drawFrame } from '../ui/frame';
import { clipText, drawText } from '../ui/text';
import { wrapText } from './scene';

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
}

export const RESULT = {
  card: { x: 110, y: 50, w: 260, h: 222 },
  again: { x: 186, y: 234, w: 108, h: 26 },
  gear: { x: 110, y: 276, w: 260, h: 44 },
} as const;

const GEAR_ROOM = RESULT.gear.w - 16;

/** The story's extra result lines: the pay, what did not fit and was sold, and what a defeat cost. */
export function gearLines(g: Settlement, pay: number): string[] {
  const sold = describeStash(g.sold);
  const lost = describeStash(g.lost);
  const lines = [
    pay > 0 ? `Mission pay ${pay}` : '',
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

export function drawResult(ctx: CanvasRenderingContext2D, v: ResultView): void {
  const r = v.result;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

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
  if (v.loot) drawText(ctx, clipText(`Loot: ${v.loot}`, room), x, c.y + 128, UI.accent);
  const promoTop = v.loot ? c.y + 140 : c.y + 128;
  promotionLines(v.promoted).forEach((line, i) => {
    drawText(ctx, clipText(line, room), x, promoTop + i * 10, UI.green);
  });

  if (v.gear?.length) {
    const g = RESULT.gear;
    drawFrame(ctx, g.x, g.y, g.w, g.h, 'raised');
    v.gear.forEach((line, i) => drawText(ctx, clipText(line, GEAR_ROOM), g.x + 8, g.y + 6 + i * 12, UI.text));
  }

  const b = RESULT.again;
  drawButton(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, 'CONTINUE (Enter)', 'raised');
}
