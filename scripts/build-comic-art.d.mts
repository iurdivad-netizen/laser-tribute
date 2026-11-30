import type { CampArtIo } from './build-camp-art.mjs';

export const COMIC_ART_NAMES: readonly string[];
export function buildComicManifest(dir: string, io?: CampArtIo): Record<string, string>;
export function renderComicModule(manifest: Record<string, string>): string;
