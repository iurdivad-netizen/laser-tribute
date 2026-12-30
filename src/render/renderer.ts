import { isSpawner } from '../core/creatures';
import { drawFireFx, fireFxFrame, fireFxReady } from './firefx';
import type { SpriteName } from '../art/sprites';
import { Atlas } from '../art/atlas';
import { HEAD_RISE, riseOf, unitFigure, type Figure, overhang } from '../art/figure';
import { FALL_MS, HYBRID_RISE, HYBRID_SHADOW, SOLDIER_SHADOW, SPAWNER_FRAME_MS, creatureFigure, flashed, isHybrid } from '../art/creatures';
import { ARMOUR_PIP, pipPositions, rankPips } from '../art/sprite';
import { fittingImage } from '../art/fittings';
import { INLAY_TILES, inlayImage } from '../art/inlays';
import { CAP_ROWS } from '../art/walls';
import { corpseLook, hash, spreadingPool } from '../art/corpse';
import { cellHash, decalFor, doorImage, itemImage, propFor, roomFloor, themeFor, wallImage } from '../art/theme';
import { CONFIG, CREATURES, THROWABLES } from '../core/config';
import { isSquad } from '../core/factions';
import { EXIT_RADIUS } from '../core/objectives';
import type { GameState, Pos, Unit } from '../core/types';
import { visibleGrid } from '../core/vision';
import { chebyshev, distance, posEq } from '../core/geometry';
import type { UiState } from '../input/uiState';
import { clearArea, type Layout } from '../ui/layout';
import { textWidth } from '../ui/font';
import { drawText } from '../ui/text';
import { type Camera, createCamera, originOf } from './camera';
import type { Effects } from './effects';
import { DEFAULT_LAYOUT, type PanelExtras, actionCost, drawPanel } from './panel';
import { drawCard } from './card';
import { drawLight, shadeFloor, shadeProp } from './lighting';
import { sceneryOf } from './scenery';
import { wallMask } from './wallmask';
import { RANGE_COLORS, blastTiles, blastVictims, hitLabels, rangeTiles } from './ranges';
import { SMOKE } from '../art/smoke.generated';

const T = CONFIG.tileSize;

/** The atlas the game draws with (also used by the dev gallery). */
export const defaultAtlas = new Atlas();

const COLORS = {
  select: '#ffe14d',
  pip: '#ffe14d',
  scan: '#ff4d4d',
  armour: '#4da6ff',
};

/** The pip over an enemy that has a role: an officer is gold, a sniper cyan, a rusher orange, a flanker purple. */
const ROLE_COLORS = { officer: '#ffd24d', sniper: '#4dd2ff', rusher: '#ff8a2e', flanker: '#c46bff', riftstalker: '#3aa6a0', broodwarden: '#c97d1e', portal: '#9a4dff', egg: '#d99a2b', generator: '#ff5a5a', captive: '#7dff9a' } as const;

/** How strongly a soldier in smoke is drawn again over it. */
const SMOKE_GHOST = 0.45;

/** The one cloud picture and its quarter turns (it is square): with the mirroring, eight clouds instead of one. */
const SMOKES = [SMOKE];
for (let i = 1; i < 4; i++) {
  const from = SMOKES[i - 1];
  const n = from.width;
  SMOKES.push({ ...from, name: `smoke_${i}`, pixels: from.pixels.map((_, p) => from.pixels[(n - 1 - (p % n)) * n + Math.floor(p / n)]) });
}

/** The floor at a tile, in the pattern of its room; under the ragged edge of a wall, that of an explored room beside it. */
function floorAt(state: GameState, x: number, y: number): Figure {
  const { rooms } = sceneryOf(state);
  let room = rooms[y][x];
  if (!room && state.tiles[y][x].kind === 'wall') {
    for (const [nx, ny] of [[x, y + 1], [x, y - 1], [x + 1, y], [x - 1, y]]) if (state.explored[ny]?.[nx]) room ??= rooms[ny][nx];
  }
  return roomFloor(themeFor(state), room?.id ?? null, x, y);
}

function tileFigure(state: GameState, x: number, y: number): Figure {
  const tile = state.tiles[y][x];
  if (tile.kind === 'wall') return wallImage(themeFor(state), wallMask(state, x, y), x, y);
  // a door as the player last saw it; the wall it stands in runs up and down when there is wall above it
  const above = state.tiles[y - 1]?.[x];
  if (tile.kind === 'door') return doorImage(themeFor(state), !!above && above.kind === 'wall' && !above.low, state.doorMemory[y][x]);
  return floorAt(state, x, y);
}

