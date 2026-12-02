import { DT, FIELD, PLAYER_SPEED } from './config.js';
import { newWorld, tick } from './world.js';

export const SHOT_SEED = 0x57af011;
const OVERDRIVE_MIN = 8;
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

function velocityOf(enemy, world) {
  const scale = world.scale;
  switch (enemy.kind) {
    case 'darter':
      if (enemy.phase === 'dive') return [enemy.vx, enemy.vy];
      return [0, 48 * scale];
    case 'weaver': return [Math.cos(enemy.age * 3.2) * 240, 40 * scale];
    case 'splitter': return [0, 33 * scale];
    case 'bulwark': return [0, 26 * scale];
    case 'mini': return [enemy.vx * 0.5, 93 * scale];
    default: return [0, 0];
  }
}

const steer = distance => Math.max(-1, Math.min(1, distance / 14));
const clampField = (value, low, high) => Math.min(high, Math.max(low, value));

export function clearPilot(world) {
  const player = world.player;
  const boss = world.enemies.find(enemy => enemy.kind === 'boss');
  const target = boss ?? world.enemies.filter(enemy => enemy.y < 640)
    .sort((a, b) => a.hp - b.hp || b.y - a.y)[0] ?? world.queue[0];
  const aimX = target ? target.x : 640;

  const candidateX = new Set([player.x, aimX]);
  for (const dx of [-380, -240, -150, -90, -50, -25, 25, 50, 90, 150, 240, 380])
    candidateX.add(clampField(player.x + dx, FIELD.left + 14, FIELD.right - 14));
  candidateX.add(clampField(aimX, FIELD.left + 14, FIELD.right - 14));

  let best;
  for (const cx of candidateX) for (const cy of [605, 622, 640]) {
    const dist = Math.hypot(cx - player.x, cy - player.y);
    const travel = dist / PLAYER_SPEED;
    let danger = 0;
    for (const bullet of world.hostile) {
      let minD = Infinity;
      for (let s = 0; s <= 10; s++) {
        const t = 0.6 * s / 10;
        const f = travel ? Math.min(1, t / travel) : 1;
        const d = Math.hypot(bullet.x + bullet.vx * t - (player.x + (cx - player.x) * f),
          bullet.y + bullet.vy * t - (player.y + (cy - player.y) * f));
        if (d < minD) minD = d;
      }
      if (minD < 58) danger += (58 - minD) * (58 - minD) * 0.5;
      if (minD < 20) danger += 900;
    }
    for (const enemy of world.enemies) {
      if (enemy.kind === 'boss') continue;
      const [vx, vy] = velocityOf(enemy, world);
      let minD = Infinity;
      for (let s = 0; s <= 8; s++) {
        const t = 0.45 * s / 8;
        const f = travel ? Math.min(1, t / travel) : 1;
        const d = Math.hypot(enemy.x + vx * t - (player.x + (cx - player.x) * f),
          enemy.y + vy * t - (player.y + (cy - player.y) * f)) - enemy.radius * 0.75;
        if (d < minD) minD = d;
      }
      const weight = enemy === target ? 0.12 : 0.3;
      const reach = enemy.kind === 'mini' ? 58 : 52;
      if (minD < reach) danger += (reach - minD) * (reach - minD) * weight;
      if (minD < 16) danger += 600;
    }
    let score = -danger - Math.abs(cx - aimX) * 0.5 - Math.abs(cy - 622) * 0.12 - dist * 0.01;
    if (target && Math.abs(cx - aimX) < 20) score += 40;
    if (boss && Math.abs(cx - aimX) < 180) score += 24;
    for (const pickup of world.pickups) score += Math.max(0, 30 - Math.abs(cx - pickup.x) * 0.12);
    if (!best || score > best.score) best = { score, cx, cy };
  }
  return { x: steer(best.cx - player.x), y: steer(best.cy - player.y), fire: world.enemies.length > 0 };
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

export function chaosFrame() {
  const world = newWorld(SHOT_SEED);
  let strict;
  let any;
  for (let frame = 1; frame <= 300000; frame++) {
    tick(world, clearPilot(world));
    if (world.state !== 'play') break;
    if (world.wave !== 9 && world.wave !== 10) continue;
    const kinds = new Set(world.enemies.map(enemy => enemy.kind)).size;
    const hostile = world.hostile.length;
    const overdrive = world.combo >= OVERDRIVE_MIN;
    const grazeLive = world.floaters.some(floater => floater.life >= 0.5);
    const tier = world.player.invulnerable <= 0 ? 1 : 2;
    const score = kinds * 100 + hostile * 12 + world.combo * 6 +
      (grazeLive ? 60 : 0) + (overdrive ? 40 : 0) - (tier - 1) * 500;
    if (!any || score > any.score) any = { frame, score };
    if (kinds >= 3 && hostile >= 6 && (overdrive || grazeLive) && (!strict || score > strict.score))
      strict = { frame, score };
  }
  const best = strict ?? any;
  if (best) return best.frame;
  throw new Error('No chaos frame found');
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
  if (scene === 'clear') {
    const world = newWorld(SHOT_SEED);
    for (let frame = 0; frame < 300000; frame++) {
      tick(world, clearPilot(world));
      if (world.state === 'clear') return world;
      if (world.state !== 'play') break;
    }
    throw new Error('Capture pilot did not clear within 300000 frames');
  }
  if (scene === 'chaos') {
    const count = chaosFrame();
    const world = newWorld(SHOT_SEED);
    for (let frame = 0; frame < count; frame++) tick(world, clearPilot(world));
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
