// Writes every allowed face (see src/art/facemix.ts) to one contact sheet, to judge the swaps by eye.
// usage: node scripts/mix-faces.mjs <sheet.png>
import { writeFileSync } from 'node:fs';
import { allowedPicks, canvas, get, mixFace, set } from '../src/art/facemix.ts';
import { encodePng } from './art-lib.mjs';
import { preparePortraits } from './build-faces.mjs';

const file = process.argv[2];
if (!file) throw new Error('usage: node scripts/mix-faces.mjs <sheet.png>');
const portraits = preparePortraits();
const picks = allowedPicks();
const columns = 20;
const scale = 2;
const cell = 64 * scale + 4;
const sheet = canvas(columns * cell, Math.ceil(picks.length / columns) * cell, [120, 120, 120]);
picks.forEach((pick, n) => {
  const face = mixFace(portraits, pick);
  const ox = (n % columns) * cell + 2;
  const oy = Math.floor(n / columns) * cell + 2;
  for (let y = 0; y < 64 * scale; y++) for (let x = 0; x < 64 * scale; x++) {
    set(sheet, ox + x, oy + y, get(face, Math.floor(x / scale), Math.floor(y / scale)), sheet.w);
  }
});
writeFileSync(file, encodePng(sheet));
console.log(`wrote ${file}: ${picks.length} faces`);
