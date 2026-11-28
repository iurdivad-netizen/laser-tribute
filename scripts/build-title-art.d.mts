import type { CampArtIo } from './build-camp-art.mjs';

export const TITLE_ART_NAMES: readonly string[];
export function buildTitleManifest(dir: string, io?: CampArtIo): Record<string, string>;
export function renderTitleModule(manifest: Record<string, string>): string;
