import { describe, expect, it } from 'vitest';
import { prepareCommander, prepareHires, preparePortraits, reduceColours, renderFacesModule } from '../scripts/build-faces.mjs';
import { BACKGROUND, get, type Pixels } from '../src/art/facemix';
import { BROADCAST_FRAMES, broadcast } from '../src/art/broadcast';
import { COMMANDER_FACE, HIRES, PORTRAITS } from '../src/art/portraits';

const colours = ({ rgba }: Pixels) => new Set(Array.from({ length: rgba.length / 4 }, (_, i) => rgba.slice(i * 4, i * 4 + 3).join())).size;
const row = (face: Pixels, y: number) => face.rgba.slice(y * 256, (y + 1) * 256);
/** Red over green across the nose bridge and cheeks: high means orange skin. */
const redness = (face: Pixels) => {
  const sum = [0, 0, 0];
  for (let y = 31; y <= 38; y++) for (let x = 26; x <= 38; x++) get(face, x, y).forEach((v, i) => { sum[i] += v; });
  return sum[0] / sum[1];
};

describe('the generated face data', () => {
  it('bakes the portraits and hire faces the PNG files give', () => {
    expect(PORTRAITS).toEqual(preparePortraits());
    // joined: comparing 48 typed arrays element by element takes seconds
    const flat = (faces: Pixels[]) => faces.map(({ w, h, rgba }) => `${w} ${h} ${rgba.join()}`);
    expect(flat(HIRES)).toEqual(flat(prepareHires()));
    expect(flat([COMMANDER_FACE])).toEqual(flat([prepareCommander()]));
  });

  it('scrambles the commander: every picture of the loop differs, repeats exactly and stays opaque', () => {
    const before = COMMANDER_FACE.rgba.join();
    const loop = Array.from({ length: BROADCAST_FRAMES }, (_, i) => broadcast(COMMANDER_FACE, i));
    expect(new Set(loop.map((f) => f.rgba.join())).size).toBe(BROADCAST_FRAMES);
    expect(broadcast(COMMANDER_FACE, 5).rgba).toEqual(loop[5].rgba);
    for (const f of loop) expect(f.rgba.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true);
    expect(COMMANDER_FACE.rgba.join()).toBe(before);
  });

  it('puts the shared background all round Chen, also between the loose hair and the face', () => {
    const at = (x: number, y: number) => get(PORTRAITS.chen, x, y);
    // around the head, then the pockets the loose strands close off: left, right, and above the left shoulder
    for (const [x, y] of [[0, 0], [63, 0], [5, 20], [55, 30], [12, 35], [45, 44], [20, 52]]) expect(at(x, y), `${x},${y}`).toEqual([...BACKGROUND]);
    // hair, forehead, a shine in the hair that has the old background's colour, and the slate blue collar stay
    for (const [x, y] of [[31, 4], [31, 20], [26, 5], [20, 60], [44, 60]]) expect(at(x, y), `${x},${y}`).not.toEqual([...BACKGROUND]);
    expect(at(20, 60)).toEqual([0x30, 0x3d, 0x48]);
  });

  it('refuses a picture with more colours than the format holds', () => {
    const portraits = preparePortraits();
    for (let i = 0; i < 63; i++) portraits.chen.rgba.set([i, 0, 0, 255], i * 4);
    expect(() => renderFacesModule(portraits, [], prepareCommander())).toThrow('colours');
  });
});

describe('the hire faces', () => {
  it('are 48 different 64 x 64 pictures of at most 62 colours', () => {
    expect(HIRES).toHaveLength(48);
    for (const face of HIRES) {
      expect([face.w, face.h, face.rgba.length]).toEqual([64, 64, 16384]);
      expect(colours(face)).toBeLessThanOrEqual(62);
    }
    expect(new Set(HIRES.map((f) => f.rgba.join())).size).toBe(48);
  });

  it('keep the shared background in the top corners', () => {
    for (const face of HIRES) for (const x of [0, 63]) expect(get(face, x, 0)).toEqual([...BACKGROUND]);
  });

  it('carry the first sheet\'s collar to the bottom edge, without its dark line', () => {
    for (const face of HIRES.slice(0, 16)) for (const y of [61, 62, 63]) expect(row(face, y)).toEqual(row(face, 60));
  });

  it('give the orange face 30 the skin tone of face 21', () => {
    expect(Math.abs(redness(HIRES[29]) - redness(HIRES[20]))).toBeLessThan(0.05);
  });
});

describe('reduceColours', () => {
  const ramp = (n: number): Pixels => ({ w: n, h: 1, rgba: new Uint8ClampedArray(Array.from({ length: n }, (_, i) => [i, i, i, 255]).flat()) });

  it('leaves a picture that already fits as it is', () => {
    expect(reduceColours(ramp(20), 62)).toEqual(ramp(20));
  });

  it('keeps the background exact and counts it in the limit', () => {
    const picture = ramp(200);
    for (let i = 0; i < 20; i++) picture.rgba.set([...BACKGROUND, 255], i * 4);
    const out = reduceColours(picture, 5);
    expect(colours(out)).toBeLessThanOrEqual(5);
    expect(out.rgba.slice(0, 80)).toEqual(picture.rgba.slice(0, 80));
  });

  it('cuts to the limit and keeps every pixel close to what it was', () => {
    const out = reduceColours(ramp(200), 10);
    expect(colours(out)).toBeLessThanOrEqual(10);
    for (let i = 0; i < 200; i++) expect(Math.abs(out.rgba[i * 4] - i)).toBeLessThanOrEqual(20);
  });
});
