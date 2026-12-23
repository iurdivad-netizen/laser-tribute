import type { FaceName, Pixels, Portrait } from '../src/art/facemix';
export function preparePortraits(): Record<FaceName, Portrait>;
export function prepareHires(): Pixels[];
export function prepareCommander(): Pixels;
export function reduceColours(pixels: Pixels, limit: number): Pixels;
export function renderFacesModule(portraits: Record<FaceName, Portrait>, hires: Pixels[], commander: Pixels): string;
