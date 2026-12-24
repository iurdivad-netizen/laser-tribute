import { writeFileSync } from 'node:fs';
import { buildImageData, renderImagesModule, renderSmokeModule } from './figures-lib.mjs';

const images = buildImageData('art-src/pixellab');
writeFileSync('src/art/images.generated.ts', renderImagesModule(images));
console.log(`wrote src/art/images.generated.ts: ${Object.keys(images.images).length} images`);

writeFileSync('src/art/smoke.generated.ts', renderSmokeModule('art-src/pixellab'));
console.log('wrote src/art/smoke.generated.ts');
