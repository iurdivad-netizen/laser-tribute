import type { WeaponId } from '../core/types';
import {
  ORIGIN, add, at, bend, frame, mul, renderModel, sub, unit,
  look as lookFrom, type Dot, type Frame, type Part, type Shades, type V3,
} from './model';

/** What a soldier is doing, and how far along it is. */
export type SoldierAct = 'stand' | 'walk' | 'aim' | 'fire' | 'throw' | 'stab' | 'flinch' | 'reload' | 'heal' | 'fall' | 'dead';
export type LookName = 'squad' | 'enemy' | 'officer' | 'rusher' | 'flanker' | 'sniper' | 'alvarez' | 'brandt' | 'chen' | 'dubois' | 'captive' | `squad_${number}`;

export const SOLDIER_W = 48;
export const SOLDIER_H = 44;
/** The rows under the middle of the feet, for a boot set down towards the viewer. */
const GROUND = 4;
const PITCH = 17;

const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as V3;
const mix = (a: string, b: string, t: number): string =>
  '#' + rgb(a).map((c, i) => Math.round(c + (rgb(b)[i] - c) * t).toString(16).padStart(2, '0')).join('');
/** The same hue, brighter: what a lamp does to cloth, where mixing in white would turn it grey. */
const lift = (hex: string, k: number): string => '#' + rgb(hex).map((c) => Math.min(255, Math.round(c * k)).toString(16).padStart(2, '0')).join('');
/** Five shades round a colour: the dark ones lean to blue, the light ones to a warm lamp. */
const ramp = (mid: string, gloss = 1): Shades =>
  [mix(mid, '#0b0a1e', 0.72), mix(mid, '#14122e', 0.4), mid, mix(lift(mid, 1.16), '#ffe9b8', 0.1 * gloss), mix(lift(mid, 1.34), '#fff0c8', 0.24 * gloss)];
/** Skin stays warm in the shade. */
const skin = (mid: string): Shades => [mix(mid, '#3a1420', 0.62), mix(mid, '#6e2a24', 0.36), mid, mix(mid, '#ffdcae', 0.3), mix(mid, '#ffeccb', 0.55)];

const STEEL = ramp('#7c8494', 1.4);
const DARK_STEEL = ramp('#4b5260', 1.5);
const WOOD = ramp('#9a5f30');
const LEATHER = ramp('#4a3427');
const GOLD = ramp('#e0a52a', 1.3);
const GLOVE = ramp('#3a3d49');
const BOOT = ramp('#33303a');
const SKIN = { fair: skin('#e6a67e'), tan: skin('#d09062'), brown: skin('#94593a'), pale: skin('#e2ae90') };

interface Look {
  skin: Shades;
  cloth: Shades;
  trousers: Shades;
  vest: Shades;
  trim: Shades;
  boots?: Shades;
  head: 'helmet' | 'beret' | 'cap' | 'peaked' | 'bandana' | 'hood' | 'bare';
  hat: Shades;
  hair?: Shades;
  /** Hair that shows below the hat, and how far down. */
  long?: boolean;
  goggles?: 'up' | 'down';
  lens?: Shades;
  cross?: boolean;
  pack?: Shades;
  pads?: Shades;
  scarf?: Shades;
  bareArms?: boolean;
  coat?: boolean;
  beard?: boolean;
  moustache?: boolean;
  unarmed?: boolean;
  bulk?: number;
  /** How a bare head wears its hair, when not simply short. */
  cut?: 'bald' | 'cropped' | 'bun' | 'afro' | 'crest';
  /** An earpiece and its microphone. */
  headset?: boolean;
}

const BLUE = ramp('#2f62c4');
const NAVY = ramp('#28407c');
const RED = ramp('#a52a34');
const BLACK = ramp('#34333f');
const LOOKS: Record<Exclude<LookName, `squad_${number}`>, Look> = {
  squad: { skin: SKIN.fair, cloth: BLUE, trousers: ramp('#2e4274'), vest: ramp('#56647c'), trim: ramp('#98a4ba'), head: 'helmet', hat: ramp('#3b74dc'), goggles: 'up', lens: ramp('#7fd4f2'), pads: ramp('#3b74dc'), pack: ramp('#414b52') },
  alvarez: { skin: SKIN.pale, cloth: NAVY, trousers: ramp('#2b3a63'), vest: ramp('#4d5a34'), trim: ramp('#8b7a45'), head: 'beret', hat: ramp('#5fa32c'), hair: ramp('#a3a6b0'), beard: true, pads: ramp('#4d5a34'), pack: ramp('#4a4a3a') },
  brandt: { skin: SKIN.brown, cloth: ramp('#3566a8'), trousers: ramp('#2f558c'), vest: ramp('#6a6038'), trim: ramp('#a08c4e'), head: 'bare', hat: BLACK, hair: ramp('#2c2322'), pads: ramp('#6a6038'), bulk: 1.12, pack: ramp('#54492f') },
  chen: { skin: SKIN.fair, cloth: ramp('#3b6fd0'), trousers: ramp('#2c54a6'), vest: ramp('#d5dbe4'), trim: ramp('#c8323a'), head: 'helmet', hat: ramp('#3f78de'), hair: ramp('#23202a'), goggles: 'up', lens: ramp('#d9e6ee'), cross: true, pack: ramp('#1f8a92'), bulk: 0.94 },
  dubois: { skin: SKIN.fair, cloth: ramp('#2c5596'), trousers: ramp('#27447a'), vest: ramp('#3c4456'), trim: ramp('#c98a2a'), head: 'beret', hat: ramp('#254f98'), hair: ramp('#d97a1e'), long: true, scarf: ramp('#c47a2c'), pack: ramp('#454250'), bulk: 0.94 },
  captive: { skin: SKIN.fair, cloth: ramp('#e07020'), trousers: ramp('#d06418'), vest: ramp('#e07020'), trim: ramp('#f0a050'), head: 'bare', hat: BLACK, hair: ramp('#6b4428'), unarmed: true, beard: true, boots: ramp('#8a8d96'), bulk: 0.94 },
  enemy: { skin: SKIN.tan, cloth: RED, trousers: BLACK, vest: ramp('#4a2c36'), trim: ramp('#8b6a4a'), head: 'cap', hat: ramp('#8f2430'), hair: ramp('#241d22'), pack: ramp('#40343a') },
  officer: { skin: SKIN.pale, cloth: ramp('#7e2030'), trousers: BLACK, vest: ramp('#7e2030'), trim: GOLD, head: 'peaked', hat: ramp('#30313f'), hair: ramp('#3a3036'), coat: true, pads: GOLD },
  rusher: { skin: SKIN.tan, cloth: ramp('#c8324e'), trousers: ramp('#8f2440'), vest: ramp('#5a3138'), trim: ramp('#f08a24'), head: 'bandana', hat: ramp('#d23a50'), hair: ramp('#231b20'), bareArms: true, bulk: 1.08 },
  flanker: { skin: SKIN.fair, cloth: ramp('#6b2f7c'), trousers: ramp('#7c2438'), vest: ramp('#a02c3e'), trim: ramp('#c060c8'), head: 'hood', hat: ramp('#83389a'), scarf: ramp('#4e2160'), bulk: 0.95 },
  sniper: { skin: SKIN.pale, cloth: ramp('#8e2632'), trousers: ramp('#5e2230'), vest: ramp('#4a4955'), trim: ramp('#7c7a86'), head: 'helmet', hat: ramp('#b02c3a'), goggles: 'down', lens: ramp('#58b8f0', 1.4), scarf: ramp('#57353a'), pack: ramp('#35343f') },
};

