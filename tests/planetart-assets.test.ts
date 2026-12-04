import { describe, expect, it } from 'vitest';
import { decodePng } from '../scripts/figures-lib.mjs';
import { AREA_VIEW_IDS, FOOTPRINT, PLANET_ART_IDS, VIEW_PICTURE, type EmblemId } from '../src/screens/planetart';

const files = import.meta.glob('../art-src/planet/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
const byId = (id: string): string | undefined => files[`../art-src/planet/${id}.png`];

/** Width and height from the PNG header (IHDR), read out of a data uri. */
function sizeOf(uri: string): { w: number; h: number; bytes: number } {
  const raw = atob(uri.slice(uri.indexOf(',') + 1));
  const at = (i: number) => (raw.charCodeAt(i) << 24) | (raw.charCodeAt(i + 1) << 16) | (raw.charCodeAt(i + 2) << 8) | raw.charCodeAt(i + 3);
  return { w: at(16), h: at(20), bytes: raw.length };
}

describe('the planet art files', () => {
  it('has every art id but the optional area pictures, and nothing else', () => {
    const names = Object.keys(files).map((p) => p.split('/').pop()!.replace('.png', ''));
    const optional = new Set<string>(AREA_VIEW_IDS);
    expect(names.filter((n) => !optional.has(n)).sort()).toEqual(PLANET_ART_IDS.filter((id) => !optional.has(id)).sort());
    for (const n of names) expect(PLANET_ART_IDS, n).toContain(n);
  });

  it('has the backdrop at the map size, the emblems at their footprint, the stamps at 48 px and the place pictures at panel size', () => {
    expect(sizeOf(byId('backdrop')!)).toMatchObject({ w: 330, h: 372 });
    for (const id of PLANET_ART_IDS) {
      if (id === 'backdrop' || !byId(id)) continue;
      const { w, h } = sizeOf(byId(id)!);
      if (id.startsWith('view_')) expect([w, h], id).toEqual([VIEW_PICTURE.w, VIEW_PICTURE.h]);
      else if (id.startsWith('stamp_')) expect([w, h], id).toEqual([48, 48]);
      else expect([w, h], id).toEqual([FOOTPRINT[id as EmblemId], FOOTPRINT[id as EmblemId]]);
    }
  });

  it('paints the land warm like the title and base, with only a little cold water', () => {
    const uri = byId('backdrop')!;
    const { rgba } = decodePng(Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0)));
    let cold = 0;
    for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 2] > rgba[i] + 8) cold++;
    expect(cold / (rgba.length / 4)).toBeLessThan(0.1);
  });

  it('stays under 250 KB in all, as it ships (base64 text in the bundle)', () => {
    const total = PLANET_ART_IDS.reduce((sum, id) => sum + (byId(id)?.length ?? 0), 0);
    expect(total).toBeLessThan(250_000);
  });
});