/** Where the map and the panel are on the screen, and which part of the map is shown. */
export interface MissionView {
  layout: Layout;
  camera: Camera;
}

/** The view of a 480x400 window with the whole map in sight (used when no view is given, e.g. in tests). */
export function defaultView(state: GameState): MissionView {
  return { layout: DEFAULT_LAYOUT, camera: createCamera(DEFAULT_LAYOUT, state.width, state.height) };
}

const heldViews = new WeakMap<GameState, GameState>();

/**
 * The state to draw while a lob that will break doors is in the air: the doors still stand, and the player sees and
 * has explored only what he could with them there.
 */
function beforeBlast(state: GameState, effects: Effects, now: number): GameState {
  const held = effects.heldDoors(now);
  if (!held.length) return state;
  let view = heldViews.get(state);
  if (!view) {
    const tiles = state.tiles.map((row) => [...row]);
    const doorMemory = state.doorMemory.map((row) => [...row]);
    for (const { at, open } of held) {
      tiles[at.y][at.x] = { kind: 'door', open };
      doorMemory[at.y][at.x] = open;
    }
    view = { ...state, tiles, doorMemory };
    const before = held[0].explored;
    if (before) {
      const visible = visibleGrid(view, 'player');
      view.explored = before.map((row, y) => row.map((known, x) => known || visible[y][x]));
    }
    heldViews.set(state, view);
  }
  return view;
}

