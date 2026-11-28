import { describe, expect, it } from 'vitest';
import { App, type AppOptions } from '../src/app';
import type { Art } from '../src/art/planetimages';
import type { TitleArtId } from '../src/screens/titleart';

const every: Art<TitleArtId> = { image: (id) => ({ id } as unknown as CanvasImageSource) };

/** The ids of the images drawn on the title screen of an app that has no saves. */
function drawn(opts: AppOptions = {}): string[] {
  const app = new App({ clock: () => 0, store: null, campaignStore: null, storyStore: null, ...opts });
  expect(app.screen).toBe('title');
  const names: string[] = [];
  const ctx = new Proxy({}, {
    get: (_t, name: string) => (...args: unknown[]) => { if (name === 'drawImage') names.push((args[0] as { id: string }).id); },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  app.draw(ctx, 0);
  return names;
}

describe('the title art in the app', () => {
  it('draws the painted backdrop on the title', () => {
    expect(drawn({ titleArt: every })[0]).toBe('title_backdrop');
  });

  it('draws no images when a test passes its own stores and no art', () => {
    expect(drawn()).toEqual([]);
  });
});
