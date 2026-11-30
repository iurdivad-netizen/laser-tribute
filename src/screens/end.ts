import { NO_ART, type Art } from '../art/planetimages';
import type { Mode } from '../core/campaign';
import { ADVANCE } from '../ui/font';
import { UI, drawButton, drawFrame } from '../ui/frame';
import { clipText, drawText } from '../ui/text';
import { drawBackdrop, type TitleArtId } from './titleart';

export interface EndView {
  /** Which game just ended; the heading says so. Defaults to the campaign. */
  mode?: Mode;
  /** A story mode ending: the heading and the first count talk about the planet and its regions. */
  story?: boolean;
  won: boolean;
  missionsWon: number;
  missionCount: number;
  /** Kills by the roster and the fallen together. */
  totalKills: number;
  survivors: string[];
  fallen: string[];
}

export const END = {
  card: { x: 90, y: 30, w: 300, h: 260 },
  again: { x: 175, y: 240, w: 130, h: 26 },
} as const;

export function endHit(px: number, py: number, slop = 0): 'new' | null {
  const b = END.again;
  return px >= b.x - slop && px < b.x + b.w + slop && py >= b.y - slop && py < b.y + b.h + slop ? 'new' : null;
}

export function drawCampaignEnd(ctx: CanvasRenderingContext2D, v: EndView, art: Art<TitleArtId> = NO_ART): void {
  drawBackdrop(ctx, art, v.won ? 'story_victory' : 'story_defeat');

  const c = END.card;
  drawFrame(ctx, c.x, c.y, c.w, c.h, 'raised');
  drawFrame(ctx, c.x + 8, c.y + 8, c.w - 16, 30, 'inset');
  const game = v.mode === 'tutorial' ? 'TUTORIAL' : 'CAMPAIGN';
  const heading = v.story ? (v.won ? 'PLANET TAKEN' : 'THE PLANET IS LOST') : `${game} ${v.won ? 'COMPLETE' : 'LOST'}`;
  drawText(ctx, heading, c.x + c.w / 2, c.y + 20, v.won ? UI.green : UI.red, 'center');

  const x = c.x + 30;
  const room = c.w - 30 - 8; // 262 px
  drawText(ctx, `${v.story ? 'Regions taken' : 'Missions won '} ${v.missionsWon} of ${v.missionCount}`, x, c.y + 60, UI.text);
  drawText(ctx, `Total kills   ${v.totalKills}`, x, c.y + 80, UI.text);
  const survivors = v.survivors.length > 0 ? v.survivors.join(', ') : 'none';
  drawText(ctx, `Survivors: ${clipText(survivors, room - 'Survivors: '.length * ADVANCE)}`, x, c.y + 110, UI.text);
  const fallenLabel = `Fallen (${v.fallen.length}): `;
  const fallen = v.fallen.length > 0 ? v.fallen.join(', ') : 'none';
  drawText(ctx, `${fallenLabel}${clipText(fallen, room - fallenLabel.length * ADVANCE)}`, x, c.y + 130, UI.text);

  const b = END.again;
  drawButton(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, 'MAIN MENU (Enter)', 'raised');
}
