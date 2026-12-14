import { describe, expect, it } from 'vitest';
import { bandage, BANDAGES, bandageSmall, canvas, type Pixels } from '../src/art/facemix';
import { faceImage } from '../src/screens/faces';

describe('bandages on hurt faces', () => {
  const make = (p: Pixels) => p as unknown as CanvasImageSource;
  const pixels = (name: string, small: boolean, hurt: boolean) => (faceImage(name, small, make, hurt) as unknown as Pixels).rgba;

  it('dresses a hurt face at both sizes and leaves the whole one alone', () => {
    for (const small of [false, true]) {
      for (const name of ['Alvarez', 'Lindqvist']) {
        const before = [...pixels(name, small, false)];
        expect([...pixels(name, small, true)]).not.toEqual(before);
        expect([...pixels(name, small, false)]).toEqual(before);
      }
    }
  });

  it('keeps the cloth and the blood crisp on a small face, one look for every variant', () => {
    const small = canvas(16, 16, [150, 100, 80]);
    const looks = Array.from({ length: BANDAGES }, (_, v) => bandageSmall(small, v).rgba);
    expect(new Set(looks.map((l) => l.join())).size).toBe(BANDAGES);
    for (const l of looks) {
      const colours = Array.from({ length: 256 }, (_, i) => l.slice(i * 4, i * 4 + 3).join());
      expect(colours).toContain('216,210,192');
      expect(colours).toContain('142,40,34');
    }
  });

  it('has a different look for every variant', () => {
    const face = canvas(64, 64, [150, 100, 80]);
    const looks = new Set(Array.from({ length: BANDAGES }, (_, v) => bandage(face, v).rgba.join()));
    expect(looks.size).toBe(BANDAGES);
  });
});
