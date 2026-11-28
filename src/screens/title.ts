import { NO_ART, type Art } from '../art/planetimages';
import type { Mode } from '../core/campaign';
import { UI, drawButton, drawFrame } from '../ui/frame';
import { defaultFont, drawText } from '../ui/text';
import { drawBackdrop, drawFaces, type TitleArtId } from './titleart';

export interface TitleView {
  /** The game CONTINUE would resume, or null when there is no save. */
  continue: { mode: Mode; missionNumber: number; missionCount: number; soldiers: number; budget: number } | null;
  /** The first press of a button that would replace a save happened; a second one replaces it. */
  armed: Mode | null;
  /** A story that can continue: its day and the regions held. Null or absent when there is none. */
  story?: { day: number; held: number } | null;
}

export const TITLE = {
  card: { x: 90, y: 50, w: 300, h: 260 },
  cont: { x: 160, y: 130, w: 160, h: 28 },
  campaign: { x: 160, y: 170, w: 160, h: 28 },
  tutorial: { x: 160, y: 210, w: 160, h: 28 },
  story: { x: 160, y: 250, w: 160, h: 28 },
} as const;

const inside = (b: { x: number; y: number; w: number; h: number }, px: number, py: number, slop = 0): boolean =>
  px >= b.x - slop && px < b.x + b.w + slop && py >= b.y - slop && py < b.y + b.h + slop;

/** The slop widens each button by that many pixels all round (a finger is wider than a button); the gap between buttons is 12, so keep it under 6. */
export function titleHit(px: number, py: number, hasContinue: boolean, slop = 0): 'continue' | 'campaign' | 'tutorial' | 'story' | null {
  if (hasContinue && inside(TITLE.cont, px, py, slop)) return 'continue';
  if (inside(TITLE.campaign, px, py, slop)) return 'campaign';
  if (inside(TITLE.tutorial, px, py, slop)) return 'tutorial';
  if (inside(TITLE.story, px, py, slop)) return 'story';
  return null;
}

/** The continue button's label: the saved game it resumes and how far it got, like the story button. */
export function continueLabel(c: NonNullable<TitleView['continue']>): string {
  const mode = c.mode === 'campaign' ? 'CAMPAIGN' : 'TUTORIAL';
  return `${mode}: MISSION ${c.missionNumber} OF ${c.missionCount}`;
}

export function titleSummary(c: NonNullable<TitleView['continue']>): string {
  return `${c.soldiers} ${c.soldiers === 1 ? 'SOLDIER' : 'SOLDIERS'}, ${c.budget} CR`;
}

export function drawTitle(ctx: CanvasRenderingContext2D, v: TitleView, art: Art<TitleArtId> = NO_ART): void {
  drawBackdrop(ctx, art);

  const c = TITLE.card;
  const mid = c.x + c.w / 2;
  // the logo: big letters with a hard shadow, a red laser line under them and a small line of what the game is
  defaultFont.draw(ctx, 'LASER TRIBUTE', mid + 3, 43, UI.dark, 'center', 3); // the shadows are not text runs of their own
  drawText(ctx, 'LASER TRIBUTE', mid, 40, UI.accent, 'center', defaultFont, 3);
  ctx.fillStyle = 'rgba(255,77,77,0.25)';
  ctx.fillRect(mid - 118, 67, 236, 5);
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(mid - 116, 69, 232, 1);
  ctx.fillStyle = '#ffd0d0';
  ctx.fillRect(mid - 118, 68, 3, 3);
  ctx.fillRect(mid + 115, 68, 3, 3);
  defaultFont.draw(ctx, 'TURN-BASED SQUAD TACTICS', mid + 1, 79, UI.dark, 'center');
  drawText(ctx, 'TURN-BASED SQUAD TACTICS', mid, 78, UI.text, 'center');

  // dark strips behind the loose lines of text, so they read over the painting
  const strip = (y: number, h: number): void => {
    ctx.fillStyle = 'rgba(8,9,16,0.8)';
    ctx.fillRect(c.x + 8, y, c.w - 16, h);
  };
  if (v.continue) {
    strip(c.y + 54, 19);
    drawText(ctx, titleSummary(v.continue), c.x + c.w / 2, c.y + 60, UI.text, 'center');
    const k = TITLE.cont;
    drawButton(ctx, { x: k.x, y: k.y, w: k.w, h: k.h }, continueLabel(v.continue), 'raised');
  }
  const button = (b: { x: number; y: number; w: number; h: number }, label: string, armed: boolean): void => {
    if (armed) {
      drawFrame(ctx, b.x, b.y, b.w, b.h, 'raised');
      drawText(ctx, 'REPLACE SAVE? PRESS AGAIN', b.x + b.w / 2, b.y + Math.floor((b.h - 7) / 2), UI.red, 'center');
    } else {
      drawButton(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, label, 'raised');
    }
  };
  button(TITLE.campaign, 'NEW CAMPAIGN', v.armed === 'campaign');
  button(TITLE.tutorial, 'TUTORIAL', v.armed === 'tutorial');
  drawButton(
    ctx, { ...TITLE.story }, v.story ? `STORY: DAY ${v.story.day}, ${v.story.held} HELD` : 'STORY', 'raised',
  );
  strip(c.y + 232, 14);
  drawText(
    ctx, `${v.continue ? 'ENTER CONTINUE   ' : ''}N NEW CAMPAIGN   T TUTORIAL`, c.x + c.w / 2, c.y + 238, UI.hint, 'center',
  );
  drawFaces(ctx);
}