/**
 * The hires, in the order of their portraits (HIRES in portraits.ts): skin (pale, fair, tan, brown, dark), hair (black,
 * brown, grey, orange, yellow, red), its cut (short, cropped, long, bun, afro, crest, helmet over it, - for bald), a
 * Beard or moustache, and the build.
 */
const HIRE_LOOKS = (
  'pgcB+ dku.- tkh.+ fks.- fkcB+ fbh.= dka.- dkh.= bka.- dk-.= fbcm= pbu.- dkh.+ dkl.- fbh.+ tgcB= pol.- fys.+ pgs.- tkh.= bkl.- bksm= bku.- fosB+ ' +
  'tksB= pyc.- fb-.+ tku.- fbs.= bkc.- dg-B= fbh.= fbl.- tkl.= pra.- poc.= dgs.- tgh.= fkl.- fbim= fbh.+ fyl.= tk-B+ frl.- fg-m+ tkl.- bks.= pbh.='
).split(' ');
export const HIRE_COUNT = HIRE_LOOKS.length;
const HIRE_SKIN: Record<string, Shades> = { p: SKIN.pale, f: SKIN.fair, t: SKIN.tan, b: SKIN.brown, d: skin('#6e412c') };
const HIRE_HAIR: Record<string, Shades> = {
  k: ramp('#26222b'), b: ramp('#5c4030'), g: ramp('#a3a6b0'), o: ramp('#d8701e'), y: ramp('#d8b04a'), r: ramp('#a03222'),
};
const HIRE_VESTS = ['#56647c', '#4a5a4c', '#3e4658', '#6a6452'].map((c) => ramp(c));
const hires: Look[] = [];
function lookOf(name: LookName): Look {
  if (!name.startsWith('squad_')) return LOOKS[name as keyof typeof LOOKS];
  const n = Number(name.slice(6)) % HIRE_COUNT;
  if (!hires[n]) {
    const [tone, hair, cut, face, build] = HIRE_LOOKS[n];
    const helmet = cut === 'h';
    hires[n] = {
      ...LOOKS.squad, skin: HIRE_SKIN[tone], hair: HIRE_HAIR[hair], vest: HIRE_VESTS[n % HIRE_VESTS.length],
      head: helmet ? 'helmet' : 'bare', goggles: helmet ? 'up' : undefined, headset: !helmet, long: cut === 'l',
      cut: ({ '-': 'bald', c: 'cropped', u: 'bun', a: 'afro', i: 'crest' } as const)[cut],
      beard: face === 'B', moustache: face === 'm', bulk: { '+': 1.1, '-': 0.93 }[build] ?? 1,
    };
  }
  return hires[n];
}

