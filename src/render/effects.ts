import type { Atlas } from '../art/atlas';
import { ATTACK_MS, STAB_LANDS_MS, FALL_MS, type UnitAct } from '../art/creatures';
import { directionTo, frameFor } from '../art/sprite';
import { THROW_AT } from '../art/figure';
import type { SpriteName } from '../art/sprites';
import { CONFIG } from '../core/config';
import { defaultFont, drawText } from '../ui/text';
import { faceToward } from '../core/geometry';
import type { Facing, GameEvent, Pos } from '../core/types';
import { drawFireFx, fireFxDuration, fireFxFrame, fireFxKey, type FireFx, type FireFxKey } from './firefx';

const T = CONFIG.tileSize;

type Effect =
  | { kind: 'move'; unitId: string; from: Pos; to: Pos; start: number; dur: number; eased: boolean; stride: 0 | 1 }
  | { kind: 'hurt'; unitId: string; start: number; dur: number }
  | { kind: 'act'; pose: 'fire' | 'throw' | 'stab' | 'flinch' | 'reload' | 'heal' | 'fall'; unitId: string; facing?: Facing; start: number; dur: number }
  | { kind: 'hold'; unitId: string; start: number; dur: number }
  | { kind: 'veil'; at: Pos[]; start: number; dur: number }
  | { kind: 'door'; at: Pos; open: boolean; explored?: boolean[][]; start: number; dur: number }
  | { kind: 'lob'; from: Pos; to: Pos; start: number; dur: number }
  | { kind: 'impact'; tier: { trauma: number; freeze: number }; start: number; dur: number }
  | { kind: 'kick'; unitId: string; dx: number; dy: number; start: number; dur: number }
  | { kind: 'text'; text: string; px: Pos; colour: string; scale: number; start: number; dur: number }
  | { kind: 'shot'; from: Pos; to: Pos; muzzle?: Pos; hit: boolean; start: number; dur: number }
  | { kind: 'flash'; at: Pos; color: string; start: number; dur: number }
  | { kind: 'sprite'; frames: SpriteName[]; px: Pos; scale: number; fade: boolean; start: number; dur: number }
  | { kind: 'fx'; key: FireFxKey; px: Pos; flip: boolean; start: number; dur: number };

/** What to draw for the effects alive at one moment (pure, so it can be tested). */
export type EffectDraw =
  | { type: 'sprite'; name: SpriteName; x: number; y: number; scale: number; alpha: number }
  | { type: 'line'; from: Pos; to: Pos; hit: boolean; alpha: number }
  | { type: 'rect'; x: number; y: number; w: number; h: number; color: string; alpha: number }
  | { type: 'text'; text: string; x: number; y: number; colour: string; scale: number; alpha: number }
  | { type: 'fx'; key: FireFxKey; frame: number; x: number; y: number; flip: boolean; alpha: number };

/** Who made or took an event, so the effects can colour numbers and leave out what the player cannot see. */
export interface AddContext {
  /** Per event: false when the player cannot see where it happened (no shake, freeze or number). Default: all seen. */
  seen?: boolean[];
  sideOf?: (unitId: string) => 'player' | 'enemy' | undefined;
  hybrid?: (unitId: string) => boolean;
  /** Where a soldier's muzzle is when he fires that way, in pixels from the top left of his tile. */
  muzzle?: (unitId: string, facing: Facing) => Pos | null;
  /** What the player had explored before the command, so a door held up by a lob hides the room behind it. */
  explored?: boolean[][];
}

/** How far a shooter's figure is pushed back by his own shot, and the target's by a hit, in pixels. */
const RECOIL_PX = 3;
const STAGGER_PX = 2;

