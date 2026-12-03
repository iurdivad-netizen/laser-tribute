import type { CampArtIo } from './build-camp-art.mjs';

export const ITEM_ART_NAMES: readonly string[];
export function buildItemManifest(dir: string, io?: CampArtIo): Record<string, string>;
export function renderItemModule(manifest: Record<string, string>): string;