/** A gun in its own space: the right hand's grip at the origin, z towards the muzzle. */
interface Gun {
  boxes: [centre: V3, half: V3, shades: Shades, glow?: boolean][];
  barrels: [from: V3, to: V3, radius: number, shades: Shades, glow?: boolean][];
  /** Where the left hand holds it. */
  fore: V3;
  muzzle: number;
  /** The end of the stock, which goes to the shoulder. */
  butt: number;
  short?: boolean;
}
const TEAL = ramp('#2fc6b4', 1.4);
const ACID = ramp('#8fd62c', 1.4);
const GUNS: Record<WeaponId, Gun> = {
  pistol: { boxes: [[[0, 1.3, 1.6], [0.75, 0.8, 2.6], STEEL], [[0, -0.3, 0], [0.65, 1.3, 0.8], DARK_STEEL]], barrels: [[[0, 1.4, 3.8], [0, 1.4, 4.8], 0.5, DARK_STEEL]], fore: [0.6, -0.2, 0.4], muzzle: 5, butt: 0, short: true },
  smg: { boxes: [[[0, 1.2, 1.6], [0.95, 1.1, 3.4], STEEL], [[0, -1.6, 3], [0.65, 2.2, 0.8], DARK_STEEL], [[0, 1.2, -3.2], [0.6, 0.8, 1.5], DARK_STEEL]], barrels: [[[0, 1.3, 4.5], [0, 1.3, 7.2], 0.65, DARK_STEEL]], fore: [0, 0, 4.4], muzzle: 7.6, butt: -4.4 },
  shotgun: { boxes: [[[0, 1, 0.6], [1, 1.1, 2.6], DARK_STEEL], [[0, 0.3, -4], [0.85, 1.3, 2.6], WOOD], [[0, 0.5, 6], [1.15, 1, 2], WOOD]], barrels: [[[0, 1.6, 2], [0, 1.6, 11], 0.95, STEEL]], fore: [0, 0, 6], muzzle: 11.5, butt: -6.4 },
  rifle: { boxes: [[[0, 1.1, 1.6], [0.95, 1.15, 3.2], STEEL], [[0, -1.6, 2.7], [0.65, 1.9, 0.95], DARK_STEEL], [[0, 0.7, -4], [0.8, 1.2, 2.7], WOOD], [[0, 1, 6.3], [1, 0.95, 2], WOOD]], barrels: [[[0, 1.3, 7.5], [0, 1.3, 12.2], 0.6, STEEL], [[0, 2.6, 0.5], [0, 2.6, 2.4], 0.55, DARK_STEEL]], fore: [0, 0, 6], muzzle: 12.8, butt: -6.6 },
  sniper: { boxes: [[[0, 1, 1.4], [0.9, 1, 3.4], DARK_STEEL], [[0, 0.4, -4.4], [0.8, 1.35, 3], WOOD], [[0, 0.8, 5.8], [0.9, 0.8, 2.4], WOOD]], barrels: [[[0, 1.2, 7], [0, 1.2, 13.4], 0.6, STEEL], [[0, 3, -1], [0, 3, 4.2], 0.95, STEEL], [[0, 1.2, 13], [0, 1.2, 14.2], 0.9, DARK_STEEL]], fore: [0, 0, 5.6], muzzle: 14.6, butt: -7.2 },
  lance: { boxes: [[[0, 1.1, 1.4], [1.1, 1.3, 3.8], ramp('#c9d2dc', 1.2)], [[0, 0.8, -4], [0.8, 1.1, 2.2], DARK_STEEL]], barrels: [[[0, 1.2, 5], [0, 1.2, 14], 0.55, TEAL, true], [[0, 2.2, 5], [0, 2.2, 11.5], 0.5, STEEL], [[0, 0.3, 5], [0, 0.3, 11.5], 0.5, STEEL], [[0, 2.7, -0.6], [0, 2.7, 1.4], 0.7, TEAL, true]], fore: [0, 0, 5.4], muzzle: 14.6, butt: -6 },
  spitter: { boxes: [[[0, 1, 0.4], [1.2, 1.2, 2.6], ramp('#6b5a3a')], [[0, 0.4, -3.8], [0.9, 1.2, 2], ramp('#4a3f2c')]], barrels: [[[0, 1.2, 3], [0, 1.2, 9.2], 1.35, ramp('#6b5a3a')], [[0, 1.2, 9], [0, 1.2, 10], 1.6, DARK_STEEL], [[0, 3.1, -0.8], [0, 3.1, 2.8], 1.25, ACID, true]], fore: [0, 0, 5], muzzle: 10.4, butt: -5.6 },
};

/** The bones: where the pelvis, feet and gun are, and how the back and head turn. */
interface Stance {
  hips: V3;
  /** Yaw of the hips, then of the chest over them; the chest's lean forward and to the side; the head's turn and nod over the way the soldier faces. */
  hipYaw: number; chestYaw: number; lean: number; tilt: number; headYaw: number; nod: number;
  left: V3; right: V3;
  /** How far a heel is up, in degrees. */
  heelL: number; heelR: number;
  gun: { grip: V3; yaw: number; pitch: number } | null;
  /** Hands that do not hold the gun. */
  handL?: V3; handR?: V3;
  /** What the right hand holds instead. */
  held?: 'grenade' | 'knife' | 'kit' | 'magazine';
  /** The whole body tipped over backwards, in degrees, about the feet, and then rolled about its own length. */
  tip?: number; roll?: number;
  /** The body moved forward, so that it falls on its own tile. */
  slide?: number;
}

const HIP = 13.4;
const standing = (): Stance => ({
  hips: [0, HIP, 0], hipYaw: -12, chestYaw: -8, lean: 4, tilt: 0, headYaw: 0, nod: -6,
  left: [3.3, 0, 1.6], right: [-3.5, 0, -1.4], heelL: 0, heelR: 0,
  gun: { grip: [-2.6, 15.6, 4.6], yaw: 30, pitch: 24 },
});

const SHOULDER = 5;
const TAU = Math.PI * 2;

