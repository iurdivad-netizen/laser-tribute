import { describe, expect, it } from 'vitest';
import { defaultLoadout, type Loadout } from '../src/core/loadout';
import { emptyStash } from '../src/core/stash';
import { storyGearRules } from '../src/core/world/base';
import type { ItemRef } from '../src/core/world/iteminfo';
import { EQ, drawEquipment, type EquipmentView } from '../src/screens/equipment';
import { textWidth } from '../src/ui/font';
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

const pictureOf = (ref: ItemRef) => ({ ref }) as unknown as CanvasImageSource;
const story: EquipmentView = {
  budget: 999, title: 'T', breakdown: '', soldiers: [], stash: emptyStash(),
  level: storyGearRules(['shotgun', 'smg', 'sniper', 'armour', 'scope']), infoButtons: true,
};
const rowY = (i: number) => EQ.rowTop + i * EQ.rowStep;

describe('the equipment buttons show the item picture, like the item rows', () => {
  const kit: Loadout = defaultLoadout().map((s, i) =>
    i === 0 ? { ...s, throwable: 'incendiary', gadget: 'medkit', attachment: 'scope' } : s);

  it('draws each item picture 24 x 16 at the left of its button', () => {
    const { images } = record((ctx) => drawEquipment(ctx, kit, null, story, undefined, pictureOf));
    const at = (ref: ItemRef) => images.filter(([p]) => JSON.stringify((p as { ref: ItemRef }).ref) === JSON.stringify(ref)).map((a) => a.slice(1));
    const y = rowY(0);
    const cy = y + EQ.clipDy;
    expect(at({ kind: 'weapon', id: 'rifle' })).toContainEqual([EQ.weapon.x + 3, y + 4, 24, 16]);
    expect(at({ kind: 'throwable', id: 'incendiary' })).toEqual([[EQ.throwable.x + 3, y + 4, 24, 16]]);
    expect(at({ kind: 'gadget', id: 'medkit' })).toEqual([[EQ.gadget.x + 3, cy + 4, 24, 16]]);
    expect(at({ kind: 'scope' })).toEqual([[EQ.scope.x + 3, cy + 4, 24, 16]]);
    // four soldiers: weapon and grenade each; only the first has a gadget and a scope
    expect(images).toHaveLength(4 * 2 + 2);
  });

  it('moves each label right of its picture and keeps it inside the button', () => {
    const { runs } = record((ctx) => drawEquipment(ctx, kit, null, story, undefined, pictureOf));
    const y = rowY(0);
    for (const [text, b, by] of [['Rifle', EQ.weapon, y], ['INCENDIARY', EQ.throwable, y], ['MEDKIT', EQ.gadget, y + EQ.clipDy], ['SCOPE', EQ.scope, y + EQ.clipDy]] as const) {
      const r = runs.find((t) => t.text === text && t.y >= by && t.y < by + EQ.btnH);
      expect(r, text).toBeDefined();
      const left = r!.x - textWidth(text) / 2;
      expect(left, text).toBeGreaterThanOrEqual(b.x + 28);
      expect(r!.x + textWidth(text) / 2, text).toBeLessThanOrEqual(b.x + b.w - 2);
    }
  });

  it('draws no picture for an empty gadget or scope slot, and none without pictures', () => {
    const { images } = record((ctx) => drawEquipment(ctx, defaultLoadout(), null, story, undefined, pictureOf));
    for (const [p] of images) expect(['weapon', 'throwable']).toContain((p as { ref: ItemRef }).ref.kind);
    expect(record((ctx) => drawEquipment(ctx, kit, null, story)).images).toEqual([]);
  });

  it('keeps the plain centred label when a priced label would not fit beside the picture', () => {
    const tutorial = { ...story, level: undefined, infoButtons: false, budget: 120 };
    const shotgun: Loadout = defaultLoadout().map((s) => ({ ...s, weapon: 'shotgun' }));
    const { images, runs } = record((ctx) => drawEquipment(ctx, shotgun, null, tutorial, undefined, pictureOf));
    expect(images.some(([p]) => (p as { ref: ItemRef }).ref.kind === 'weapon')).toBe(false);
    const label = runs.find((t) => t.text.startsWith('Shotgun ('));
    expect(textWidth(label!.text)).toBeGreaterThan(EQ.weapon.w - 30);
    expect(label!.x).toBe(EQ.weapon.x + EQ.weapon.w / 2);
  });
});

describe('the tutorial net cost beside the wider grenade button', () => {
  it('keeps a 3-digit cost inside the 480 px screen and clear of the grenade button', () => {
    const big: Loadout = defaultLoadout().map((s) => ({ ...s, weapon: 'sniper', throwable: 'incendiary', grenades: 3, clips: 4, gadget: 'armour', attachment: 'scope' }));
    const { runs } = record((ctx) => drawEquipment(ctx, big, null, { budget: 999, title: 'T', breakdown: '', soldiers: [], stash: emptyStash(), level: 6 }));
    const costs = runs.filter((r) => r.text.endsWith(' cr'));
    expect(costs).toHaveLength(4);
    for (const r of costs) {
      expect(r.text.length, r.text).toBeGreaterThanOrEqual(6);
      const left = r.align === 'right' ? r.x - r.width : r.x;
      expect(left + r.width, r.text).toBeLessThanOrEqual(480);
      expect(left, r.text).toBeGreaterThanOrEqual(EQ.throwable.x + EQ.throwable.w);
    }
  });
});
