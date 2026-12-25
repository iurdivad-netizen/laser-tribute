/** The baked audio, made by `npm run audio`: `<name>-<take>.mp3` for effects, `<name>.mp3` for music, jingles and stingers. */
const FILES = import.meta.glob<string>('./files/*.mp3', { eager: true, query: '?url', import: 'default' });

/** The addresses of every take of a sound. */
export const takesOf = (name: string): string[] =>
  Object.keys(FILES).filter((p) => p === `./files/${name}.mp3` || new RegExp(`^\\./files/${name}-\\d+\\.mp3$`).test(p)).sort().map((p) => FILES[p]);

/** Reads the bytes behind an address. */
export type Loader = (url: string) => Promise<ArrayBuffer>;

export function browserLoader(): Loader | null {
  if (typeof window === 'undefined') return null;
  return async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.arrayBuffer();
  };
}