/** Feedback tiers: the trauma added to the shake and the freeze after an impact, in ms. */
export const FEEL = {
  crit: { trauma: 0.5, freeze: 90 },
  kill: { trauma: 0.4, freeze: 70 },
  stab: { trauma: 0.25, freeze: 40 },
  frag: { trauma: 0.9, freeze: 90 },
  flash: { trauma: 0.3, freeze: 0 },
  arrival: { trauma: 1, freeze: 120 },
} as const;
const TRAUMA_DECAY_PER_S = 1.8;
const MAX_SHAKE_PX = 8;
const MAX_FREEZE_MS = 120;
const STEP_MS = 120;
/** The time between two commands of the enemy's turn that the player sees. */
export const ENEMY_STEP_MS = 300;
/** Two steps this close together are one walk. */
const WALK_GAP_MS = 60;
const HURT_MS = 90;
/** How long a shot pushes the shooter's figure back. */
const FIRE_MS = 150;
/** How long a thrown grenade is in the air: its blast, and the deaths it causes, wait this long. */
export const LOB_MS = 300;
/** pixelfx's dust is pale on the dark floors, so it is drawn faint. */
const DUST_ALPHA = 0.45;
/** How long a throw lasts, the follow-through included. */
const THROW_MS = 300;
/** How long a soldier is rocked by a hit, takes to change a magazine, and kneels to heal. */
const FLINCH_MS = 200;
const RELOAD_MS = 560;
const HEAL_MS = 520;
/** How far below the tile's middle the smoke pop's baked point goes, so its cloud is centred on the tile. */
const SMOKEPOP_DROP = 20;
const FLOAT_MS = 700;
const FLOAT_RISE = 14;
export const easeOutQuad = (p: number): number => 1 - (1 - p) * (1 - p);
export const easeOutCubic = (p: number): number => 1 - (1 - p) ** 3;

/** How far above its tile's centre a soldier's chest is: shots and blows start and end there, not at the feet. */
export const AIM_RAISE = 14;
export const aimPoint = (p: Pos): Pos => ({ x: p.x * T + T / 2, y: p.y * T + T / 2 - AIM_RAISE });
const tilePx = (p: Pos) => ({ x: p.x * T, y: p.y * T });

/** A shot's bright streak: how much of the shot's life it takes to fly to the target, and its length in pixels. */
const SHOT_FLIGHT = 0.55;
const SHOT_MS = 180;
/** When the streak reaches the target, so the hit spark shows as it lands. */
const LANDS_MS = Math.round(SHOT_FLIGHT * SHOT_MS);
const STREAK_PX = 10;
/** How far out from the shooter's chest the muzzle flash sits, in pixels. */
const MUZZLE_OUT = 6;
/** How bright the trail the streak leaves is at first; it fades over the rest of the shot. */
const TRAIL_ALPHA = 0.35;

export class Effects {
  private list: Effect[] = [];
  /** Each unit's last walking step: which leg it used and when it ended. */
  private strides = new Map<string, { stride: 0 | 1; end: number }>();
  /** Set from the reduced-motion preference: no shake and no freeze. */
  reducedMotion = false;
  private trauma = 0;
  private traumaAt = 0;
  // Hit-stop: while real time is inside [freezeStart, freezeEnd) the effects clock stands still. `lost` is the
  // time already frozen, so effects keep their place on the clock when it runs again.
  private freezeStart = 0;
  private freezeEnd = 0;
  private lost = 0;

  /** The effects clock: real time minus the time spent frozen. Every start time and every query goes through it. */
  private clock(now: number): number {
    if (this.freezeEnd > 0 && now >= this.freezeEnd) {
      this.lost += this.freezeEnd - this.freezeStart;
      this.freezeEnd = 0;
    }
    return this.freezeEnd > 0 ? this.freezeStart - this.lost : now - this.lost;
  }

  /** Stops the effects clock for `ms`. A freeze inside a freeze does not stack: the longer end wins. */
  hitStop(now: number, ms: number): void {
    if (this.reducedMotion || ms <= 0) return;
    const end = now + Math.min(ms, MAX_FREEZE_MS);
    if (this.clock(now) !== now - this.lost) {
      this.freezeEnd = Math.max(this.freezeEnd, end);
    } else {
      this.freezeStart = now;
      this.freezeEnd = end;
    }
  }

  /** Adds shake (0 to 1); it decays by itself. */
  addTrauma(now: number, amount: number): void {
    if (this.reducedMotion) return;
    this.trauma = Math.min(1, this.traumaNow(now) + amount);
    this.traumaAt = now;
  }

  private traumaNow(now: number): number {
    return Math.max(0, this.trauma - ((now - this.traumaAt) / 1000) * TRAUMA_DECAY_PER_S);
  }

  /** Whole-pixel offset for the camera view (screen px): trauma squared sets the size, slow sine waves the direction. */
  shakeOffset(now: number): { x: number; y: number } {
    const t = this.traumaNow(now);
    if (t <= 0) return { x: 0, y: 0 };
    const k = t * t * MAX_SHAKE_PX;
    return { x: Math.round(k * Math.sin(now * 0.07)), y: Math.round(k * Math.sin(now * 0.053 + 1.7)) };
  }

