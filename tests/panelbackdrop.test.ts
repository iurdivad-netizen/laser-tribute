import { describe, expect, it } from 'vitest';
import { newWorld } from '../src/core/world/world';
import { PANEL_BACKDROP, drawPanel, type PanelId } from '../src/screens/basepanels';
import { drawSquad } from '../src/screens/squad';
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
  it('names a painting the game has for every building', () => {
    expect(PANEL_BACKDROP.lab).toBe('base_lab');
    expect(PANEL_BACKDROP.barracks).toBe('base_barracks');
    expect(PANEL_BACKDROP.training).toBe('base_training');
    expect(PANEL_BACKDROP.hospital).toBe('base_hospital');
    expect(PANEL_BACKDROP.stock).toBe('equipment_backdrop');
    expect(PANEL_BACKDROP.market).toBe('equipment_backdrop');
    expect(PANEL_BACKDROP.build).toBe('equipment_backdrop');
    expect(PANEL_BACKDROP.wait).toBe('story_camp');
    for (const id of IDS) expect(TITLE_ART_IDS).toContain(PANEL_BACKDROP[id]);
  });

  it('paints and darkens the building painting behind the rows', () => {
    for (const id of IDS) {
      const want = PANEL_BACKDROP[id];
      const { ctx, calls } = record();
      drawPanel(ctx, id, newWorld(1, 'calm'), null, 0, '', ART);
      expect(pictures(calls), id).toContain(want);
      const firstPic = calls.findIndex((c) => c.name === 'drawImage');
      const dim = calls.findIndex((c) => c.name === 'fillRect' && c.fill === BACKDROP_DIM);
      expect(dim, id).toBeGreaterThan(firstPic);
    }
  });

  it('stays black without art', () => {
    const none = record();
    drawPanel(none.ctx, 'stock', newWorld(1, 'calm'), null, 0, '');
    expect(none.calls.find((c) => c.name === 'fillRect')?.fill).toBe(UI.black);
  });

  it('plays the squad screen over its own darkened barracks yard painting', () => {
    expect(TITLE_ART_IDS).toContain('squad_barracks');
    const { ctx, calls } = record();
    drawSquad(ctx, newWorld(1, 'calm'), [], ART);
    expect(new Set(pictures(calls))).toEqual(new Set(['squad_barracks'])); // the picture plus its mirrored sides
    const dim = calls.findIndex((c) => c.name === 'fillRect' && c.fill === BACKDROP_DIM);
    expect(dim).toBeGreaterThan(calls.findIndex((c) => c.name === 'drawImage'));
  });

  it('keeps the squad screen black without art', () => {
    const none = record();
    drawSquad(none.ctx, newWorld(1, 'calm'), []);
    expect(none.calls.find((c) => c.name === 'fillRect')?.fill).toBe(UI.black);
  });
});
