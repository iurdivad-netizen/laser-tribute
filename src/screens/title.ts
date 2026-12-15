import { NO_ART, type Art } from '../art/planetimages';
import type { Mode } from '../core/campaign';
import { UI, drawButton, drawFrame } from '../ui/frame';
import { defaultFont, drawText } from '../ui/text';
import { drawArrival, drawBackdrop, drawFaces, type TitleArtId } from './titleart';

export interface TitleView {
  /** The game the left continue button would resume, or null when there is no save. */
  continue: { mode: Mode; missionNumber: number; missionCount: number; soldiers: number; budget: number } | null;
  /** The first press of a button that would replace a save happened; a second one replaces it. */
  armed: Mode | 'story' | null;
  /** A story that can continue: its day and the regions held. Null or absent when there is none. */
  story?: { day: number; held: number } | null;
}

export const TITLE = {
  card: { x: 78, y: 50, w: 324, h: 260 },
  cont: { x: 78, y: 120, w: 156, h: 46 },
  /** Continue the saved story. */
  story: { x: 246, y: 120, w: 156, h: 46 },
  campaign: { x: 78, y: 178, w: 156, h: 28 },
  newStory: { x: 246, y: 178, w: 156, h: 28 },
  tutorial: { x: 162, y: 218, w: 156, h: 28 },
} as const;

const inside = (b: { x: number; y: number; w: number; h: number }, px: number, py: number, slop = 0): boolean =>
  px >= b.x - slop && px < b.x + b.w + slop && py >= b.y - slop && py < b.y + b.h + slop;

export type TitleHit = 'continue' | 'story' | 'campaign' | 'newStory' | 'tutorial';

/** The slop widens each button by that many pixels all round (a finger is wider than a button); the gap between buttons is 12, so keep it under 6. */
export function titleHit(px: number, py: number, hasContinue: boolean, hasStory: boolean, slop = 0): TitleHit | null {
  if (hasContinue && inside(TITLE.cont, px, py, slop)) return 'continue';
  if (hasStory && inside(TITLE.story, px, py, slop)) return 'story';
  if (inside(TITLE.campaign, px, py, slop)) return 'campaign';
  if (inside(TITLE.newStory, px, py, slop)) return 'newStory';
  if (inside(TITLE.tutorial, px, py, slop)) return 'tutorial';
  return null;
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The continue button's three lines: the saved game it resumes, how far it got and what it holds. */
export function continueLines(c: NonNullable<TitleView['continue']>): string[] {
  return [
    `CONTINUE ${c.mode === 'campaign' ? 'CAMPAIGN' : 'TUTORIAL'}`,
    `MISSION ${c.missionNumber} OF ${c.missionCount}`,
    `${count(c.soldiers, 'SOLDIER', 'SOLDIERS')}, ${c.budget} CR`,
  ];
}

export function storyLines(s: NonNullable<TitleView['story']>): string[] {
  return ['CONTINUE STORY', `DAY ${s.day}`, `${count(s.held, 'REGION', 'REGIONS')} HELD`];
}

export function drawTitle(ctx: CanvasRenderingContext2D, v: TitleView, art: Art<TitleArtId> = NO_ART, now = 0, motion = true): void {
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

  drawArrival(ctx, now, motion); // over the logo: the meteor crosses it on its way down
  const resume = (b: { x: number; y: number; w: number; h: number }, lines: string[]): void => {
    drawFrame(ctx, b.x, b.y, b.w, b.h, 'raised');
    lines.forEach((line, i) => drawText(ctx, line, b.x + b.w / 2, b.y + 8 + i * 12, i === 0 ? UI.text : UI.dim, 'center'));
  };
  if (v.continue) resume(TITLE.cont, continueLines(v.continue));
  if (v.story) resume(TITLE.story, storyLines(v.story));
  const button = (b: { x: number; y: number; w: number; h: number }, label: string, armed: boolean): void => {
    if (armed) {
      drawFrame(ctx, b.x, b.y, b.w, b.h, 'raised');
      drawText(ctx, 'REPLACE SAVE? PRESS AGAIN', b.x + b.w / 2, b.y + Math.floor((b.h - 7) / 2), UI.red, 'center');
    } else {
      drawButton(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, label, 'raised');
    }
  };
  button(TITLE.campaign, 'NEW CAMPAIGN', v.armed === 'campaign');
  button(TITLE.newStory, 'NEW STORY', v.armed === 'story');
  button(TITLE.tutorial, 'TUTORIAL', v.armed === 'tutorial');
  // a dark strip behind the loose line of text, so it reads over the painting
  ctx.fillStyle = 'rgba(8,9,16,0.8)';
  ctx.fillRect(c.x + 8, c.y + 232, c.w - 16, 14);
  drawText(
    ctx, `${v.continue ? 'ENTER CONTINUE   ' : ''}N NEW CAMPAIGN   T TUTORIAL`, c.x + c.w / 2, c.y + 238, UI.hint, 'center',
  );
  drawFaces(ctx);
}
