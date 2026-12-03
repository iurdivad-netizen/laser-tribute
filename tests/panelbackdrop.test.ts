import { describe, expect, it } from 'vitest';
import { newWorld } from '../src/core/world/world';
import { PANEL_BACKDROP, drawPanel, type PanelId } from '../src/screens/basepanels';
import { BACKDROP_DIM, TITLE_ART_IDS } from '../src/screens/titleart';
import { UI } from '../src/ui/frame';

interface Call { name: string; args: unknown[]; fill: string }

function record() {
  const calls: Call[] = [];
  const state: Record<string, unknown> = { fillStyle: '' };
  const ctx = new Proxy({}, {
    get: (_t, name: string) => (name in state ? state[name] : (...args: unknown[]) => { calls.push({ name, args, fill: String(state.fillStyle) }); }),
    set: (_t, name: string, v) => { state[name] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const ART = { image: (id: string) => ({ id } as unknown as CanvasImageSource) };
const IDS: PanelId[] = ['lab', 'stock', 'market', 'build', 'barracks', 'training', 'hospital', 'wait'];
const pictures = (calls: Call[]) => calls.filter((c) => c.name === 'drawImage').map((c) => (c.args[0] as { id: string }).id);

describe('the base building backdrops', () => {
  it('names a painting the game has, for the armory tabs and wait', () => {
    expect(PANEL_BACKDROP.stock).toBe('equipment_backdrop');
    expect(PANEL_BACKDROP.market).toBe('equipment_backdrop');
    expect(PANEL_BACKDROP.build).toBe('equipment_backdrop');
    expect(PANEL_BACKDROP.wait).toBe('story_camp');
    for (const id of IDS) if (PANEL_BACKDROP[id]) expect(TITLE_ART_IDS).toContain(PANEL_BACKDROP[id]);
  });

  it('paints and darkens the building painting behind the rows', () => {
    for (const id of IDS) {
      const want = PANEL_BACKDROP[id];
      if (!want) continue;
      const { ctx, calls } = record();
      drawPanel(ctx, id, newWorld(1, 'calm'), null, 0, '', ART);
      expect(pictures(calls), id).toContain(want);
      const firstPic = calls.findIndex((c) => c.name === 'drawImage');
      const dim = calls.findIndex((c) => c.name === 'fillRect' && c.fill === BACKDROP_DIM);
      expect(dim, id).toBeGreaterThan(firstPic);
    }
  });

  it('stays black for a building with no painting yet, and without art', () => {
    const lab = record();
    drawPanel(lab.ctx, 'lab', newWorld(1, 'calm'), null, 0, '', ART);
    expect(lab.calls.find((c) => c.name === 'fillRect')?.fill).toBe(UI.black);
    const none = record();
    drawPanel(none.ctx, 'stock', newWorld(1, 'calm'), null, 0, '');
    expect(none.calls.find((c) => c.name === 'fillRect')?.fill).toBe(UI.black);
  });
});
