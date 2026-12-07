// A pixelfx effect written for this game: a hand grenade tumbling through the air, sized for the 16x32 soldiers
// (pixelfx's explosions/grenade draws one far larger, on a fixed path). The game moves it along the throw.
// scripts/bake-fire-fx.mjs points 'pixelfx-core' at the checkout it bakes from. Run: node scripts/bake-fire-fx.mjs <path>
import { hex } from 'pixelfx-core';

export const meta = {
  name: 'Grenade spin',
  desc: 'A small olive grenade tumbling end over end, its cap and fuse spark going round with it.',
  tags: ['grenade', 'projectile', 'throw', 'loop'],
  size: [16, 16],
  origin: [8, 8],
  duration: 0.5,
  loop: true,
  fps: 12,
  bg: 'ground',
  options: { seed: 1 },
};

export function draw(p, t) {
  const a = (t / meta.duration) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
  const OUT = hex('#141a10'), BODY = hex('#6e8446'), LIT = hex('#9ab06a'), CAP = hex('#d0d4de'), SPARK = hex('#ffe26b');
  for (let y = -3; y <= 3; y++) {
    for (let x = -3; x <= 3; x++) {
      const d = Math.hypot(x, y);
      if (d <= 3.2) p.px(x, y, d > 2.2 ? OUT : x + y < -1 ? LIT : BODY);
    }
  }
  p.px(Math.round(sa * 3), Math.round(-ca * 3), CAP);
  p.px(Math.round(sa * 4), Math.round(-ca * 4), SPARK);
}