/** The bones at a moment of an act. `yaw8` is the facing, to carry the gun where it is best seen from. */
function stanceOf(act: SoldierAct, t: number, gun: Gun, facing: number, unarmed: boolean): Stance {
  const s = standing();
  // seen from the front or back the gun is carried across the body, from the side along it
  const across = [62, 40, 14, 30, 58, 40, 14, 30][facing];
  // from behind, the barrel points up past the shoulder instead of down behind the body
  const away = facing === 0 || facing === 1 || facing === 7;
  const aimed = (kick = 0): Stance => {
    const long = !gun.short;
    return {
      ...s, hips: [0, HIP - 0.9, -kick * 0.4], hipYaw: -32, chestYaw: long ? -14 : 14, lean: 9 - kick * 7, headYaw: 0, nod: -2,
      left: [2.9, 0, 3.8], right: [-3.6, 0, -3.4], heelR: 14,
      gun: long
        ? { grip: [-2.7, 21 + kick * 0.5, -gun.butt - 0.6 - kick * 1.4], yaw: 2, pitch: -kick * 9 }
        : { grip: [-0.6, 21.6 + kick, 8.4 - kick], yaw: 0, pitch: -kick * 20 },
    };
  };
  switch (act) {
    case 'stand': {
      s.hips = [0, HIP - 0.35 * t, 0];
      s.gun = gun.short ? { grip: [-0.8, 14.8 - 0.6 * t, 6], yaw: across * 0.4, pitch: 38 }
        : { grip: [away ? -3.6 : -3, (away ? 14.6 : 15.4) - 0.7 * t, 4.6], yaw: facing === 1 ? -4 : across, pitch: away ? -30 : 20 };
      s.nod = -6 + t;
      break;
    }
    case 'walk': {
      // the left foot lands at 0, the right one at a half
      const foot = (phase: number): { z: number; y: number; heel: number } => {
        const p = ((phase % 1) + 1) % 1;
        if (p < 0.5) return { z: 5 - 20 * p, y: 0, heel: p > 0.3 ? (p - 0.3) * 160 : 0 };
        const q = (p - 0.5) * 2;
        return { z: -5 + 10 * q, y: Math.sin(q * Math.PI) * 3, heel: 42 * (1 - q) - 14 * q };
      };
      const [l, r] = [foot(t), foot(t + 0.5)];
      const swing = Math.cos(t * TAU);
      s.hips = [0, HIP - 0.5 - 0.7 * Math.abs(swing) + 0.4, 0.4];
      s.hipYaw = -10 * swing;
      s.chestYaw = 14 * swing - 6;
      s.lean = 11;
      s.left = [2.4, l.y, l.z];
      s.right = [-2.4, r.y, r.z];
      s.heelL = l.heel;
      s.heelR = r.heel;
      const lift = 0.5 * Math.abs(swing);
      s.gun = gun.short ? { grip: [-0.8, 16 - lift, 6.4], yaw: across * 0.5, pitch: 24 } : { grip: [away ? -3.6 : -3, (away ? 15.4 : 16.4) - lift, 4.8], yaw: facing === 1 ? -4 : across * 0.9, pitch: away ? -32 : 10 };
      break;
    }
    case 'aim': return aimed();
    case 'fire': return aimed([1, 0.45, 0][Math.min(2, Math.floor(t * 3))]);
    case 'flinch': {
      // rocked back by the blow, then coming up again
      const hard = t < 0.5 ? 1 : 0.45;
      return { ...s, hips: [0, HIP - 1.5 * hard, -1.6 * hard], chestYaw: -8 + 22 * hard, lean: 4 - 24 * hard, tilt: 9 * hard, headYaw: 14 * hard, nod: -6 + 30 * hard,
        left: [3.4, 0, 3], right: [-3.6, 0, -3.6], heelL: -10 * hard, gun: { grip: [-3.4, 16 + 1.5 * hard, 4], yaw: across + 14 * hard, pitch: -16 * hard } };
    }
    case 'reload': {
      // the left hand goes to the pouch, brings the magazine up into the gun, and works the action
      const k = Math.min(2, Math.floor(t * 3));
      Object.assign(s, { lean: 7, nod: 12, hips: [0, HIP - 0.5, 0] });
      s.gun = { grip: [-2.8, [16.4, 18.4, 17][k], 5], yaw: gun.short ? 20 : 44, pitch: [8, -46, -6][k] };
      s.handL = ([[4.4, 13, 2.2], [1.6, 16, 7.2], [-0.4, 19.6, 6.4]] as V3[])[k];
      s.held = k < 2 ? 'magazine' : undefined;
      break;
    }
    case 'heal': {
      // down on one knee, the kit held out
      const down = t < 0.5 ? 0.55 : 1;
      Object.assign(s, { hips: [0, HIP - 5 * down, -0.6], hipYaw: 0, chestYaw: 0, lean: 8 + 10 * down, nod: 10, left: [3, 0, 4.4 * down], right: [-2.8, 0, -4.6 * down], heelR: 52 * down });
      s.gun = null;
      s.handL = [1.7, 17 - 5 * down, 8.6];
      s.handR = [-1.7, 17 - 5 * down, 8.6];
      s.held = 'kit';
      break;
    }
    case 'throw': {
      // back, over the top, and through
      const k = Math.min(2, Math.floor(t * 3));
      Object.assign(s, { chestYaw: [-46, -8, 30][k], hipYaw: [-24, -10, 4][k], lean: [-9, 5, 17][k], left: [2.4, 0, 3.8], right: [-2.8, 0, -3], heelR: [0, 16, 34][k] });
      s.handR = ([[-5, 28.5, -11], [-6.4, 32.5, 1.5], [-1, 23, 11.5]] as V3[])[k];
      s.held = k < 1 ? 'grenade' : undefined;
      s.gun = { grip: [2.6, 14.6, 3.2], yaw: 24, pitch: 52 };
      s.handL = [3, 14.8, 4.8];
      break;
    }
    case 'stab': {
      const k = Math.min(2, Math.floor(t * 3));
      Object.assign(s, { chestYaw: [-40, 26, 12][k], hipYaw: [-22, 6, 0][k], lean: [2, 20, 10][k], hips: [0, HIP - [0.5, 2.2, 1][k], [-0.6, 2, 0.8][k]], left: [2.4, 0, [3.4, 6, 4][k]], right: [-2.8, 0, -3.4], heelR: [0, 34, 14][k] });
      s.handR = ([[-6, 17.5, -1.6], [-0.6, 19.6, 13], [-2.4, 17, 7]] as V3[])[k];
      s.held = 'knife';
      s.gun = { grip: [2.6, 14.6, 3.2], yaw: 24, pitch: 52 };
      s.handL = [3, 14.8, 4.8];
      break;
    }
    case 'fall': {
      // thrown back, the knees go, down on the back
      const k = Math.min(3, Math.floor(t * 4));
      Object.assign(s, {
        tip: [8, 28, 60, 86][k], slide: [2, 7, 13, 16][k], hips: [0, [12.8, 10.8, 9.5, 11][k], [-0.5, -1.4, -1, 0][k]], lean: [-12, -4, 8, 0][k], nod: [-16, 6, 14, -6][k], chestYaw: [18, 12, 6, 0][k],
        left: [3, [0, 0.6, 3, 1][k], [2.6, 4, 4.6, 1.4][k]], right: [-3.2, [0.8, 1.4, 1, 0][k], [-0.6, 2, 2.4, 0][k]],
        gun: null, handL: [[7.6, 21, 6], [9.5, 23, 3], [10, 21, 1.5], [10.4, 17.5, -1]][k], handR: [[-6.4, 23, 6.4], [-9.4, 26, 3], [-9.6, 26, 1], [-9, 26.5, -1.4]][k],
      });
      break;
    }
    case 'dead': {
      // on the back or on the face, the limbs thrown five ways, or curled up on one side
      const k = Math.floor(t * (DEAD_POSES + 1) + 0.001);
      if (k === DEAD_POSES) {
        Object.assign(s, {
          tip: 90, slide: 18, roll: 24, hips: [0, 12.6, 0], hipYaw: 0, chestYaw: 0, lean: 26, headYaw: 10, nod: 14,
          left: [2.4, 9.5, 5], right: [-2.4, 8, 3.6], gun: null, handL: [3, 17, 7], handR: [-3, 16, 7],
        });
        break;
      }
      Object.assign(s, {
        tip: 90, slide: 14.6, roll: [0, 24, 180, -30, 160][k], hips: [0, 12.6, 0], hipYaw: 0, chestYaw: [8, -12, 0, 10, 14][k], lean: 0, headYaw: [30, -40, 60, 10, -60][k], nod: 0,
        left: ([[4.2, 2, 0], [3, 4, 3], [4.4, 3, 0], [2.6, 5, 3.4], [2.4, 2, 0]] as V3[])[k], right: ([[-3.4, 4, 1.6], [-4, 2, 0], [-2.4, 2, 0], [-4.2, 2, 0], [-5, 4.4, 1.4]] as V3[])[k],
        gun: null, handL: ([[9.4, 25, 0], [3, 17, 4], [8.4, 29.5, 0.6], [9.6, 17, 0], [9.8, 21, 0.6]] as V3[])[k], handR: ([[-8.6, 15.6, 0], [-9.6, 26.5, 0], [-9.4, 20, 0.6], [-2.4, 19, 4], [-7.4, 29.5, 0.6]] as V3[])[k],
      });
      break;
    }
  }
  if (unarmed && s.gun) {
    // hands tied in front
    s.gun = null;
    const bob = act === 'walk' ? 0.5 * Math.cos(t * TAU) : 0;
    s.handL = [0.9, 14.2 + bob, 4.8];
    s.handR = [-0.9, 14.2 + bob, 4.8];
  }
  return s;
}