  /** True while anything on screen still moves, so the loop knows it must keep drawing. */
  active(now: number): boolean {
    const clock = this.clock(now);
    return this.freezeEnd > 0 || this.list.some((e) => clock < e.start + e.dur) || this.traumaNow(now) > 0;
  }

  private sprite(frames: SpriteName[], px: Pos, start: number, dur: number, opts: { scale?: number; fade?: boolean } = {}): void {
    this.list.push({ kind: 'sprite', frames, px, scale: opts.scale ?? 1, fade: opts.fade ?? false, start, dur });
  }

  private fx(fx: FireFx, px: Pos, from: Pos, to: Pos, start: number): void {
    const { key, flip } = fireFxKey(fx, from, to);
    this.list.push({ kind: 'fx', key, px, flip, start, dur: fireFxDuration(key) });
  }

  /** pixelfx's puff of dust at the feet of a unit standing on `at`. */
  private dust(at: Pos, start: number): void {
    this.list.push({ kind: 'fx', key: 'footstep_e', px: { x: at.x * T + T / 2, y: at.y * T + T - 1 }, flip: false, start, dur: fireFxDuration('footstep_e') });
  }

  private float(text: string, at: Pos, colour: string, now: number, scale = 1): void {
    this.list.push({ kind: 'text', text, px: { x: at.x * T + T / 2, y: at.y * T - AIM_RAISE - 6 }, colour, scale, start: now, dur: FLOAT_MS });
  }

  /** Impact feedback for something the player can see; `wait` ms later, it is given by the draw() that reaches it. */
  private impact(tier: { trauma: number; freeze: number }, rawNow: number, wait = 0): void {
    if (wait > 0) {
      this.list.push({ kind: 'impact', tier, start: this.clock(rawNow) + wait, dur: 1 });
      return;
    }
    this.addTrauma(rawNow, tier.trauma);
    this.hitStop(rawNow, tier.freeze);
  }

