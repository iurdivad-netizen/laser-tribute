import { describe, expect, it } from 'vitest';
import type { Art } from '../src/art/planetimages';
import { SCENES } from '../src/core/world/story';
import { drawCampaignEnd } from '../src/screens/end';
import { SCENE_LIFT, drawScene } from '../src/screens/scene';
import { scenePainting, type TitleArtId } from '../src/screens/titleart';

/** Draws with an art source that records what was asked for, and collects every `drawImage` call. */
function painted(draw: (ctx: CanvasRenderingContext2D, art: Art<TitleArtId>) => void) {
  const asked: TitleArtId[] = [];
  const images: unknown[][] = [];
  const picture = {} as CanvasImageSource;
  const ctx = new Proxy({}, {
    get: (_t, k) => (k === 'drawImage' ? (...args: unknown[]) => void images.push(args) : () => undefined),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  draw(ctx, { image: (id) => { asked.push(id); return picture; } });
  return { asked, last: images.at(-1) };
}

describe('the story paintings', () => {
  it('gives every scene one: memorials, the two endings, and the camp for the rest', () => {
    for (const s of SCENES) {
      const want = s.id.startsWith('memorial-') ? 'story_memorial'
        : s.id === 'victory' || s.id === 'krail-escape' ? 'story_victory' : s.id === 'defeat' ? 'story_defeat' : 'story_camp';
      expect(scenePainting(s.id), s.id).toBe(want);
    }
    expect(SCENES.filter((s) => scenePainting(s.id) === 'story_memorial')).toHaveLength(4);
  });

  it('draws the scene painting lifted, so its subject clears the text box', () => {
    const { asked, last } = painted((ctx, art) => drawScene(
      ctx, { speaker: 'RECRUIT', text: 'Hold.', choices: null, skippable: false, painting: 'story_memorial' }, art,
    ));
    expect(asked).toEqual(['story_memorial']);
    expect(last?.slice(1)).toEqual([-80, -SCENE_LIFT, 640, 400]);
  });

  it('draws the victory or the defeat painting behind the end card', () => {
    const view = { missionsWon: 1, missionCount: 3, totalKills: 2, survivors: [], fallen: [] };
    for (const [won, id] of [[true, 'story_victory'], [false, 'story_defeat']] as const) {
      const { asked, last } = painted((ctx, art) => drawCampaignEnd(ctx, { ...view, won }, art));
      expect(asked).toEqual([id]);
      expect(last?.slice(1)).toEqual([-80, 0, 640, 400]);
    }
  });
});
