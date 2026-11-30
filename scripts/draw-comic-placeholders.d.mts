export interface PlaceholderIo {
  exists(path: string): boolean;
  mkdir(dir: string): void;
  write(path: string, bytes: Uint8Array): void;
}
export function drawPlaceholder(name: string): Uint8Array;
export function writePlaceholders(dir: string, forced: readonly string[], io?: PlaceholderIo): string[];
