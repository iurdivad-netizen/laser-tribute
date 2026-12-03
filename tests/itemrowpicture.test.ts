import { describe, expect, it } from 'vitest';
import type { ItemRef } from '../src/core/world/iteminfo';
import { newWorld } from '../src/core/world/world';
import { PANEL, drawPanel, panelItem, panelRows } from '../src/screens/basepanels';
import { onText, type TextRun } from '../src/ui/text';

function record(draw: (ctx: CanvasRenderingContext2D) => void) {
  const images: unknown[][] = [];
  const runs: TextRun[] = [];
  const ctx = new Proxy({}, {
    get: (_t, name: string) => (...args: unknown[]) => { if (name === 'drawImage') images.push(args); },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  const stop = onText((r) => runs.push(r));
  draw(ctx);
  stop();
  return { images, runs };
}

describe('an item row, like a soldier row, shows its picture next to its name', () => {
  const w = newWorld(1, 'calm');
  const pictureOf = (ref: ItemRef) => ({ ref }) as unknown as CanvasImageSource;

  it('draws each armory row item picture small at the row start and moves the name right', () => {
    for (const id of ['stock', 'market', 'build'] as const) {
      const { images, runs } = record((ctx) => drawPanel(ctx, id, w, null, 0, '', undefined, pictureOf));
      const shown = Math.min(panelRows(id, w).length, PANEL.rows.length);
      const withItem = [...Array(shown).keys()].filter((i) => panelItem(id, i));
      expect(withItem.length, id).toBeGreaterThan(shown / 2);
      expect(images, id).toHaveLength(withItem.length);
      withItem.forEach((i, n) => {
        const r = PANEL.rows[i];
        const [pic, x, y, pw, ph] = images[n];
        expect((pic as { ref: ItemRef }).ref).toEqual(panelItem(id, i));
        expect([x, y, pw, ph]).toEqual([r.x + 3, r.y + 2, 24, 16]);
      });
      for (let i = 0; i < shown; i++) {
        const r = PANEL.rows[i];
        expect(runs.some((t) => t.align === 'left' && t.x === r.x + 32 && t.y === r.y + 7), `${id} row ${i}`).toBe(true);
      }
    }
  });

  it('draws no picture for a research row with no item, and none without pictures', () => {
    const lab = record((ctx) => drawPanel(ctx, 'lab', w, null, 0, '', undefined, (ref) => (ref.kind === 'node' ? null : pictureOf(ref))));
    for (const [pic] of lab.images) expect((pic as { ref: ItemRef }).ref.kind).not.toBe('node');
    expect(record((ctx) => drawPanel(ctx, 'stock', w, null, 0, '')).images).toEqual([]);
  });
});