  add(events: GameEvent[], rawNow: number, ctx: AddContext = {}): void {
    // A step that follows another step of the same unit closely is part of a walk: it stays linear, so a walk is
    // one steady glide. A lone step (an enemy's, a reaction) eases out.
    const walking = (unitId: string, start: number) =>
      this.list.some((e) => e.kind === 'move' && e.unitId === unitId && start - (e.start + e.dur) < WALK_GAP_MS);
    let landing = 0; // set by a shot, a thrown grenade or a blow: the deaths after it happen when it lands
    events.forEach((e, i) => {
      const seen = ctx.seen?.[i] ?? true;
      const now = this.clock(rawNow);
      // whoever does something new is done with what he did before, or he would go back to it afterwards
      if (['moved', 'shot', 'stab', 'grenade', 'reloaded', 'healed'].includes(e.type) && 'unitId' in e) {
        this.list = this.list.filter((o) => o.kind !== 'act' || o.unitId !== e.unitId || o.pose === 'fall' || o.start >= now);
      }
      const hurt = (unitId: string) => (ctx.sideOf?.(unitId) === 'player' ? '#ff6b6b' : '#ffe14d');
      if (e.type === 'moved') {
        // the legs take turns along a walk; a lone step starts with the first. Kept apart from the list, which draw()
        // empties of finished steps in the short gap between two steps of a walk.
        const last = this.strides.get(e.unitId);
        const stride = last && now - last.end < WALK_GAP_MS ? ((1 - last.stride) as 0 | 1) : 0;
        // an enemy's step fills the whole time to the next one, so it walks on instead of stopping on every tile; one
        // still under way (out of sight the steps come faster) gives way to it. Shot at on the way (reaction fire comes in
        // the same batch), it takes the short step, to be where the shot lands.
        const enemy = ctx.sideOf?.(e.unitId) === 'enemy';
        const prowls = enemy && !events.some((o) => o.type === 'shot' && o.targetId === e.unitId);
        if (enemy) this.list = this.list.filter((o) => o.kind !== 'move' || o.unitId !== e.unitId);
        const dur = prowls ? ENEMY_STEP_MS : STEP_MS;
        this.strides.set(e.unitId, { stride, end: now + dur });
        this.list.push({ kind: 'move', unitId: e.unitId, from: e.from, to: e.to, start: now, dur, eased: !prowls && !walking(e.unitId, now), stride });
        // the boot lifting off the tile kicks up a puff of dust, for a step the player can see
        if (seen) this.dust(e.from, now);
      } else if (e.type === 'shot') {
        if (seen) {
          if (e.hit && e.crit) this.impact(FEEL.crit, rawNow);
          this.float(e.hit ? String(e.damage) : 'MISS', e.impact, e.hit ? hurt(e.targetId) : '#9aa0b5', now, e.crit ? 2 : 1);
        }
        const facing = faceToward(e.from, e.impact) ?? undefined;
        const gun = facing !== undefined && ctx.muzzle?.(e.unitId, facing);
        const from = gun ? { x: e.from.x * T + gun.x, y: e.from.y * T + gun.y } : aimPoint(e.from);
        const to = aimPoint(e.impact);
        const dir = directionTo(e.from, e.impact);
        // a long gun point-blank already reaches the target: no streak, which would fly back
        if ((to.x - from.x) * dir.x + (to.y - from.y) * dir.y > 0) {
          this.list.push({ kind: 'shot', from: e.from, to: e.impact, hit: e.hit, start: now, dur: SHOT_MS, ...(gun && { muzzle: from }) });
        }
        // the shooter's gun kicks back and the boots scuff up dust: once for a burst, whose rounds all arrive together
        if (!this.list.some((f) => f.kind === 'act' && f.unitId === e.unitId && f.start === now)) {
          this.kick(e.unitId, -dir.x * RECOIL_PX, -dir.y * RECOIL_PX, now, FIRE_MS);
          if (seen && !this.reducedMotion) this.dust(e.from, now);
        }
        this.list.push({ kind: 'act', pose: 'fire', unitId: e.unitId, facing, start: now, dur: ATTACK_MS });
        if (e.hit) this.kick(e.targetId, dir.x * STAGGER_PX, dir.y * STAGGER_PX, now + 60, 170); // the target rocks away
        if (e.hit) this.list.push({ kind: 'hurt', unitId: e.targetId, start: now + LANDS_MS, dur: HURT_MS });
        if (e.hit) landing = LANDS_MS;
        if (e.hit) this.flinch(e.targetId, now + LANDS_MS, ctx);
        // pixelfx flashes: at the muzzle (without one, a little out from the chest towards the target) and where the shot lands
        const chest = aimPoint(e.from); // the way they point
        const reach = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const muzzle = gun ? from : { x: from.x + ((to.x - from.x) / reach) * MUZZLE_OUT, y: from.y + ((to.y - from.y) / reach) * MUZZLE_OUT };
        if (!ctx.hybrid?.(e.unitId)) this.fx('muzzle', muzzle, chest, to, now); // a hybrid's own frames draw its blast
        this.fx(!e.hit ? 'miss' : e.crit ? 'crit' : 'hit', to, chest, to, now + LANDS_MS);
      } else if (e.type === 'arrived') {
        // felt even out of sight: the whole view quakes, with a blast where it stands
        this.impact(FEEL.arrival, rawNow);
        const floor = { x: e.at.x * T + T / 2, y: e.at.y * T + T / 2 };
        this.fx('frag', floor, floor, floor, now);
      } else if (e.type === 'stab') {
        // a claw is swung, and a knife drawn back, before it lands: the blow, and a death it causes, wait for it
        landing = STAB_LANDS_MS;
        this.list.push({ kind: 'act', pose: e.claw ? 'fire' : 'stab', unitId: e.unitId, facing: faceToward(e.from, e.at) ?? undefined, start: now, dur: ATTACK_MS });
        const dir = directionTo(e.from, e.at);
        const shove = e.claw ? RECOIL_PX : STAGGER_PX;
        if (e.hit) this.kick(e.targetId, dir.x * shove, dir.y * shove, now + landing, 170);
        if (seen) {
          if (e.hit) this.impact(FEEL.stab, rawNow, landing);
          this.float(e.hit ? String(e.damage) : 'MISS', e.at, e.hit ? hurt(e.targetId) : '#9aa0b5', now + landing);
        }
        // pixelfx's thrust, driven from the stabber's chest towards the target
        const from = aimPoint(e.from);
        const to = aimPoint(e.at);
        if (e.hit) this.list.push({ kind: 'hurt', unitId: e.targetId, start: now + landing, dur: HURT_MS });
        if (e.hit) this.flinch(e.targetId, now + landing, ctx);
        if (e.claw) this.fx(e.hit ? 'hit' : 'miss', to, from, to, now + landing); // its own frames draw the swing
        else this.fx('stab', from, from, to, now + STAB_LANDS_MS - 50);
      } else if (e.type === 'died') {
        if (seen) this.impact(FEEL.kill, rawNow, landing);
        if (landing) this.list.push({ kind: 'hold', unitId: e.unitId, start: now, dur: landing });
        this.list.push({ kind: 'act', pose: 'fall', unitId: e.unitId, start: now + landing, dur: FALL_MS });
      } else if (e.type === 'grenade') {
        // pixelfx blasts, standing on the middle of the tile the grenade lands on
        const floor = { x: e.at.x * T + T / 2, y: e.at.y * T + T / 2 };
        if (e.from) {
          landing = LOB_MS;
          this.list.push({ kind: 'act', pose: 'throw', unitId: e.unitId, facing: faceToward(e.from, e.at) ?? undefined, start: now, dur: THROW_MS });
          this.list.push({ kind: 'lob', from: e.from, to: e.at, start: now, dur: LOB_MS });
          // shortcut: a tile already burning or smoking is veiled too, for the length of one throw
          if (e.hazards.length) this.list.push({ kind: 'veil', at: e.hazards, start: now, dur: LOB_MS });
          for (const d of e.doorsDestroyed) this.list.push({ kind: 'door', at: d, open: !!d.open, explored: ctx.explored, start: now, dur: LOB_MS });
        }
        const blow = now + landing;
        for (const h of e.hits) if (h.damage > 0) {
          this.list.push({ kind: 'hurt', unitId: h.unitId, start: blow, dur: HURT_MS });
          this.flinch(h.unitId, blow, ctx);
        }
        if (seen && e.kind !== 'smoke') this.impact(e.kind === 'flash' ? FEEL.flash : FEEL.frag, rawNow, landing);
        if (e.kind === 'flash') {
          this.fx('flashbang', floor, floor, floor, blow);
          this.list.push({ kind: 'flash', at: e.at, color: '255,255,255', start: blow, dur: 250 });
        } else if (e.kind === 'smoke') {
          // the baked point is the flash at the foot of the cloud; lower it so the cloud itself sits on the tile
          const foot = { x: floor.x, y: floor.y + SMOKEPOP_DROP };
          this.fx('smokepop', foot, foot, foot, blow);
        } else {
          this.fx(e.kind === 'incendiary' ? 'incendiary' : 'frag', floor, floor, floor, blow);
        }
      } else if (e.type === 'burned') {
        if (seen) this.float(String(e.damage), e.at, hurt(e.unitId), now);
        this.sprite(['spark'], { x: e.at.x * T, y: e.at.y * T - AIM_RAISE }, now, 220, { fade: true });
      } else if (e.type === 'healed') {
        if (seen) this.float(`+${e.amount}`, e.at, '#64ff8c', now);
        this.list.push({ kind: 'act', pose: 'heal', unitId: e.unitId, facing: faceToward(e.from, e.at) ?? undefined, start: now, dur: HEAL_MS });
      } else if (e.type === 'reloaded') {
        if (seen) this.float('RELOAD', e.at, '#78c8ff', now);
        this.list.push({ kind: 'act', pose: 'reload', unitId: e.unitId, start: now, dur: RELOAD_MS });
      }
    });
  }

