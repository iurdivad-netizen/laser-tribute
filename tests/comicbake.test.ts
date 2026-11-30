import { describe, expect, it } from 'vitest';
import { COMIC_ART_NAMES, buildComicManifest, renderComicModule } from '../scripts/build-comic-art.mjs';
import { drawPlaceholder, writePlaceholders } from '../scripts/draw-comic-placeholders.mjs';
import { COMIC_ART_DATA } from '../src/art/comic.generated';
import { COMIC_ART_IDS } from '../src/screens/comic';

const files = import.meta.glob('../art-src/comic/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
const size = (id: string) => (/arrival|deploy/.test(id) ? [232, 168] : [152, 168]);
const dims = (bytes: Uint8Array) => {
  const v = new DataView(bytes.buffer, bytes.byteOffset);
  return [v.getUint32(16), v.getUint32(20)];
};

function memory() {
  const data = new Map<string, Uint8Array>();
  const io = {
    exists: (p: string) => data.has(p),
    mkdir: () => undefined,
    write: (p: string, b: Uint8Array) => void data.set(p, b),
  };
  return { data, io };
}

describe('the comic art', () => {
  it('knows the same ids as the game', () => {
    expect([...COMIC_ART_NAMES]).toEqual([...COMIC_ART_IDS]);
  });

  it('is what is committed: the baked data equals the png files', () => {
    const fromFiles = Object.fromEntries(Object.entries(files).map(([p, uri]) => [p.split('/').pop()!.replace('.png', ''), uri]));
    expect(COMIC_ART_DATA).toEqual(fromFiles);
    expect(renderComicModule(buildComicManifest('art-src/comic'))).toContain('export const COMIC_ART_DATA');
  });

  it('has every picture at its panel size and under 60 KB as it ships', () => {
    for (const id of COMIC_ART_IDS) {
      const uri = files[`../art-src/comic/${id}.png`];
      const raw = atob(uri.slice(uri.indexOf(',') + 1));
      expect(dims(Uint8Array.from(raw, (c) => c.charCodeAt(0))), id).toEqual(size(id));
      expect(uri.length, id).toBeLessThan(60_000);
    }
  });
});

describe('the placeholder script', () => {
  it('draws each picture at its size, the same every time', () => {
    for (const id of COMIC_ART_IDS) {
      expect(dims(drawPlaceholder(id)), id).toEqual(size(id));
      expect(drawPlaceholder(id), id).toEqual(drawPlaceholder(id));
    }
  });

  it('writes what is missing and keeps a replaced picture unless it is named', () => {
    const { data, io } = memory();
    expect(writePlaceholders('d', [], io)).toEqual([...COMIC_ART_IDS]);
    const run = [...data.keys()].find((p) => p.endsWith('comic_run.png'))!;
    const pixellab = new Uint8Array([1, 2, 3]);
    data.set(run, pixellab);
    expect(writePlaceholders('d', [], io)).toEqual([]);
    expect(data.get(run)).toBe(pixellab);
    expect(writePlaceholders('d', ['comic_run'], io)).toEqual(['comic_run']);
    expect(data.get(run)).not.toBe(pixellab);
  });

  it('refuses an unknown name and writes nothing', () => {
    const { data, io } = memory();
    expect(() => writePlaceholders('d', ['comic_rum'], io)).toThrow('unknown comic picture: comic_rum');
    expect(data.size).toBe(0);
  });
});
