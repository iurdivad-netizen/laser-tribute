/** Ten more floor decals, two for each theme, painted like the first thirteen (see prop-paint.mjs): flat, no outline, close to the floor tones. */
import { paint } from './prop-paint.mjs';

const SCORCH = (() => {
  const p = paint(16);
  p.ell(8, 8, 5, 4, 'c').ell(8, 8, 3, 2, 'd');
  [[2, 7], [3, 11], [13, 5], [12, 12], [7, 2], [9, 14], [14, 9]].forEach(([x, y]) => p.px(x, y, 'e'));
  return p.rows();
})();

const PAINT = (() => {
  const p = paint(16);
  p.rect(1, 7, 4, 2, 'c').rect(7, 7, 4, 2, 'c').rect(13, 7, 2, 2, 'c');
  p.rect(1, 8, 4, 1, 'd').rect(7, 8, 4, 1, 'd').px(9, 7, 'd').px(2, 7, 'd');
  return p.rows();
})();

const SAWDUST = (() => {
  const p = paint(16);
  [[2, 3], [4, 2], [6, 4], [9, 3], [12, 4], [3, 7], [7, 8], [10, 7], [13, 9], [2, 11], [5, 12], [9, 12], [12, 13], [7, 5]].forEach(([x, y], i) => p.px(x, y, i % 3 ? 'c' : 'd'));
  return p.rows();
})();

const BOARD = (() => {
  const p = paint(16);
  p.rect(2, 5, 6, 3, 'c').rect(8, 7, 6, 3, 'c');
  p.rect(2, 5, 6, 1, 'e').rect(8, 7, 6, 1, 'e').rect(2, 7, 6, 1, 'd').rect(8, 9, 6, 1, 'd');
  p.px(3, 6, 'n').px(12, 8, 'n').px(8, 6, 'd');
  return p.rows();
})();

const LEAK = (() => {
  const p = paint(16);
  p.ell(8, 9, 4, 3, 'c').ell(11, 6, 1, 1, 'c').sides('d', 'd').ell(7, 8, 2, 1, 'e');
  p.px(11, 4, 'c').px(11, 3, 'd');
  return p.rows();
})();

const BOLTS = (() => {
  const p = paint(16);
  [[3, 4], [9, 3], [12, 9], [5, 11], [8, 8]].forEach(([x, y]) => p.rect(x, y, 2, 2, 'c').px(x, y, 'e'));
  return p.rows();
})();

const SHARDS = (() => {
  const p = paint(16);
  [[4, 5], [9, 3], [11, 10], [6, 11]].forEach(([x, y]) => p.rect(x, y, 1, 3, 'c').px(x, y, 'L').px(x + 1, y + 2, 'd'));
  return p.rows();
})();

const BONES = (() => {
  const p = paint(16);
  p.rect(3, 11, 8, 1, 'c').px(2, 10, 'c').px(2, 12, 'c').px(11, 10, 'c').px(11, 12, 'c').rect(3, 12, 8, 1, 'd');
  p.ell(11, 5, 2, 2, 'c').px(10, 5, 'd').px(12, 5, 'd').px(11, 7, 'd');
  [[4, 7], [5, 6], [6, 6], [7, 7]].forEach(([x, y]) => p.px(x, y, 'e'));
  return p.rows();
})();

const WEB = (() => {
  const p = paint(16);
  for (let t = 1; t <= 9; t++) p.px(1 + t, 1, 'c').px(1, 1 + t, 'c').px(1 + t, 1 + t, 'd');
  for (let y = 1; y < 16; y++) for (let x = 1; x < 16; x++) {
    const r = Math.hypot(x - 1, y - 1);
    if ((r >= 3 && r < 3.7) || (r >= 6 && r < 6.7)) p.px(x, y, 'd');
  }
  return p.rows();
})();

const ASH = (() => {
  const p = paint(16);
  p.ell(8, 9, 4, 2, 'c').ell(7, 8, 2, 1, 'e');
  [[3, 6], [12, 7], [5, 13], [11, 12], [8, 5], [13, 10]].forEach(([x, y]) => p.px(x, y, 'd'));
  return p.rows();
})();

export const DECAL_IMAGES = {
  decal_scorch: { palette: { c: '#14151a', d: '#0c0d10', e: '#2a2c34' }, rows: SCORCH },
  decal_paint: { palette: { c: '#6b5f2a', d: '#4a431e' }, rows: PAINT },
  decal_sawdust: { palette: { c: '#8a6e48', d: '#5e4a30' }, rows: SAWDUST },
  decal_board: { palette: { c: '#5a4026', d: '#3a2816', e: '#7a5a38', n: '#a8a090' }, rows: BOARD },
  decal_leak: { palette: { c: '#1c4a46', d: '#10302e', e: '#2f7a70' }, rows: LEAK },
  decal_bolts: { palette: { c: '#4a5260', e: '#8a96a8' }, rows: BOLTS },
  decal_shards: { palette: { c: '#3fb4c8', L: '#bff4ff', d: '#1e6676' }, rows: SHARDS },
  decal_bones: { palette: { c: '#77725f', d: '#3a372d', e: '#57533f' }, rows: BONES },
  decal_web: { palette: { c: '#6a6e76', d: '#42454c' }, rows: WEB },
  decal_ash: { palette: { c: '#3c3a38', d: '#2a2827', e: '#5a5754' }, rows: ASH },
};