  /** A soldier rocks back when he is hit; the creatures have no such frames. */
  private flinch(unitId: string, start: number, ctx: AddContext): void {
    if (!ctx.hybrid?.(unitId)) this.list.push({ kind: 'act', pose: 'flinch', unitId, start, dur: FLINCH_MS });
  }

  /** A short nudge of a unit's figure along (dx, dy) pixels that fades out; none under reduced motion. */
  private kick(unitId: string, dx: number, dy: number, start: number, dur: number): void {
    if (this.reducedMotion || (dx === 0 && dy === 0)) return;
    this.list.push({ kind: 'kick', unitId, dx, dy, start, dur });
  }

  /** Pixel offset to add to a unit's logical position while it slides between tiles or is knocked by a shot. */
  unitOffset(unitId: string, rawNow: number): { x: number; y: number } {
    const now = this.clock(rawNow);
    let x = 0;
    let y = 0;
    for (const e of this.list) {
      if ((e.kind !== 'move' && e.kind !== 'kick') || e.unitId !== unitId) continue;
      const p = (now - e.start) / e.dur;
      if (p < 0 || p >= 1) continue;
      if (e.kind === 'kick') {
        x += e.dx * (1 - p);
        y += e.dy * (1 - p);
      } else {
        const left = 1 - (e.eased ? easeOutQuad(p) : p);
        x += (e.from.x - e.to.x) * T * left;
        y += (e.from.y - e.to.y) * T * left;
      }
    }
    return { x, y };
  }

