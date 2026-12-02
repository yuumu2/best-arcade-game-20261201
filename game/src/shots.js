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

function chainPilot(world) {
  const target = world.enemies.filter(enemy => enemy.y < 640)
    .sort((a, b) => a.hp - b.hp || b.y - a.y)[0] ?? world.queue[0];
  const x = target?.x ?? 640;
  return {
    x: axis(x - world.player.x),
    y: axis(608 - world.player.y),
    fire: world.enemies.length > 0
  };
}

const frames = { gameover: 1320 };

function pilotFrame(world) {
  tick(world, pilot(world));
}

export function coverFrame() {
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
    const leftEnemies = world.enemies.filter(enemy => enemy.kind !== 'boss' && enemy.x < 640).length;
    const leftBullets = world.hostile.filter(bullet => bullet.x < 640).length;
    const bossLeft = boss.x < 640 ? 1 : 0;
    const left = bossLeft + leftEnemies + leftBullets;
    const fill = bossLeft * 6 + leftEnemies * 3 + leftBullets;
    const telling = Number(boss.phase === 'tell');
    if (!best || (best.tier - tier || fill - best.fill || combo - best.combo || chain - best.chain ||
        hostile - best.hostile || left - best.left || telling - best.telling) > 0) {
      best = { frame, tier, combo, chain, hostile, left, telling, fill, bossLeft, bossX: boss.x, leftEnemies, leftBullets };
    }
  }
  if (best) return best.frame;
  throw new Error('No matching cover frame within 14000 frames');
}

export function grazeFrame() {
  const world = newWorld(SHOT_SEED);
  const comboThresholds = [8, 6, 5, 4, 3, 2];
  let best;
  for (let frame = 1; frame <= 30000; frame++) {
    tick(world, chainPilot(world));
    if (world.state !== 'play') break;
    if (world.player.invulnerable > 0 || world.combo < 2) continue;
    const points = Math.max(0, ...world.floaters.filter(floater => floater.life >= 0.5)
      .map(floater => floater.points));
    if (!points) continue;
    const tier = comboThresholds.findIndex(combo => world.combo >= combo) + 1;
    const hostile = world.hostile.length;
    if (!best || (best.tier - tier || points - best.points || hostile - best.hostile) > 0) {
      best = { frame, tier, points, hostile };
    }
  }
  if (best) return best.frame;
  throw new Error('No matching graze frame within 30000 frames');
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
  if (scene === 'graze') {
    const count = grazeFrame();
    const world = newWorld(SHOT_SEED);
    for (let frame = 0; frame < count; frame++) tick(world, chainPilot(world));
    return world;
  }
  if (!Object.hasOwn(frames, scene)) throw new Error(`Unknown shot scene: ${scene}`);
  const world = newWorld(SHOT_SEED);
  for (let frame = 0; frame < frames[scene]; frame++) {
    const command = scene === 'gameover' && frame > 970 ? idle : pilot(world);
    tick(world, command);
  }
  return world;
}