/** Everything a soldier is made of, standing in the given bones. */
function build(look: Look, weapon: WeaponId, s: Stance): { parts: Part[]; dots: Dot[]; muzzle: V3 | null } {
  const parts: Part[] = [];
  const dots: Dot[] = [];
  const b = look.bulk ?? 1;
  const root = frame(frame(ORIGIN, [0, 0, s.slide ?? 0], 0, -(s.tip ?? 0)), [0, 0, 0], s.roll ?? 0);
  const cone = (a: V3, z: V3, ra: number, rb: number, shades: Shades, extra: Partial<Part> = {}) => parts.push({ kind: 'cone', a, b: z, ra, rb, shades, ...extra } as Part);
  const ball = (f: Frame, o: V3, r: V3, shades: Shades, extra: Partial<Part> = {}) => parts.push({ kind: 'ball', f: { ...f, o: at(f, o) }, r, shades, ...extra } as Part);
  const box = (f: Frame, o: V3, r: V3, shades: Shades, round = 0.4, extra: Partial<Part> = {}) => parts.push({ kind: 'box', f: { ...f, o: at(f, o) }, r, round, shades, ...extra } as Part);

  const hips = frame(root, s.hips, s.hipYaw);
  const chest = frame(hips, [0, 1, 0], s.chestYaw, s.lean, s.tilt);
  const boots = look.boots ?? BOOT;

  // legs
  for (const side of [1, -1]) {
    const foot = side > 0 ? s.left : s.right;
    const heel = side > 0 ? s.heelL : s.heelR;
    const toes = frame(root, foot, side * 12 + s.hipYaw * 0.4, heel);
    const ankle = add(at(root, foot), [0, 1.9 + Math.max(0, heel) * 0.045, -Math.max(0, heel) * 0.02]);
    const hip = at(hips, [side * 2.3 * b, -0.2, 0]);
    const { joint, end } = bend(hip, ankle, 6.3, 6.2, unit(add(hips.z, [side * 0.22, 0, 0])));
    cone(hip, joint, 2.6 * b, 1.9 * b, look.trousers);
    cone(joint, end, 1.85 * b, 1.4, look.trousers);
    cone(add(end, mul(unit(sub(joint, end)), 2.4)), end, 1.75, 1.45, boots);
    cone(add(end, turned(toes, [0, -0.35, -0.2])), add(end, turned(toes, [0, -0.6, 2.6])), 1.35, 1.15, boots);
    if (look.pads && !look.coat) ball({ ...hips, o: joint }, [0, 0.1, 1], [1.7, 1.8, 1.4], look.vest);
  }

  // trunk
  ball(hips, [0, 0.6, 0], [4.1 * b, 2.6, 2.9 * b], look.trousers);
  if (look.coat) cone(at(chest, [0, 2, -0.2]), at(hips, [0, -5.2, -0.4]), 3.7, 4.6, look.cloth);
  ball(chest, [0, 5, 0], [4.7 * b, 5.4, 3.2 * b], look.cloth);
  if (!look.unarmed && !look.coat) {
    box(chest, [0, 5.1, 0.15], [4.1 * b, 3.9, 3.35 * b], look.vest, 1.9);
    for (const x of [-2.5, 0, 2.5]) box(chest, [x * b, 2.9, 3.2 * b], [1.05, 1.35, 0.85], look.vest, 0.4, { tone: 1 });
    cone(at(chest, [2.6, 9, 1.4]), at(chest, [2.3, 5.4, 3.2]), 0.55, 0.5, look.trim);
    cone(at(chest, [-2.6, 9, 1.4]), at(chest, [-2.3, 5.4, 3.2]), 0.55, 0.5, look.trim);
  }
  box(hips, [0, 1.9, 0], [4.2 * b, 0.75, 3.1 * b], look.unarmed ? look.cloth : LEATHER, 0.7);
  if (!look.unarmed) box(hips, [0, 1.9, 3 * b], [0.8, 0.7, 0.4], look.coat ? GOLD : STEEL, 0.2);
  if (!look.unarmed) box(hips, [-4.1 * b, -0.6, 0.2], [0.9, 1.9, 1.3], LEATHER, 0.4);
  if (look.coat) for (const y of [3.4, 5.4, 7.4]) for (const x of [-1.2, 1.2]) dots.push({ at: at(chest, [x, y, 3.2]), colour: GOLD[3], reach: 1.4 });
  if (look.pack) {
    box(chest, [0, 5.6, -4.3], [3.2, 3.6, 1.8], look.pack, 0.9);
    cone(at(chest, [-2.6, 9.6, -4.3]), at(chest, [2.6, 9.6, -4.3]), 1.1, 1.1, look.trim);
    box(chest, [0, 4.2, -6.1], [2, 1.5, 0.6], look.pack, 0.3, { tone: 1 });
    if (look.cross) {
      box(chest, [0, 6, -6.3], [0.6, 1.7, 0.4], look.trim, 0.1, { tone: 1 });
      box(chest, [0, 6, -6.3], [1.7, 0.6, 0.4], look.trim, 0.1, { tone: 1 });
    }
  }
  if (look.cross) {
    box(chest, [0, 6.4, 3.5], [0.5, 1.5, 0.5], look.trim, 0.1, { tone: 1 });
    box(chest, [0, 6.4, 3.5], [1.5, 0.5, 0.5], look.trim, 0.1, { tone: 1 });
  }

  // gun and hands
  const gun = GUNS[weapon];
  let muzzle: V3 | null = null;
  let [handL, handR] = [s.handL && at(root, s.handL), s.handR && at(root, s.handR)];
  if (s.gun) {
    const g = frame(root, s.gun.grip, s.gun.yaw, s.gun.pitch);
    for (const [o, r, shades, glow] of gun.boxes) box(g, o, r, shades, 0.35, { glow });
    for (const [from, to, r, shades, glow] of gun.barrels) cone(at(g, from), at(g, to), r, r, shades, { glow });
    muzzle = at(g, [0, 1.3, gun.muzzle]);
    handR ??= at(g, [0, -0.3, 0]);
    handL ??= at(g, gun.fore);
  }
  const sleeve = look.bareArms ? look.skin : look.cloth;
  for (const side of [1, -1]) {
    const hand = side > 0 ? handL : handR;
    if (!hand) continue;
    const shoulder = at(chest, [side * SHOULDER * b, 8.3, 0]);
    const { joint, end } = bend(shoulder, hand, 5.7, 5.6, unit(add(add(turned(chest, [side * 0.8, 0, 0]), [0, -1, 0]), turned(chest, [0, 0, -0.35]))));
    cone(shoulder, joint, 2.25 * b, 1.75 * b, sleeve);
    cone(joint, end, 1.7 * b, 1.35, sleeve);
    ball({ ...chest, o: end }, [0, 0, 0], [1.6, 1.6, 1.6], look.unarmed || look.bareArms ? look.skin : GLOVE);
    if (look.bareArms) cone(add(end, [0, 0, 0]), add(joint, [0, 0, 0]), 1.5, 0.4, look.trim, { cut: { p: add(end, sub(joint, end).map((c) => c * 0.45) as unknown as V3), n: unit(sub(joint, end)) } });
    if (look.pads) ball({ ...chest, o: shoulder }, [side * 0.5, 0.7, 0], [2.7 * b, 1.9, 2.8], look.pads, look.coat ? {} : { tone: 0 });
    if (side < 0 && s.held === 'grenade') ball({ ...chest, o: end }, [0, 1.8, 0.6], [1.5, 1.8, 1.5], ramp('#6f8f3c', 1.3));
    if (side < 0 && s.held === 'knife') {
      const tip = frame(root, [0, 0, 0]).z;
      cone(end, add(end, [tip[0] * 6.5, tip[1] * 6.5 + 0.6, tip[2] * 6.5]), 0.8, 0.35, ramp('#c9d2dc', 1.6));
    }
  }

  if (s.held === 'magazine' && handL) box({ ...chest, o: handL }, [0, 1.8, 0.4], [0.8, 1.9, 1.1], DARK_STEEL, 0.3, { tone: 1 });
  if (s.held === 'kit' && handL && handR) {
    const kit: Frame = { ...root, o: mul(add(handL, handR), 0.5) };
    box(kit, [0, 0.6, 0.9], [2.6, 1.8, 1.5], ramp('#dfe4ea'), 0.4);
    for (const r of [[0.5, 1.2, 0.5], [1.2, 0.5, 0.5]] as V3[]) { box(kit, [0, 0.6, 2.3], r, RED, 0.1, { tone: 1 }); box(kit, [0, 2.2, 0.9], [r[0], 0.5, r[1]], RED, 0.1, { tone: 1 }); }
  }

  // head
  const neck = at(chest, [0, 10, 0.3]);
  const headBase = frame(root, [0, 0, 0], s.headYaw, s.nod);
  const head: Frame = { ...headBase, o: add(neck, turned(chest, [0, 3.6, 0.5])) };
  cone(neck, head.o, 1.8, 1.8, look.skin, { tone: -1 });
  ball(head, [0, 0, 0], [3.7, 4.2, 3.9], look.skin, { soft: true });
  ball(head, [0, -2, 1.3], [2.6, 2, 2.5], look.skin, { soft: true }); // the jaw
  ball(head, [0, -0.9, 4], [0.6, 0.8, 0.7], look.skin, { soft: true, tone: 1 }); // the nose
  if (look.beard) ball(head, [0, -2.4, 1.6], [2.7, 1.7, 2.5], look.hair ?? BLACK, { cut: { p: at(head, [0, -1.8, 0]), n: head.y } });
  if (look.moustache) ball(head, [0, -1.7, 3.3], [1.9, 0.75, 1], look.hair ?? BLACK);
  const eyes = look.head === 'cap' || look.head === 'peaked' ? -1 : 0; // clear of the brim
  for (const x of [-1.6, 1.6]) dots.push({ at: at(head, [x, eyes, 3.6]), colour: '#1a1420', reach: 1.6 });
  // `over`: a cap over the skull above a plane that runs from the brow down to the nape
  const over = (r: V3, brow: number, nape: number, shades: Shades, o: V3 = [0, 0.4, -0.1]) =>
    ball(head, o, r, shades, { cut: { p: at(head, [0, (brow + nape) / 2, 0]), n: unit(turned(head, [0, -8, brow - nape])) } });
  if (look.hair && look.head !== 'hood' && look.cut !== 'bald') {
    const thick = look.cut === 'afro' ? 1.32 : look.cut === 'cropped' || look.cut === 'crest' ? 0.96 : 1;
    if (look.cut !== 'crest') over([4.15 * thick, 4.5 * thick, 4.3 * thick], look.head === 'bare' ? 2.4 : 1.6, look.long ? -4.4 : -2.4, look.hair);
  }
  if (look.head === 'bare') {
    if (look.long) for (const x of [-1, 1]) cone(at(head, [x * 3.7, 1.4, 0]), at(head, [x * 3.8, -4.4, -0.6]), 1.2, 1, look.hair!);
    if (look.cut === 'bun') ball(head, [0, 4.4, -2.6], [2, 1.9, 2], look.hair!);
    if (look.cut === 'crest') box(head, [0, 3.6, -0.6], [0.9, 2, 3.8], look.hair!, 0.7);
    if (look.headset) {
      for (const x of [-1, 1]) ball(head, [x * 4.1, -0.4, -0.2], [0.8, 1.4, 1.3], DARK_STEEL);
      cone(at(head, [4.1, -1.2, 0.4]), at(head, [2.2, -2.8, 3.8]), 0.4, 0.4, DARK_STEEL);
    }
  }
  switch (look.head) {
    case 'helmet': {
      over([4.8, 4.3, 5], 2, -2, look.hat, [0, 1.3, -0.3]);
      cone(at(head, [-3.1, 2.1, 3.3]), at(head, [3.1, 2.1, 3.3]), 0.55, 0.55, look.hat, { tone: -1 });
      for (const x of [-1, 1]) ball(head, [x * 4, -0.6, -0.4], [0.8, 1.5, 1.3], DARK_STEEL); // the headset
      if (look.goggles === 'up') {
        box(head, [0, 3.4, 4], [2.9, 1, 0.9], DARK_STEEL, 0.5);
        for (const x of [-1.4, 1.4]) box(head, [x, 3.5, 4.7], [1, 0.75, 0.5], look.lens!, 0.3, { tone: 1 });
      }
      if (look.goggles === 'down') {
        box(head, [0, -0.2, 3.5], [3.4, 1.3, 1], DARK_STEEL, 0.5);
        for (const x of [-1.6, 1.6]) box(head, [x, -0.1, 4.4], [1.25, 0.8, 0.5], look.lens!, 0.3, { tone: 1 });
      }
      if (look.cross) {
        const f = frame(head, [0, 0.9, -0.2], 90, 0);
        for (const z of [5, -5]) { box(f, [0, 1.6, z], [0.5, 1.4, 0.6], look.trim, 0.1, { tone: 1 }); box(f, [0, 1.6, z], [1.4, 0.5, 0.6], look.trim, 0.1, { tone: 1 }); }
      }
      for (const x of [-1, 1]) cone(at(head, [x * 3.6, -0.5, 0.6]), at(head, [x * 1.6, -3.9, 2.2]), 0.4, 0.4, LEATHER);
      break;
    }
    case 'beret':
      ball(frame(head, [0.9, 3, -0.3], 0, -6, -14), [0, 0, 0], [5.2, 2.1, 5], look.hat);
      cone(at(head, [-3, 1.9, 2.7]), at(head, [3, 1.9, 2.7]), 0.7, 0.7, look.hat, { tone: -1 });
      dots.push({ at: at(head, [-1.9, 3, 4]), colour: GOLD[4], reach: 2 });
      break;
    case 'cap':
      over([4.5, 4.4, 4.7], 2.5, 0.4, look.hat, [0, 0.8, -0.1]);
      box(frame(head, [0, 2.6, 4.9], 0, 4), [0, 0, 0], [3.2, 0.5, 1.9], BLACK, 0.4);
      break;
    case 'peaked':
      ball(frame(head, [0, 4, 0], 0, -10), [0, 0, 0], [5.8, 1.9, 5.7], look.hat);
      ball(head, [0, 2.9, 0], [4.7, 1.2, 4.7], look.trim);
      box(frame(head, [0, 2.2, 4.4], 0, 12), [0, 0, 0], [3.3, 0.45, 1.5], BLACK, 0.4);
      dots.push({ at: at(head, [0, 4.2, 5.6]), colour: GOLD[4], reach: 2 });
      break;
    case 'bandana':
      over([4.4, 4.5, 4.6], 1.6, -0.6, look.hat, [0, 0.6, -0.1]);
      cone(at(head, [-3, 1.8, 3]), at(head, [3, 1.8, 3]), 0.7, 0.7, look.trim);
      for (const x of [-3.9, 3.9]) cone(at(head, [x, 1.5, 1.6]), at(head, [x * 0.5, 0.4, -4]), 0.65, 0.65, look.trim);
      cone(at(head, [0.6, 0.2, -4.4]), at(head, [2.4, -3.6, -6.2]), 0.8, 0.5, look.trim);
      cone(at(head, [-0.4, 0.2, -4.4]), at(head, [-1.4, -4.4, -5.6]), 0.8, 0.5, look.trim);
      break;
    case 'hood':
      ball(head, [0, 0.4, -0.7], [4.9, 5.2, 5], look.hat, { cut: { p: at(head, [0, 0, 2.3]), n: unit(turned(head, [0, -0.45, 1])) } });
      cone(at(head, [0, -3.4, -0.6]), at(chest, [0, 8.8, -0.4]), 3.6, 4.2, look.hat, { tone: -1 });
      box(head, [0, -2.2, 2.6], [2.7, 1.5, 1.5], look.scarf!, 0.6); // a mask over the mouth
      break;
    case 'bare': break;
  }
  if (look.scarf && look.head !== 'hood') {
    cone(at(chest, [-2, 9.8, 0.8]), at(chest, [2, 9.8, 0.8]), 2.1, 2.1, look.scarf);
    cone(at(chest, [1.8, 9.4, 2.4]), at(chest, [2.8, 5.4, 3.9]), 1.1, 0.8, look.scarf);
  }
  return { parts, dots, muzzle };
}

