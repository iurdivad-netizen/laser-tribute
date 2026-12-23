import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_ART, type Art } from '../src/art/planetimages';
import { RECIPES } from '../src/core/gen';
import { REGIONS } from '../src/core/world/planet';
import {
  AREA_REGIONS, COMIC, PLANET_AREAS, areaOfMap, areaOfRegion, comicHit, drawComic, type ComicArtId,
} from '../src/screens/comic';

const texts = vi.hoisted(() => [] as string[]);
vi.mock('../src/ui/text', async (original) => ({
  ...(await original<typeof import('../src/ui/text')>()),
  drawText: (_ctx: unknown, s: string) => void texts.push(s),
}));
beforeEach(() => { texts.length = 0; });

function painted(shown: number, area: 'south' | 'north' = 'south') {
  const asked: ComicArtId[] = [];
  const images: unknown[][] = [];
  const art: Art<ComicArtId> = { image: (id) => { asked.push(id); return {} as CanvasImageSource; } };
  const ctx = new Proxy({}, {
    get: (_t, k) => (k === 'drawImage' ? (...args: unknown[]) => void images.push(args) : () => undefined),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  drawComic(ctx, { heading: 'RUSTWATER', area, shown }, art);
  return { asked, images, ctx };
}

describe('the planet areas', () => {
  it('puts every region in exactly one area', () => {
    const all = PLANET_AREAS.flatMap((a) => [...AREA_REGIONS[a]]).sort((a, b) => a - b);
    expect(all).toEqual(REGIONS.map((r) => r.id));
    expect([0, 11, 12, 4, 25].map(areaOfRegion)).toEqual(['south', 'west', 'centre', 'east', 'north']);
  });

  it('gives campaign and tutorial maps the area story mode first uses', () => {
    expect(Object.fromEntries(RECIPES.map((r) => [r.id, areaOfMap(r.id)]))).toEqual({
      outpost: 'south', warehouse: 'south', compound: 'south', bunker: 'east', village: 'centre',
      factory: 'east', station: 'north', mine: 'east', fortress: 'north', citadel: 'north',
    });
    expect(areaOfMap('nowhere')).toBe('south');
  });
});

describe('the comic page', () => {
  it('lays five panels, NEXT and SKIP inside the menu without overlap', () => {
    expect(COMIC.panels.map((p) => [p.w, p.h])).toEqual([[152, 168], [152, 168], [152, 168], [232, 168], [232, 168]]);
    const all = [...COMIC.panels, COMIC.next, COMIC.skip];
    for (const [i, a] of all.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= 480 && a.y + a.h <= 400, `${i}`).toBe(true);
      for (const b of all.slice(i + 1)) {
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
    }
  });

  it('hits SKIP, with slop for touch; everything else turns the page', () => {
    const s = COMIC.skip;
    expect(comicHit(s.x + 1, s.y + 1)).toBe('skip');
    expect(comicHit(s.x - 3, s.y + 1)).toBe('next');
    expect(comicHit(s.x - 3, s.y + 1, 5)).toBe('skip');
    expect(comicHit(10, 10)).toBe('next');
    expect(comicHit(COMIC.next.x + COMIC.next.w - 1, COMIC.next.y + 1, 5)).toBe('next');
  });

  it('draws only the panels reached, with no captions under them', () => {
    const { asked } = painted(2);
    expect(asked).toEqual(['comic_run', 'comic_takeoff']);
    expect(texts).toEqual(['RUSTWATER', 'CLICK OR SPACE', 'NEXT', 'SKIP']);
  });

  it('draws all five in their frames, with the arrival and landing of the area', () => {
    const { asked, images } = painted(5, 'north');
    expect(asked).toEqual(['comic_run', 'comic_takeoff', 'comic_flight', 'comic_arrival_north', 'comic_deploy_north']);
    expect(images.map((a) => a.slice(1))).toEqual(COMIC.panels.map((p) => [p.x, p.y, p.w, p.h]));
  });

  it('shows no captions when no picture has loaded', () => {
    const { ctx } = painted(1);
    texts.length = 0;
    drawComic(ctx, { heading: 'RUSTWATER', area: 'south', shown: 5 }, NO_ART);
    expect(texts).toEqual(['RUSTWATER', 'CLICK OR SPACE', 'NEXT', 'SKIP']);
  });
});