  /** True while a unit killed by a thrown grenade still stands, because the grenade has not come down yet. */
  standing(unitId: string, rawNow: number): boolean {
    const now = this.clock(rawNow);
    return this.list.some((e) => e.kind === 'hold' && e.unitId === unitId && now < e.start + e.dur);
  }

  /** True while the grenade that sets this tile alight or smoking has not come down yet. */
  veiled(pos: Pos, rawNow: number): boolean {
    const now = this.clock(rawNow);
    return this.list.some((e) => e.kind === 'veil' && now < e.start + e.dur && e.at.some((p) => p.x === pos.x && p.y === pos.y));
  }

  /** The doors the grenades still in the air will break, as they stood. */
  heldDoors(rawNow: number): Extract<Effect, { kind: 'door' }>[] {
    const now = this.clock(rawNow);
    return this.list.filter((e): e is Extract<Effect, { kind: 'door' }> => e.kind === 'door' && now < e.start + e.dur);
  }

  /** What a unit is doing: its fall, else the last of its attacks and steps to start, else standing (breathing by the clock). */
  unitAct(unitId: string, rawNow: number): UnitAct {
    const now = this.clock(rawNow);
    let found: UnitAct | null = null;
    let since = -Infinity;
    for (const e of this.list) {
      if ((e.kind !== 'act' && e.kind !== 'move') || e.unitId !== unitId || now < e.start || now >= e.start + e.dur) continue;
      const act: UnitAct = { pose: e.kind === 'act' ? e.pose : e.stride === 0 ? 'step0' : 'step1', age: now - e.start, dur: e.dur, ...(e.kind === 'act' && { facing: e.facing }) };
      if (act.pose === 'fall') return act;
      if (e.start >= since) [found, since] = [act, e.start];
    }
    if (found) return found;
    // between two steps of a walk it holds the last frame, or it would stand up for a moment on every tile
    const last = this.strides.get(unitId);
    if (last && now >= last.end && now - last.end < WALK_GAP_MS) return { pose: last.stride === 0 ? 'step0' : 'step1', age: 1, dur: 1 };
    return { pose: 'stand', age: now, dur: 1 };
  }

  /** True for the moment a unit flashes because it was just hit. */
  hurt(unitId: string, rawNow: number): boolean {
    const now = this.clock(rawNow);
    return this.list.some((e) => e.kind === 'hurt' && e.unitId === unitId && now >= e.start && now < e.start + e.dur);
  }

