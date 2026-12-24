import { describe, expect, it } from 'vitest';
import { Atlas, type CanvasLike } from '../src/art/atlas';
import { corpseLook } from '../src/art/corpse';
import { corpsePose } from '../src/art/corpse';
import { FIGURE_W, RISE, figureMask, overhang, soldierFigure, unitFigure } from '../src/art/figure';
import { createMission, MISSIONS } from '../src/core/missions';
import type { Facing } from '../src/core/types';
import { createUiState } from '../src/input/uiState';
import { createCamera, setZoom, tileToScreen } from '../src/render/camera';
import { Effects } from '../src/render/effects';
import { unitAtScreen } from '../src/render/hit';
import { drawGame } from '../src/render/renderer';
import { computeLayout } from '../src/ui/layout';
import { corridorRows, makeState } from './helpers';

const ROLES: ('officer' | 'rusher' | 'flanker' | 'sniper')[] = ['officer', 'rusher', 'flanker', 'sniper'];
const VIEWS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

describe('enemy role figures', () => {
  it('give every role its own body in every view, unlike the plain enemy and the other roles', () => {
    for (const view of VIEWS) {
      const bodies = ['enemy' as const, ...ROLES].map((side) => soldierFigure(side, view, 'rifle').pixels.join('|'));
      expect(new Set(bodies).size, `${view}`).toBe(ROLES.length + 1);
    }
  });

  it('are picked by the role of an enemy, and never for a soldier of the squad', () => {
    for (const role of ROLES) {
      expect(unitFigure('enemy', 4 as Facing, 'rifle', role).figure.name).toBe(`${role}_rifle_s`);
      expect(unitFigure('player', 4 as Facing, 'rifle', role).figure.name).toBe('squad_rifle_s');
    }
    expect(unitFigure('enemy', 4 as Facing, 'rifle').figure.name).toBe('enemy_rifle_s');
  });

  it('are what the map draws for an enemy with a role', () => {
    const state = createMission(MISSIONS[0], 1);
    const enemy = state.units.find((u) => u.side === 'enemy')!;
    enemy.role = 'officer';
    const soldier = state.units.find((u) => u.side === 'player')!;
    enemy.pos = { x: soldier.pos.x, y: soldier.pos.y - 1 }; // right beside a soldier, so in view
    class FakeCanvas implements CanvasLike {
      constructor(public width: number, public height: number) {}
      getContext() { return { fillStyle: '', fillRect() {} }; }
    }
    const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true }) as unknown as CanvasRenderingContext2D;
    const atlas = new Atlas((w, h) => new FakeCanvas(w, h));
    const names: string[] = [];
    const real = atlas.drawImage.bind(atlas);
    atlas.drawImage = (c, figure, x, y, o) => { names.push(figure.name); return real(c, figure, x, y, o); };
    drawGame(ctx, state, createUiState('p1'), new Effects(), 0, atlas);
    expect(names.some((n) => n.startsWith('officer_'))).toBe(true);
  });

  it('are what a click on an enemy with a role is tested against', () => {
    const layout = computeLayout(480, 400, 1);
    const state = createMission(MISSIONS[0], 1);
    const camera = setZoom(createCamera(layout, state.width, state.height), 'whole', layout, state.width, state.height);
    const enemy = state.units.find((u) => u.side === 'enemy')!;
    const soldier = state.units.find((u) => u.side === 'player')!;
    enemy.pos = { x: soldier.pos.x, y: soldier.pos.y - 1 };
    // a pixel that a role figure fills and the plain enemy does not, in any role and facing
    let hit: { role: (typeof ROLES)[number]; facing: Facing; i: number } | null = null;
    for (const role of ROLES) for (const facing of [0, 1, 2, 3, 4] as const) {
      const own = unitFigure('enemy', facing, enemy.weapon, role);
      const plain = unitFigure('enemy', facing, enemy.weapon);
      const a = figureMask(own.figure, own.flip);
      const b = figureMask(plain.figure, plain.flip);
      const out = overhang(own.figure);
      const i = a.findIndex((v, n) => v === 1 && b[n] === 0 && n % FIGURE_W >= out && n % FIGURE_W < out + 16); // over his own tile
      if (!hit && i >= 0) hit = { role, facing, i };
    }
    expect(hit).not.toBeNull();
    enemy.role = hit!.role;
    enemy.facing = hit!.facing;
    const s = tileToScreen(camera, layout, state.width, state.height, enemy.pos);
    const k = s.tile / 16;
    const x = s.x + ((hit!.i % FIGURE_W) - overhang({ width: FIGURE_W }) + 0.5) * k;
    const y = s.y + (Math.floor(hit!.i / FIGURE_W) - RISE + 0.5) * k;
    expect(unitAtScreen(state, camera, layout, x, y, (u) => u.id === enemy.id)?.id).toBe(enemy.id);
  });

  it('are what lies on the floor when an enemy with a role dies', () => {
    for (const role of ROLES) {
      const s = makeState(corridorRows('..E..'));
      const u = s.units[0];
      u.alive = false;
      u.role = role;
      s.explored = s.explored.map((row) => row.map(() => true));
      expect(corpseLook(s, u).image.name).toMatch(new RegExp(`^corpse_${role}_(left|right)\\d$`));
    }
  });
});

describe('the prisoner', () => {
  const at = (side: 'player' | 'enemy', facing: Facing) => unitFigure(side, facing, 'pistol', 'captive', 'Voss').figure;
  const blue = (p: string | null) => p !== null && parseInt(p.slice(5, 7), 16) - parseInt(p.slice(1, 3), 16) > 40;

  it('wears a prison suit and carries nothing, before and after the rescue', () => {
    for (const facing of [0, 1, 2, 3, 4] as const) {
      const f = at('enemy', facing);
      expect(at('player', facing)).toBe(f);
      expect(unitFigure('enemy', facing, 'rifle', 'captive').figure.pixels).toEqual(f.pixels); // whatever his weapon says
      expect(f.pixels.some(blue), `${facing}`).toBe(false);
    }
    expect(corpsePose('captive', 0, 'left').pixels).not.toEqual(corpsePose('squad', 0, 'left').pixels);
  });
});
