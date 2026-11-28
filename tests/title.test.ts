import { describe, expect, it } from 'vitest';
import { TITLE, continueLines, drawTitle, titleHit, type TitleView } from '../src/screens/title';
import { FACE_ROW } from '../src/screens/titleart';
import { textWidth, unsupportedChars } from '../src/ui/font';
import { onText, type TextRun } from '../src/ui/text';

const saved = { mode: 'campaign' as const, missionNumber: 4, missionCount: 10, soldiers: 4, budget: 215 };
const view = (over: Partial<TitleView> = {}): TitleView => ({ continue: saved, armed: null, ...over });
const BUTTONS = ['cont', 'story', 'campaign', 'newStory', 'tutorial'] as const;

const left = (r: TextRun): number =>
  r.align === 'left' ? r.x : r.align === 'right' ? r.x - r.width : r.x - Math.floor(r.width / 2);

function texts(v: TitleView): TextRun[] {
  const runs: TextRun[] = [];
  const stop = onText((r) => runs.push(r));
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D;
  drawTitle(ctx, v);
  stop();
  return runs;
}

describe('title screen', () => {
  it('finds the five buttons and ignores everything else', () => {
    const names = { cont: 'continue', story: 'story', campaign: 'campaign', newStory: 'newStory', tutorial: 'tutorial' } as const;
    for (const key of BUTTONS) {
      const b = TITLE[key];
      expect(titleHit(b.x, b.y, true, true), key).toBe(names[key]);
      expect(titleHit(b.x + b.w - 1, b.y + b.h - 1, true, true), key).toBe(names[key]);
    }
    expect(titleHit(240, 143, true, true)).toBeNull(); // between the two continue buttons
    expect(titleHit(156, 172, true, true)).toBeNull(); // between the rows
    expect(titleHit(10, 10, true, true)).toBeNull();
  });

  it('has no continue button to hit when there is nothing to continue', () => {
    expect(titleHit(156, 143, false, true)).toBeNull();
    expect(titleHit(324, 143, true, false)).toBeNull();
    expect(titleHit(156, 192, false, false)).toBe('campaign');
    expect(titleHit(324, 192, false, false)).toBe('newStory');
    expect(titleHit(240, 232, false, false)).toBe('tutorial');
  });

  it('writes the saved game, its mission, squad and money on the continue button', () => {
    expect(continueLines(saved)).toEqual(['CONTINUE CAMPAIGN', 'MISSION 4 OF 10', '4 SOLDIERS, 215 CR']);
    expect(continueLines({ ...saved, mode: 'tutorial', missionNumber: 2, missionCount: 3, soldiers: 1 })).toEqual(
      ['CONTINUE TUTORIAL', 'MISSION 2 OF 3', '1 SOLDIER, 215 CR'],
    );
    const runs = texts(view());
    const k = TITLE.cont;
    for (const line of continueLines(saved)) {
      const r = runs.find((x) => x.text === line)!;
      expect(r, line).toBeDefined();
      expect(r.y).toBeGreaterThanOrEqual(k.y);
      expect(r.y + 7).toBeLessThanOrEqual(k.y + k.h);
      expect(left(r)).toBeGreaterThanOrEqual(k.x);
      expect(left(r) + r.width).toBeLessThanOrEqual(k.x + k.w);
    }
  });

  it('draws the heading, the buttons and the hint when a save exists', () => {
    const t = texts(view()).map((r) => r.text);
    expect(t).toContain('LASER TRIBUTE');
    expect(t).toContain('CONTINUE CAMPAIGN');
    expect(t).toContain('NEW CAMPAIGN');
    expect(t).toContain('NEW STORY');
    expect(t).toContain('TUTORIAL');
    expect(t.some((s) => s.includes('ENTER') && s.includes('N ') && s.includes('T '))).toBe(true);
  });

  it('draws no continue button and no ENTER hint without a save', () => {
    const t = texts(view({ continue: null })).map((r) => r.text);
    expect(t.some((s) => s.includes('CONTINUE'))).toBe(false);
    expect(t.some((s) => s.includes('MISSION') || s.includes('SOLDIER'))).toBe(false);
    expect(t.some((s) => s.includes('ENTER'))).toBe(false);
    expect(t).toContain('NEW CAMPAIGN');
    expect(t).toContain('NEW STORY');
    expect(t).toContain('TUTORIAL');
  });

  it('shows the confirmation text on the armed button only', () => {
    const labels = { campaign: 'NEW CAMPAIGN', tutorial: 'TUTORIAL', story: 'NEW STORY' } as const;
    for (const armed of ['campaign', 'tutorial', 'story'] as const) {
      const shown = texts(view({ armed })).map((r) => r.text);
      expect(shown).toContain('REPLACE SAVE? PRESS AGAIN');
      for (const [mode, label] of Object.entries(labels)) expect(shown.includes(label), label).toBe(mode !== armed);
    }
  });

  it('fits every text inside the card, even with big numbers', () => {
    const views = [
      view(), view({ armed: 'campaign' }), view({ armed: 'tutorial' }), view({ armed: 'story' }), view({ continue: null }),
      view({ story: { day: 99999, held: 30 } }),
      view({ continue: { ...saved, missionNumber: 10, budget: 9999, soldiers: 12 } }),
      view({ continue: { ...saved, mode: 'tutorial' } }),
    ];
    for (const v of views) {
      for (const r of texts(v)) {
        expect(unsupportedChars(r.text), r.text).toEqual([]);
        expect(left(r), r.text).toBeGreaterThanOrEqual(TITLE.card.x);
        expect(left(r) + r.width, r.text).toBeLessThanOrEqual(TITLE.card.x + TITLE.card.w);
      }
    }
  });

  it('shows the four mercenaries below the menu', () => {
    const runs = texts(view());
    const t = runs.map((r) => r.text);
    for (const name of ['ALVAREZ', 'BRANDT', 'CHEN', 'DUBOIS']) expect(t).toContain(name);
    expect(FACE_ROW.y - 1).toBeGreaterThanOrEqual(TITLE.tutorial.y + TITLE.tutorial.h);
    const hint = runs.find((r) => r.text.includes('N NEW CAMPAIGN'))!;
    expect(hint.y + 7).toBeLessThanOrEqual(FACE_ROW.y - 1);
  });

  it('backs only the hint with a dark strip', () => {
    const strips = (v: TitleView): number[][] => {
      const found: number[][] = [];
      let style = '';
      const ctx = new Proxy({}, {
        get: (_t, name: string) => (...args: number[]) => {
          if (name === 'fillRect' && style === 'rgba(8,9,16,0.8)' && args[1] < FACE_ROW.y - 1) found.push(args);
        },
        set: (_t, name: string, value: string) => { if (name === 'fillStyle') style = value; return true; },
      }) as unknown as CanvasRenderingContext2D;
      drawTitle(ctx, v);
      return found;
    };
    expect(strips(view())).toEqual([[86, 282, 308, 14]]);
    expect(strips(view({ continue: null }))).toEqual([[86, 282, 308, 14]]);
  });

  it('keeps the five buttons inside the card and far enough apart for a finger', () => {
    const rects = BUTTONS.map((k) => TITLE[k]);
    for (const b of rects) {
      expect(b.x).toBeGreaterThanOrEqual(TITLE.card.x);
      expect(b.x + b.w).toBeLessThanOrEqual(TITLE.card.x + TITLE.card.w);
      expect(b.y + b.h).toBeLessThan(TITLE.card.y + TITLE.card.h - 20);
    }
    for (const a of rects) {
      for (const b of rects) {
        if (a === b) continue;
        const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
        const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
        expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(12); // the touch slop is 5 on each side
      }
    }
    for (const b of [TITLE.campaign, TITLE.newStory, TITLE.tutorial]) {
      expect(textWidth('REPLACE SAVE? PRESS AGAIN')).toBeLessThanOrEqual(b.w - 4);
    }
  });
});
