import { describe, expect, it } from 'vitest';
import { ITEM_ART_NAMES, buildItemManifest, renderItemModule } from '../scripts/build-item-art.mjs';
import { ITEM_ART_DATA } from '../src/art/item.generated';
import { NODES } from '../src/core/world/base';
import { ALL_ITEMS, itemCard, itemOfNode } from '../src/core/world/iteminfo';
import { ITEM_CARD, ITEM_PICTURE, drawItemCard } from '../src/screens/baseinfo';
import { ITEM_ART_IDS, buildingArtId, itemArtId } from '../src/screens/itemart';
import { levelsOf } from '../src/core/world/base';
import { onText, type TextRun } from '../src/ui/text';

const files = import.meta.glob('../art-src/item/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
const dims = (bytes: Uint8Array) => {
  const v = new DataView(bytes.buffer, bytes.byteOffset);
  return [v.getUint32(16), v.getUint32(20)];
};

function record(draw: (ctx: CanvasRenderingContext2D) => void) {
  const runs: TextRun[] = [];
  const images: unknown[][] = [];
  const state: Record<string, unknown> = { fillStyle: '' };
  const ctx = new Proxy({}, {
    get: (_t, name: string) => (name in state ? state[name] : (...args: unknown[]) => { if (name === 'drawImage') images.push(args); }),
    set: (_t, name: string, value) => { state[name] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  const stop = onText((r) => runs.push(r));
  draw(ctx);
  stop();
  return { runs, images };
}
const right = (r: TextRun): number => (r.align === 'right' ? r.x : r.align === 'left' ? r.x + r.width : r.x + Math.ceil(r.width / 2));

describe('the item card art', () => {
  it('knows the same ids as the game: one per item, then one per upgraded building', () => {
    expect([...ITEM_ART_NAMES]).toEqual([...ITEM_ART_IDS]);
    const items = ALL_ITEMS.map(itemArtId);
    const upgrades = NODES.filter((n) => !itemOfNode(n.id)).map((n) => itemArtId({ kind: 'node', id: n.id }));
    const buildings = (['lab', 'market', 'barracks', 'training', 'hospital'] as const).map((id) => buildingArtId(id, levelsOf([])));
    expect(new Set([...items, ...upgrades, ...buildings])).toEqual(new Set(ITEM_ART_IDS));
    expect(new Set(ITEM_ART_IDS).size).toBe(ITEM_ART_IDS.length);
  });

  it('shows each building upgrade the building as it will be after that upgrade', () => {
    const pic = (id: string) => itemArtId({ kind: 'node', id });
    expect(['beds1', 'beds2', 'beds3'].map(pic)).toEqual(['card_barracks_1', 'card_barracks_2', 'card_barracks_3']);
    expect(['labs1', 'labs2', 'armory1', 'armory2'].map(pic)).toEqual(['card_lab_1', 'card_lab_2', 'card_armory_1', 'card_armory_2']);
    expect(['hospital1', 'hospital2'].map(pic)).toEqual(['card_hospital', 'card_hospital_2']);
    expect(['training1', 'training2', 'training3'].map(pic)).toEqual(['card_training', 'card_training_2', 'card_training_3']);
    expect(['contracts1', 'contracts2', 'contracts3'].map(pic)).toEqual(['card_contracts', 'card_contracts', 'card_contracts']);
    expect(itemArtId({ kind: 'node', id: 'unknown' })).toBeNull();
  });

  it('is what is committed: the baked data equals the png files', () => {
    const fromFiles = Object.fromEntries(Object.entries(files).map(([p, uri]) => [p.split('/').pop()!.replace('.png', ''), uri]));
    expect(ITEM_ART_DATA).toEqual(fromFiles);
    expect(renderItemModule(buildItemManifest('art-src/item'))).toContain('export const ITEM_ART_DATA');
  });

  it('has every picture at the card picture size and under 40 KB as it ships', () => {
    for (const [p, uri] of Object.entries(files)) {
      const raw = atob(uri.slice(uri.indexOf(',') + 1));
      expect(dims(Uint8Array.from(raw, (c) => c.charCodeAt(0))), p).toEqual([ITEM_PICTURE.w, ITEM_PICTURE.h]);
      expect(uri.length, p).toBeLessThan(40_000);
    }
  });
});

describe('drawItemCard with a picture', () => {
  const pic = {} as CanvasImageSource;
  const b = ITEM_CARD.box;

  it('sits the picture centred at the top of the card, like the face on the soldier card', () => {
    expect(ITEM_PICTURE.x * 2 + ITEM_PICTURE.w).toBe(b.x * 2 + b.w);
    expect(ITEM_PICTURE.y).toBe(b.y + 8);
    const { images } = record((ctx) => drawItemCard(ctx, itemCard(ALL_ITEMS[0], null), pic));
    expect(images).toEqual([[pic, ITEM_PICTURE.x, ITEM_PICTURE.y, ITEM_PICTURE.w, ITEM_PICTURE.h]]);
  });

  it('starts the title, rows and good-for lines below the picture, at full width, for every item', () => {
    for (const ref of ALL_ITEMS) {
      const { runs } = record((ctx) => drawItemCard(ctx, itemCard(ref, null), pic));
      for (const r of runs) {
        if (r.text === 'BACK') continue;
        expect(r.y, `${JSON.stringify(ref)} ${r.text}`).toBeGreaterThan(ITEM_PICTURE.y + ITEM_PICTURE.h);
      }
      const values = runs.filter((r) => r.align === 'right');
      expect(values.length).toBeGreaterThan(0);
      for (const r of values) expect(right(r)).toBe(b.x + b.w - 14);
    }
  });

  it('keeps every line above BACK even though the good-for text starts below the picture, for every item', () => {
    for (const ref of ALL_ITEMS) {
      const { runs } = record((ctx) => drawItemCard(ctx, itemCard(ref, null), pic));
      for (const r of runs) {
        if (r.text !== 'BACK') expect(r.y + 10, `${JSON.stringify(ref)} ${r.text}`).toBeLessThan(ITEM_CARD.back.y);
      }
    }
  });

  it('draws no picture without one', () => {
    expect(record((ctx) => drawItemCard(ctx, itemCard(ALL_ITEMS[0], null))).images).toEqual([]);
  });
});
