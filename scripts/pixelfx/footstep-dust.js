// A pixelfx effect written for this game (pixelfx has no footstep): the little puff a boot kicks up on a dry floor.
// scripts/bake-fire-fx.mjs points 'pixelfx-core' at the checkout it bakes from. Run: node scripts/bake-fire-fx.mjs <path>
import { Particles, P, Rng, fit, mix, WHITE } from 'pixelfx-core';

export const meta = {
  name: 'Footstep dust',
  desc: 'A boot comes down on dry ground: two soft puffs of dust roll out low along the floor, a few grains hop and the haze settles.',
  tags: ['dust', 'footstep', 'walk', 'ground', 'one-shot'],
  size: [40, 24],
  origin: [20, 20],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: 'ground',
  options: { palette: ['#3a2a20', '#5e4636', '#8a6a4c', '#b8956a', '#d8b98a', '#efd9b0', '#ffffff'], seed: 3 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), floor = () => 0;
  const ps = new Particles({ rng: R, ground: floor });
  // two soft puffs rolling out low to each side with a hint of lift; the game draws them over the boots for a moment
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1, v = R.range(22, 52);
    ps.spawn(P.DUST, side * R.range(0, 2), -R.range(0.5, 2), side * v, -R.range(2, 10), R.range(0.3, 0.5),
      R.chance(0.5) ? C[5] : mix(C[4], WHITE, 0.3), R.range(1.7, 2.8));
  }
  // grains kicked up, hopping once
  for (let i = 0; i < 4; i++) {
    const a = R.range(-1.1, 1.1), v = R.range(25, 50);
    ps.spawn(P.GRIT, R.range(-2, 2), -1, Math.sin(a) * v, -R.range(20, 42), R.range(0.3, 0.5), R.pick([C[3], C[2], C[4]]), 1);
  }
  return {
    update(dt) { ps.update(dt); },
    drawBack(p) { ps.draw(p, 'back'); },
    draw(p) { ps.draw(p, 'front'); },
  };
}
