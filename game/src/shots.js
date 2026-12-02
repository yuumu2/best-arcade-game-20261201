import { newWorld, tick } from './world.js';

export const SHOT_SEED = 0x57af011;
const idle = { x: 0, y: 0, fire: false };
const axis = distance => Math.max(-1, Math.min(1, distance / 17));

export function pilot(world) {
  const target = world.enemies.filter(enemy => enemy.y < 566)
    .sort((a, b) => b.y - a.y)[0] ?? world.queue[0];
  const x = target?.x ?? 640;
  return {
    x: axis(x - world.player.x),
    y: axis(608 - world.player.y),
    fire: Boolean(target)
  };
}

const frames = { graze: 536, gameover: 1320 };

function pilotFrame(world) {
  tick(world, pilot(world));
}

function coverFrame() {
  const world = newWorld(SHOT_SEED);
  let best;
  for (let frame = 1; frame <= 14000; frame++) {
    pilotFrame(world);
    if (world.state !== 'play' || world.wave > 5 || (world.wave === 5 && world.waveAge > 30)) break;
    if (world.wave !== 5 || world.waveAge < 2.6 || world.hostile.length < 4) continue;
    const boss = world.enemies.find(enemy => enemy.kind === 'boss');
    if (!boss) continue;
    let tier = 4;
    if (boss.flash <= 0) {
      const { invulnerable } = world.player;
      if (invulnerable <= 0) tier = 1;
      else if (Math.floor(invulnerable * 12) % 2 === 0) tier = 2;
      else tier = 3;
    }
    const { combo, chain } = world;
    const hostile = world.hostile.length;
    const left = world.enemies.filter(enemy => enemy.x < 640).length +
      world.hostile.filter(bullet => bullet.x < 640).length;
    const telling = Number(boss.phase === 'tell');
    if (!best || (best.tier - tier || combo - best.combo || chain - best.chain ||
        hostile - best.hostile || left - best.left || telling - best.telling) > 0) {
      best = { frame, tier, combo, chain, hostile, left, telling };
    }
  }
  if (best) return best.frame;
  throw new Error('No matching cover frame within 14000 frames');
}

export function captureScene(scene) {
  if (scene === 'systems') {
    const world = newWorld(SHOT_SEED);
    world.state = 'title';
    for (let frame = 0; frame < 45; frame++) tick(world, idle);
    return world;
  }
  if (scene === 'cover') {
    const count = coverFrame();
    const world = newWorld(SHOT_SEED);
    for (let frame = 0; frame < count; frame++) pilotFrame(world);
    return world;
  }
  if (!Object.hasOwn(frames, scene)) throw new Error(`Unknown shot scene: ${scene}`);
  const world = newWorld(SHOT_SEED);
  let grazeLane;
  for (let frame = 0; frame < frames[scene]; frame++) {
    let command = scene === 'gameover' && frame > 970 ? idle : pilot(world);
    if (scene === 'graze' && frame >= 325) {
      const bullet = world.hostile.find(candidate => {
        const distance = world.player.y - candidate.y;
        return candidate.vy > 130 && distance > 70 && distance < 126;
      });
      if (grazeLane === undefined && bullet) {
        grazeLane = bullet.x + (world.player.y - bullet.y) / bullet.vy * bullet.vx - 23;
      }
      const dx = (grazeLane ?? world.player.x) - world.player.x;
      command = { x: axis(dx), y: 0, fire: frame === 424 };
    }
    tick(world, command);
  }
  return world;
}