  frames(rawNow: number): EffectDraw[] {
    const now = this.clock(rawNow);
    const out: EffectDraw[] = [];
    for (const e of this.list) {
      const p = (now - e.start) / e.dur;
      if (p < 0 || p >= 1) continue;
      if (e.kind === 'shot') {
        // a short bright streak flies to the target and leaves a faint trail that fades
        const from = e.muzzle ?? aimPoint(e.from);
        const to = aimPoint(e.to);
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        const flown = Math.min(1, p / SHOT_FLIGHT);
        const along = (d: number): Pos => ({ x: from.x + ((to.x - from.x) * d) / (length || 1), y: from.y + ((to.y - from.y) * d) / (length || 1) });
        const head = along(flown * length);
        out.push({ type: 'line', from, to: head, hit: e.hit, alpha: TRAIL_ALPHA * (1 - p) });
        if (flown < 1) out.push({ type: 'line', from: along(Math.max(0, flown * length - STREAK_PX)), to: head, hit: e.hit, alpha: 1 });
      } else if (e.kind === 'lob') {
        if (now - e.start < THROW_AT[1]) continue; // still in the hand
        // from above the thrower's shoulder to the floor of the target tile, arcing higher the farther it goes
        const from = { x: aimPoint(e.from).x, y: aimPoint(e.from).y - AIM_RAISE };
        const to = { x: e.to.x * T + T / 2, y: e.to.y * T + T / 2 };
        const high = Math.min(28, Math.max(8, Math.hypot(to.x - from.x, to.y - from.y) / 4));
        out.push({
          type: 'fx', key: 'lob_e', frame: fireFxFrame('lob_e', now - e.start, true),
          x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - 4 * high * p * (1 - p), flip: to.x < from.x, alpha: 1,
        });
      } else if (e.kind === 'text') {
        // rises fast and settles, and fades over the last third
        out.push({
          type: 'text', text: e.text, x: e.px.x, y: e.px.y - FLOAT_RISE * easeOutCubic(p), colour: e.colour, scale: e.scale,
          alpha: p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35,
        });
      } else if (e.kind === 'flash') {
        out.push({ type: 'rect', x: e.at.x * T, y: e.at.y * T, w: T, h: T, color: e.color, alpha: 1 - p });
      } else if (e.kind === 'fx') {
        // the sheet's own frames at their own rate, fading over the last third, where it was cut short
        const frame = fireFxFrame(e.key, now - e.start);
        out.push({ type: 'fx', key: e.key, frame, x: e.px.x, y: e.px.y, flip: e.flip, alpha: (e.key === 'footstep_e' ? DUST_ALPHA : 1) * (p < 0.67 ? 1 : (1 - p) / 0.33) });
      } else if (e.kind === 'sprite') {
        out.push({
          type: 'sprite',
          name: e.frames[frameFor(p, e.frames.length)],
          x: e.px.x,
          y: e.px.y,
          scale: e.scale,
          alpha: e.fade ? 1 - p : 1,
        });
      }
    }
    return out;
  }

  /** Footstep dust lies on the floor: drawn before the figures, so it never covers a tall one walking away from it. */
  drawDust(ctx: CanvasRenderingContext2D, now: number): void {
    for (const d of this.frames(now)) if (d.type === 'fx' && d.key === 'footstep_e') drawFireFx(ctx, d.key, d.frame, d.x, d.y, d.flip, d.alpha);
  }

  /** Everything else, over the figures. */
  draw(ctx: CanvasRenderingContext2D, now: number, art?: Atlas): void {
    const clock = this.clock(now);
    const due = this.list.filter((e) => e.kind === 'impact' && clock >= e.start);
    this.list = this.list.filter((e) => !due.includes(e) && clock < e.start + e.dur);
    for (const e of due) if (e.kind === 'impact') this.impact(e.tier, now);
    for (const d of this.frames(now)) {
      if (d.type === 'line') {
        // one whole pixel per step, so the streak stays crisp instead of a blurred half-pixel line
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = d.alpha === 1 ? (d.hit ? '#fff3a8' : '#c9cddd') : d.hit ? '#ffe14d' : '#9aa0b5';
        const steps = Math.max(1, Math.round(Math.max(Math.abs(d.to.x - d.from.x), Math.abs(d.to.y - d.from.y))));
        for (let i = 0; i <= steps; i++) {
          ctx.fillRect(Math.round(d.from.x + ((d.to.x - d.from.x) * i) / steps), Math.round(d.from.y + ((d.to.y - d.from.y) * i) / steps), 1, 1);
        }
        ctx.globalAlpha = 1;
      } else if (d.type === 'rect') {
        ctx.fillStyle = `rgba(${d.color},${d.alpha})`;
        ctx.fillRect(d.x, d.y, d.w, d.h);
      } else if (d.type === 'text') {
        ctx.globalAlpha = d.alpha;
        drawText(ctx, d.text, Math.round(d.x), Math.round(d.y), '#000', 'center', defaultFont, d.scale); // outline, then the colour
        drawText(ctx, d.text, Math.round(d.x) - 1, Math.round(d.y) - 1, d.colour, 'center', defaultFont, d.scale);
        ctx.globalAlpha = 1;
      } else if (d.type === 'fx') {
        if (d.key === 'footstep_e') continue; // drawDust's, under the figures
        drawFireFx(ctx, d.key, d.frame, d.x, d.y, d.flip, d.alpha);
      } else if (art) {
        ctx.globalAlpha = d.alpha;
        art.draw(ctx, d.name, d.x, d.y, { scale: d.scale });
        ctx.globalAlpha = 1;
      }
    }
  }
}