const turned = (f: Frame, p: V3): V3 => sub(at(f, p), f.o);

/** A soldier's picture: SOLDIER_W x SOLDIER_H, standing centred, the feet about GROUND rows over the last one. `t` runs from 0 to 1 through the act. */
export function drawSoldier(name: LookName, weapon: WeaponId, facing: number, act: SoldierAct, t: number): (string | null)[] {
  // the eye rises as the soldier falls, to see the body as it will lie
  const pitch = act === 'fall' ? PITCH + 26 * Math.floor(t * 4) / 3 : PITCH;
  const look = lookOf(name);
  const { parts, dots } = build(look, weapon, stanceOf(act, t, GUNS[weapon], facing, !!look.unarmed));
  return renderModel(parts, dots, { width: SOLDIER_W, height: SOLDIER_H, foot: [SOLDIER_W / 2, SOLDIER_H - GROUND - (act === 'fall' ? Math.floor(t * 4) : 0)], yaw: 180 - 45 * facing, pitch });
}

/** Where the muzzle is as a soldier fires, in pixels from the top left of the tile he stands on. */
export function muzzleAt(name: LookName, weapon: WeaponId, facing: number): { x: number; y: number } | null {
  const look = lookOf(name);
  const { muzzle } = build(look, weapon, stanceOf('fire', 0, GUNS[weapon], facing, !!look.unarmed));
  if (!muzzle) return null;
  const [x, y] = lookFrom(((180 - 45 * facing) * Math.PI) / 180, (PITCH * Math.PI) / 180)(muzzle);
  return { x: Math.round(8 + x), y: Math.round(16 - GROUND - y) };
}

export const DEAD_POSES = 5;
/** The way a body's head points: with it to the left or right the picture is 32x16, with it up 16x32; a curled one lies on 16x16. */
export type Lying = 'left' | 'right' | 'up' | 'curled';
/** A soldier lying dead, one of DEAD_POSES ways (a curled one only has the one). */
export function drawBody(name: LookName, pose: number, head: Lying): { width: number; height: number; pixels: (string | null)[] } {
  const { parts, dots } = build(lookOf(name), 'rifle', stanceOf('dead', (head === 'curled' ? DEAD_POSES : pose) / (DEAD_POSES + 1), GUNS.rifle, 0, false));
  const [width, height] = { left: [32, 16], right: [32, 16], up: [16, 32], curled: [16, 16] }[head];
  // a curled body is seen from higher up and smaller, to fit whole on its one tile
  const view = head === 'curled' ? { pitch: 72, scale: 0.63 } : { pitch: 46, scale: 0.86 };
  const pixels = renderModel(parts, dots, { width, height, foot: [width / 2, height / 2 + 1], yaw: { left: 90, right: -90, up: 0, curled: 90 }[head], ...view });
  return { width, height, pixels };
}
