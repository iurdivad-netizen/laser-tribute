import { describe, expect, it } from 'vitest';
import { buildingInfo, type InfoId } from '../src/core/world/buildinginfo';
import { newWorld, type World } from '../src/core/world/world';
import { INFO_BOX, drawInfoBox } from '../src/screens/baseinfo';
import { buildingArtId } from '../src/screens/itemart';
import { levelsOf } from '../src/core/world/base';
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

const IDS: InfoId[] = ['lab', 'market', 'barracks', 'training', 'hospital', 'wait'];
const rich = (): World => ({ ...newWorld(1, 'calm'), research: { done: ['training3', 'hospital2', 'labs2', 'beds3'], active: null, studied: [] } });

describe('the building INFO box shows the building, like the item card', () => {
  it('maps each building to its picture at its current level; waiting has none', () => {
    const at = (done: string[]) => IDS.map((id) => buildingArtId(id, levelsOf(done)));
    expect(at([])).toEqual(['card_lab', 'card_armory', 'card_barracks', 'card_training', 'card_hospital', null]);
    expect(at(['labs1', 'armory1', 'beds1', 'training1', 'hospital1']))
      .toEqual(['card_lab_1', 'card_armory_1', 'card_barracks_1', 'card_training', 'card_hospital', null]);
    expect(at(['labs2', 'armory2', 'beds3', 'training3', 'hospital2']))
      .toEqual(['card_lab_2', 'card_armory_2', 'card_barracks_3', 'card_training_3', 'card_hospital_2', null]);
  });

  it('draws the picture 120 x 80 centred at the top, the title under it and every row above BACK', () => {
    const b = INFO_BOX.box;
    const pic = {} as CanvasImageSource;
    for (const w of [newWorld(1, 'calm'), rich()]) {
      for (const id of IDS) {
        const info = buildingInfo(id, w);
        const { images, runs } = record((ctx) => drawInfoBox(ctx, info, pic));
        expect(images, id).toEqual([[pic, b.x + (b.w - 120) / 2, b.y + 8, 120, 80]]);
        const title = runs.find((r) => r.text === info.title)!;
        expect(title.y, id).toBeGreaterThanOrEqual(b.y + 8 + 80);
        for (const r of runs.filter((t) => t.text !== 'BACK')) expect(r.y + 7, `${id}: ${r.text}`).toBeLessThanOrEqual(INFO_BOX.back.y - 2);
      }
    }
  });

  it('keeps the old layout without a picture', () => {
    const info = buildingInfo('wait', newWorld(1, 'calm'));
    const { images, runs } = record((ctx) => drawInfoBox(ctx, info, null));
    expect(images).toEqual([]);
    expect(runs.find((r) => r.text === info.title)!.y).toBe(INFO_BOX.box.y + 12);
  });
});
