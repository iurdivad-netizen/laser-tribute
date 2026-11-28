import { describe, expect, it } from 'vitest';
import { TITLE, drawTitle, storyLines, type TitleView } from '../src/screens/title';
import { unsupportedChars } from '../src/ui/font';
import { onText, type TextRun } from '../src/ui/text';

const left = (r: TextRun): number =>
  r.align === 'left' ? r.x : r.align === 'right' ? r.x - r.width : r.x - Math.floor(r.width / 2);

function texts(v: TitleView): TextRun[] {
  const runs: TextRun[] = [];
  const stop = onText((r) => runs.push(r));
  drawTitle(new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D, v);
  stop();
  return runs;
}

describe('the story on the title', () => {
  it('writes the day and the regions held on the continue button', () => {
    expect(storyLines({ day: 12, held: 4 })).toEqual(['CONTINUE STORY', 'DAY 12', '4 REGIONS HELD']);
    expect(storyLines({ day: 1, held: 1 })).toEqual(['CONTINUE STORY', 'DAY 1', '1 REGION HELD']);
    const runs = texts({ continue: null, armed: null, story: { day: 12, held: 4 } });
    const k = TITLE.story;
    for (const line of storyLines({ day: 12, held: 4 })) {
      const r = runs.find((x) => x.text === line)!;
      expect(r, line).toBeDefined();
      expect(r.y).toBeGreaterThanOrEqual(k.y);
      expect(r.y + 7).toBeLessThanOrEqual(k.y + k.h);
      expect(left(r)).toBeGreaterThanOrEqual(k.x);
      expect(left(r) + r.width).toBeLessThanOrEqual(k.x + k.w);
    }
  });

  it('always offers a new story, and a continue only when there is a story', () => {
    for (const view of [{ continue: null, armed: null, story: null }, { continue: null, armed: null }]) {
      const none = texts(view).map((r) => r.text);
      expect(none).toContain('NEW STORY');
      expect(none).not.toContain('CONTINUE STORY');
    }
    const saved = texts({ continue: null, armed: null, story: { day: 12, held: 4 } }).map((r) => r.text);
    expect(saved).toContain('NEW STORY');
    expect(saved).toContain('CONTINUE STORY');
  });

  it('fits every text inside the card, even with big numbers', () => {
    for (const story of [null, { day: 99999, held: 30 }]) {
      for (const r of texts({ continue: null, armed: null, story })) {
        expect(unsupportedChars(r.text), r.text).toEqual([]);
        expect(left(r), r.text).toBeGreaterThanOrEqual(TITLE.card.x);
        expect(left(r) + r.width, r.text).toBeLessThanOrEqual(TITLE.card.x + TITLE.card.w);
      }
    }
  });
});