export function drawGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  ui: UiState,
  effects: Effects,
  now: number,
  art: Atlas = defaultAtlas,
  view: MissionView = defaultView(state),
  extras?: PanelExtras,
): void {
  const { layout, camera } = view;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, layout.width, layout.height);

  // the world is drawn in 16-pixel tile coordinates through the camera, clipped to the map rectangle
  const origin = originOf(camera, layout, state.width, state.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(layout.map.x, layout.map.y, layout.map.w, layout.map.h);
  ctx.clip();
  const shake = effects.shakeOffset(now); // the view shakes; the game state and the clip do not
  ctx.translate(origin.x + shake.x, origin.y + shake.y);
  ctx.scale(origin.tile / T, origin.tile / T);

  state = beforeBlast(state, effects, now);
  const visible = visibleGrid(state, 'player');
  const scenery = sceneryOf(state);
  const inlaid = (x: number, y: number): Figure | null => {
    const spot = scenery.inlays.find((i) => x >= i.x && x < i.x + INLAY_TILES && y >= i.y && y < i.y + INLAY_TILES);
    return spot ? inlayImage(themeFor(state), x - spot.x, y - spot.y) : null;
  };

  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      if (!state.explored[y][x]) continue;
      const tile = state.tiles[y][x];
      if (tile.kind === 'wall' && tile.low) {
        // a prop: the floor under it, then the prop of the theme
        art.drawImage(ctx, floorAt(state, x, y), x * T, y * T);
        shadeFloor(ctx, state, x, y);
        shadeProp(ctx, x, y);
        const prop = propFor(themeFor(state), tile.prop ?? 0, x, y, scenery.rooms[y][x]?.id ?? null);
        // a tall prop overhangs the tile above, but not into one the player has not seen (the fog would black it out in a cut)
        const overhang = prop.height > T && !(y > 0 && state.explored[y - 1][x]);
        if (overhang) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(x * T, y * T, T, T);
          ctx.clip();
        }
        art.drawImage(ctx, prop, x * T, y * T - (prop.height - T));
        if (overhang) ctx.restore();
      } else {
        // the floor shows round a door and past the ragged edge of rock
        if (tile.kind === 'door' || (tile.kind === 'wall' && themeFor(state) === 'cave')) art.drawImage(ctx, floorAt(state, x, y), x * T, y * T);
        art.drawImage(ctx, tileFigure(state, x, y), x * T, y * T);
        const fitting = scenery.fittings[y][x];
        if (fitting !== null && state.explored[y + 1][x]) art.drawImage(ctx, fittingImage(themeFor(state), fitting), x * T, y * T + CAP_ROWS);
        if (tile.kind === 'floor') {
          const decal = inlaid(x, y) ?? decalFor(themeFor(state), x, y);
          if (decal) art.drawImage(ctx, decal, x * T, y * T);
          shadeFloor(ctx, state, x, y);
        }
      }
    }
  }
  // the light: bright by the squad, fading with distance, dark where the player has been but cannot see now
  drawLight(ctx, state, visible, effects.reducedMotion ? 0 : now);

  const drawItems = (on: (p: Pos) => boolean): void => {
    for (const item of state.items) {
      if (visible[item.pos.y][item.pos.x] && on(item.pos)) art.drawImage(ctx, itemImage(item.kind), item.pos.x * T, item.pos.y * T);
    }
  };
  drawItems(() => true);

  // What the selected soldier could shoot or throw at (a faint tint on explored tiles), and the blast of a throw at the
  // hovered tile; under the corpses and the units.
  const selected = ui.selectedId ? state.units.find((u) => u.id === ui.selectedId && u.alive && u.side === 'player') : undefined;
  const aiming = selected && state.turn === 'player' && (ui.mode === 'snap' || ui.mode === 'aimed' || ui.mode === 'throw');
  let blastAt: { x: number; y: number } | null = null;
  if (selected && aiming) {
    const kind = ui.mode === 'throw' ? 'throw' : 'shot';
    const reach = rangeTiles(kind, state, selected);
    ctx.fillStyle = RANGE_COLORS[kind];
    for (const p of reach) if (state.explored[p.y][p.x]) ctx.fillRect(p.x * T, p.y * T, T, T);
    const hover = ui.hover;
    if (kind === 'throw' && hover && reach.some((p) => p.x === hover.x && p.y === hover.y)) {
      blastAt = hover;
      ctx.fillStyle = RANGE_COLORS.blast[selected.throwable];
      for (const p of blastTiles(state, hover, THROWABLES[selected.throwable].radius)) {
        if (state.explored[p.y][p.x]) ctx.fillRect(p.x * T, p.y * T, T, T);
      }
    }
  }

  // Corpses first, in their own pass, so a living unit standing on (or sliding past) a corpse is drawn on top of it.
  const falling = (u: Unit): boolean => (isHybrid(u.role) || !creatureFigure(u.role)) && effects.unitAct(u.id, now).pose === 'fall';
  for (const u of state.units) {
    if (u.alive || effects.standing(u.id, now) || falling(u) || !visible[u.pos.y][u.pos.x]) continue;
    const { image, dx, dy, head, body } = corpseLook(state, u);
    if (body) {
      art.drawImage(ctx, image, u.pos.x * T - overhang(image), u.pos.y * T - riseOf(image), body);
      // it falls on the weapon it leaves, and covers the tiles round it: whatever lies there shows on top
      drawItems((p) => Math.abs(p.x - u.pos.x) <= 1 && (p.y === u.pos.y || p.y === u.pos.y - 1));
      continue;
    }
    // a lying soldier is two tiles long; corpseLook only picks tiles the player has explored
    art.drawImage(ctx, image, (u.pos.x + dx) * T, (u.pos.y + dy) * T);
    if (head) drawItems((p) => p.x === u.pos.x && p.y === u.pos.y); // the weapon he leaves lies on top
  }

  // fire is drawn row by row with the units, over whoever stands in it or just behind it, smoke over everyone; on every
  // tile the player has explored (smoke tiles themselves are never 'visible', and the player threw them)
  const fires = state.hazards
    .filter((h) => h.kind === 'fire' && state.explored[h.pos.y][h.pos.x] && !effects.veiled(h.pos, now))
    .sort((a, b) => a.pos.y - b.pos.y);
  let nextFire = 0;
  const drawFiresAbove = (row: number): void => {
    ctx.globalAlpha = 1;
    for (; nextFire < fires.length && fires[nextFire].pos.y < row; nextFire++) {
      const h = fires[nextFire];
      if (fireFxReady('burning_e')) {
        // the pixelfx flames, each tile a little out of step with its neighbours so they do not flicker together
        const frame = fireFxFrame('burning_e', now + (h.pos.x * 7 + h.pos.y * 13) * 41, true);
        drawFireFx(ctx, 'burning_e', frame, h.pos.x * T + T / 2, h.pos.y * T + T - 2, false, 1);
      } else {
        art.draw(ctx, `fire_${Math.floor(now / 200) % 2}` as SpriteName, h.pos.x * T, h.pos.y * T);
      }
    }
  };

  effects.drawDust(ctx, now);

  // Living units in order of tile row, the lowest row last, so a figure in front covers the one behind it (and the wall
  // its head overlaps). The sort is stable: units on one row keep their list order.
  const spawnerFrame = Math.floor(now / SPAWNER_FRAME_MS); // the screen is redrawn at least this often
  const figureOf = (u: Unit) => {
    let act = effects.unitAct(u.id, now);
    let facing = act.facing ?? u.facing;
    if (!creatureFigure(u.role)) {
      if (act.pose === 'fall') {
        // he goes down the way his body will lie
        facing = ({ left: 2, right: 6, up: 4, curled: 2 } as const)[corpseLook(state, u).head!];
      } else if (act.pose === 'stand') {
        // on the alert or about to shoot he aims; else he breathes, each in his own time
        const aims = u.alert || (aiming && u === selected && ui.mode !== 'throw');
        const age = effects.reducedMotion ? 0 : now + (hash(u.id) % 8) * 300;
        act = { ...act, pose: aims ? 'aim' : 'stand', age };
      }
    }
    const f = unitFigure(u.side, facing, u.weapon, u.role, u.name, act, spawnerFrame);
    return effects.hurt(u.id, now) ? { ...f, figure: flashed(f.figure) } : f;
  };
  // the riftstalker's cloak: it shimmers, half gone, while it is out of the range from which a shot finds it well
  const squad = state.units.filter((o) => o.alive && isSquad(o));
  const cloakOf = (u: Unit): number => {
    if (u.role !== 'riftstalker' || effects.hurt(u.id, now) || ['fire', 'fall'].includes(effects.unitAct(u.id, now).pose)) return 1;
    if (squad.some((o) => distance(o.pos, u.pos) <= CREATURES.riftstalker.cloakRange)) return 1;
    return effects.reducedMotion ? 0.55 : 0.55 + 0.1 * Math.sin(now / 260);
  };
  // the egg or portal a kill leaves waits until the one it grows from has fallen
  const early = (u: Unit): boolean =>
    isSpawner(u) && state.units.some((o) => !o.alive && o.pos.x === u.pos.x && o.pos.y === u.pos.y && effects.standing(o.id, now));
  const living = state.units
    .filter((u) => (u.alive || effects.standing(u.id, now) || falling(u)) && !early(u) && !(u.side === 'enemy' && !visible[u.pos.y][u.pos.x]))
    .sort((p, q) => p.pos.y - q.pos.y);
  let selectedAt: { x: number; y: number } | null = null;
  const statuses: (() => void)[] = []; // pips, bars and alert marks, drawn after the last flame so none hides them
  // while a soldier moves or opens doors his comrades are see-through, so the map behind them shows (their heads also stop catching clicks, see App.figureAt)
  const fadeOthers = !!selected && state.status === 'playing' && state.turn === 'player' && (ui.mode === 'move' || ui.mode === 'door');
  for (const u of living) {
    drawFiresAbove(u.pos.y);
    ctx.globalAlpha = fadeOthers && u.side === 'player' && u.id !== selected!.id ? 0.5 : 1;
    const off = effects.unitOffset(u.id, now);
    const x0 = Math.round(u.pos.x * T + off.x); // the top-left of the tile the feet stand on
    const y0 = Math.round(u.pos.y * T + off.y);
    const { figure, flip } = figureOf(u);
    const solid = ctx.globalAlpha;
    if (!creatureFigure(u.role) && !falling(u)) {
      ctx.globalAlpha = 0.35 * solid;
      art.drawImage(ctx, SOLDIER_SHADOW, x0 - overhang(SOLDIER_SHADOW), y0 + T - 7);
      ctx.globalAlpha = solid;
    }
    if (isHybrid(u.role)) {
      ctx.globalAlpha = 0.35 * solid;
      art.drawImage(ctx, HYBRID_SHADOW, x0 - overhang(HYBRID_SHADOW), y0 + T - 6);
      ctx.globalAlpha = cloakOf(u) * solid;
    }
    const lie = falling(u) && !isHybrid(u.role) ? corpseLook(state, u) : null;
    // a falling soldier slides to the middle of the two tiles his body will lie over
    const part = lie ? Math.min(1, effects.unitAct(u.id, now).age / FALL_MS) : 0;
    const slide = (d: number, long: boolean): number => (long ? Math.round((T / 2) * part) * (d || 1) : 0);
    if (lie) art.drawImage(ctx, spreadingPool(lie.image, lie.pose!, part), x0 + lie.dx * T, y0 + lie.dy * T);
    const [sx, sy] = lie ? [slide(lie.dx, lie.image.width > T), slide(lie.dy, lie.image.height > T)] : [0, 0];
    art.drawImage(ctx, figure, x0 - overhang(figure) + sx, y0 - riseOf(figure) + sy, { flip });
    ctx.globalAlpha = solid;
    if (falling(u)) continue; // no marks over the dying
    const cx = x0 + T / 2;

    const alpha = ctx.globalAlpha;
    statuses.push(() => {
      ctx.globalAlpha = alpha;
      // The status stack (pips, bar, alert mark) floats above the head; for a unit on the first walkable row there is no
      // room above the map's top edge, so the stack is pushed down over the head instead of being clipped away.
      const taller = (isHybrid(u.role) ? HYBRID_RISE[u.role] : creatureFigure(u.role) ? T : HEAD_RISE) - HEAD_RISE;
      const shift = Math.max(0, -(y0 - HEAD_RISE - taller - (u.alert ? 13 : 9))) - taller;
      if (u.side === 'enemy' && u.role) {
        ctx.fillStyle = ROLE_COLORS[u.role];
        ctx.fillRect(x0 + ARMOUR_PIP.x, y0 + ARMOUR_PIP.y + shift, ARMOUR_PIP.w, ARMOUR_PIP.h);
      }
      if (u.side === 'player') {
        ctx.fillStyle = COLORS.pip;
        for (const p of pipPositions(rankPips(u.rank))) ctx.fillRect(x0 + p.x, y0 + p.y + shift, 1, 2);
        if (u.gadget === 'armour') {
          ctx.fillStyle = COLORS.armour;
          ctx.fillRect(x0 + ARMOUR_PIP.x, y0 + ARMOUR_PIP.y + shift, ARMOUR_PIP.w, ARMOUR_PIP.h);
        }
      }

      const barY = y0 - HEAD_RISE - 6 + shift; // the bar's bottom is 4 px above the top of the figure
      if (u.alive && (u.id === ui.selectedId || u.hp < u.maxHp)) {
        // only the selected unit (which also marks who is selected) and the hurt ones show their health
        ctx.fillStyle = '#000';
        ctx.fillRect(cx - 6, barY, 12, 2);
        ctx.fillStyle = '#7dff9a';
        ctx.fillRect(cx - 6, barY, (12 * u.hp) / u.maxHp, 2);
      }
      if (u.alert) {
        drawText(ctx, '!', cx + 8, barY - 7, COLORS.select);
      }
    });
    if (u.id === ui.selectedId) selectedAt = { x: u.pos.x * T, y: u.pos.y * T };
  }
  drawFiresAbove(Infinity);
  const goal = state.objective;
  if (goal?.kind === 'rescue' && state.units.some((u) => u.id === goal.target && u.alive && u.side === 'player')) {
    // where the freed prisoner has to be brought
    const size = (2 * EXIT_RADIUS + 1) * T;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ROLE_COLORS.captive;
    ctx.strokeRect((goal.exit.x - EXIT_RADIUS) * T + 0.5, (goal.exit.y - EXIT_RADIUS) * T + 0.5, size - 1, size - 1);
  }
  for (const draw of statuses) draw();
  const smoke = state.hazards.filter((h) => h.kind === 'smoke' && state.explored[h.pos.y][h.pos.x] && !effects.veiled(h.pos, now));
  for (const h of smoke) {
    // the cloud is bigger than a tile, so neighbouring smoke tiles run together; each is mirrored, nudged and thinned
    // its own way, so the same puff does not repeat in a grid
    const roll = cellHash(h.pos.x, h.pos.y);
    const dx = ((roll >>> 4) % 7) - 3;
    const dy = ((roll >>> 9) % 5) - 2;
    ctx.globalAlpha = 0.6 + ((roll >>> 14) % 4) * 0.07;
    art.drawImage(ctx, SMOKES[(roll >>> 18) % 4], h.pos.x * T - (SMOKE.width - T) / 2 + dx, h.pos.y * T - (SMOKE.height - T) / 2 + dy, { flip: (roll & 1) === 1 });
  }
  // whoever stands behind flames, or in or beside smoke, shows faintly through, so the squad is not lost in them
  for (const u of living) {
    if (fadeOthers && u.side === 'player' && u.id !== selected!.id) continue; // already see-through; a second layer would undo it
    const inFire = fires.some((h) => h.pos.x === u.pos.x && (h.pos.y === u.pos.y || h.pos.y === u.pos.y + 1));
    if (!inFire && !smoke.some((h) => chebyshev(h.pos, u.pos) <= 1)) continue;
    const { figure, flip } = figureOf(u);
    const off = effects.unitOffset(u.id, now);
    ctx.globalAlpha = SMOKE_GHOST * cloakOf(u);
    art.drawImage(ctx, figure, Math.round(u.pos.x * T + off.x) - overhang(figure), Math.round(u.pos.y * T + off.y) - riseOf(figure), { flip });
  }
  ctx.globalAlpha = 1;
  if (selectedAt) {
    // after every figure, so one standing in front cannot cover the outline of the selected soldier's tile
    ctx.strokeStyle = COLORS.select;
    ctx.strokeRect(selectedAt.x + 0.5, selectedAt.y + 0.5, T - 1, T - 1);
  }

  ctx.fillStyle = COLORS.scan;
  for (const p of state.scanned) {
    if (!visible[p.y][p.x]) ctx.fillRect(p.x * T + 6, p.y * T + 6, 4, 4);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (const p of ui.preview) ctx.fillRect(p.x * T + 6, p.y * T + 6, 4, 4);
  if (ui.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(ui.hover.x * T + 0.5, ui.hover.y * T + 0.5, T - 1, T - 1);
  }

  /** What an action costs, at its tile and never past the edge of the view: red when the soldier has too few AP. */
  const drawCost = (cost: number, at: Pos, dy: number): void => {
    const label = `${cost} AP`;
    const half = textWidth(label) / 2;
    const px = origin.tile / T;
    const view = clearArea(layout);
    const left = (view.x - origin.x) / px;
    const top = (view.y - origin.y) / px;
    const lx = Math.round(Math.min(left + view.w / px - half - 2, Math.max(left + half + 1, at.x * T + T / 2)));
    const ly = Math.ceil(Math.min(top + view.h / px - 10, Math.max(top + 1, at.y * T + dy)));
    drawText(ctx, label, lx + 1, ly + 1, '#000000', 'center');
    drawText(ctx, label, lx, ly, cost > selected!.ap ? '#ff6b6b' : '#ffffff', 'center');
  };
  if (selected && ui.hover && ui.previewCost !== null) drawCost(ui.previewCost, ui.hover, -9);

  if (selected && aiming && ui.mode !== 'throw') {
    // the chance each visible enemy in reach would be hit by the next shot, over the enemy: green when likely, red when not
    for (const { unit: foe, pct } of hitLabels(state, selected, ui.mode as 'snap' | 'aimed')) {
      const label = `${pct}%`;
      const colour = pct >= 60 ? '#7dff7d' : pct >= 35 ? '#ffe14d' : '#ff6b6b';
      const lx = foe.pos.x * T + T / 2;
      const ly = Math.max(0, foe.pos.y * T - 9);
      drawText(ctx, label, lx + 1, ly + 1, '#000000', 'center');
      drawText(ctx, label, lx, ly, colour, 'center');
      // under the target: the hit chance is over it
      if (ui.hover && posEq(foe.pos, ui.hover)) drawCost(actionCost(selected, ui.mode as 'snap' | 'aimed')!, foe.pos, T + 2);
    }
  }

  if (selected && blastAt) {
    // who a throw at the hovered tile would hit: foes in red, friends (the thrower too) in cyan; above the hover outline
    for (const v of blastVictims(state, selected, blastAt)) {
      ctx.strokeStyle = v.friend ? RANGE_COLORS.friend : RANGE_COLORS.foe;
      const inset = v.friend ? 2 : 0; // friends get an inner box, so the selection outline cannot hide it
      ctx.strokeRect(v.unit.pos.x * T + 0.5 + inset, v.unit.pos.y * T + 0.5 + inset, T - 1 - 2 * inset, T - 1 - 2 * inset);
    }
    drawCost(THROWABLES[selected.throwable].apCost, blastAt, -9);
  }

  effects.draw(ctx, now, art);
  ctx.restore();

  drawPanel(ctx, state, ui, now, layout, extras ?? { zoom: camera.zoom, soundOn: true });
  drawCard(ctx, state, ui, layout);
}
