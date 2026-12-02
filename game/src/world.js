import { CHAIN_TIME, DRONES, DT, FIELD, GRAZE_RADIUS, HIT_RADIUS, HOME, OVERDRIVE_COMBO, PLAYER_SPEED, bossWave } from './config.js';
import { advanceEnemy, dreadnought, drone, formation } from './enemies.js';
import { mulberry32 } from './random.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const outside = (body, pad = 35) => body.x < FIELD.left - pad || body.x > FIELD.right + pad ||
  body.y < FIELD.top - pad || body.y > FIELD.bottom + pad;
const near = (a, b, radius) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2;
const contactLabels = new Map([
  ['darter', 'DARTER DIVE'], ['weaver', 'WEAVER RAM'], ['splitter', 'SPLITTER RAM'],
  ['mini', 'MINI RAM'], ['bulwark', 'BULWARK RAM'], ['boss', 'DREADNOUGHT HULL']
]);

function enemyContact(point, enemy, padding) {
  if (enemy.kind !== 'boss') return near(point, enemy, enemy.radius + padding);
  const x = (point.x - enemy.x) / (196 + padding);
  const y = (point.y - enemy.y) / (51 + padding);
  return x * x + y * y <= 1;
}

export function startWave(world, wave) {
  world.wave = wave;
  world.waveAge = 0;
  world.scale = (1 + (wave - 1) * 0.06) * 1.25 ** (world.loop - 1);
  world.queue = formation(wave, world.random);
  world.enemies = bossWave(wave) ? [dreadnought(wave)] : [];
  world.hostile = [];
}

export function newWorld(seed = 0x57af011, high = 0, loop = 1) {
  const world = {
    seed, random: mulberry32(seed), high, loop, time: 0, state: 'play', downBy: '',
    player: { ...HOME, cooldown: 0, invulnerable: 0, tilt: 0 },
    score: 0, lives: 3, survived: 0, chain: 0, chainKills: 0, combo: 1, best: 1, grazes: 0,
    shots: [], cores: [], sparks: [], rings: [], floaters: [], pickups: [], impact: 0, grazeFlash: 0, shieldFlash: 0
  };
  startWave(world, 1);
  return world;
}

function award(world, points) {
  world.score += points * world.combo;
  world.high = Math.max(world.high, world.score);
}

function burst(world, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = world.random() * Math.PI * 2;
    const speed = 45 + world.random() * 230;
    world.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.16 + world.random() * 0.38, color });
  }
}

function kill(world, enemy) {
  world.chain = CHAIN_TIME;
  world.chainKills++;
  world.combo = Math.min(16, 1 + Math.floor(world.chainKills / 4));
  world.best = Math.max(world.best, world.combo);
  award(world, DRONES[enemy.kind].score);
  world.cores.push({ x: enemy.x, y: enemy.y, life: 4 });
  world.rings.push({ x: enemy.x, y: enemy.y, life: 0.32, maxLife: 0.32, color: DRONES[enemy.kind].color });
  burst(world, enemy.x, enemy.y, DRONES[enemy.kind].color, 19);
  if (enemy.kind === 'splitter') {
    for (const direction of [-1, 0, 1]) {
      const mini = drone('mini', enemy.x + direction * 19, enemy.y + 10);
      mini.vx = direction * 195;
      world.enemies.push(mini);
    }
    if (world.random() < 0.19) world.pickups.push({ x: enemy.x, y: enemy.y, life: 6 });
  }
}

function hit(world, source) {
  const player = world.player;
  if (player.invulnerable > 0) return;
  if (player.shield) {
    player.shield = false;
    player.invulnerable = 0.5;
    world.shieldFlash = 0.5;
    burst(world, player.x, player.y, '#9fffea', 34);
    return;
  }
  burst(world, player.x, player.y, '#fff2cc', 30);
  world.impact = 0.45;
  world.lives--;
  if (!world.lives) {
    world.state = 'over';
    world.downBy = source;
    return;
  }
  Object.assign(player, HOME, { invulnerable: 2 });
}

function segmentDistance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function graze(world, bullet) {
  bullet.grazed = true;
  world.grazes++;
  award(world, 50);
  world.grazeFlash = 0.45;
  const { x, y } = world.player;
  world.floaters.push({ x, y, life: 0.92, points: 50 * world.combo });
  world.rings.push({ x, y, life: 0.28, maxLife: 0.28, color: '#ffda79' });
}

export function tick(world, input) {
  if (world.state === 'title') {
    world.time += DT;
    if (input.fire) world.state = 'play';
    return;
  }
  if (world.state !== 'play') return;
  world.time += DT;
  world.waveAge += DT;
  world.impact = Math.max(0, world.impact - DT);
  world.grazeFlash = Math.max(0, world.grazeFlash - DT);
  world.shieldFlash = Math.max(0, world.shieldFlash - DT);
  world.chain = Math.max(0, world.chain - DT);
  if (!world.chain) {
    world.chainKills = 0;
    world.combo = 1;
  }

  const player = world.player;
  let oldX = player.x;
  let oldY = player.y;
  const length = Math.max(1, Math.hypot(input.x, input.y));
  player.x = clamp(player.x + input.x / length * PLAYER_SPEED * DT, FIELD.left + 10, FIELD.right - 10);
  player.y = clamp(player.y + input.y / length * PLAYER_SPEED * DT, FIELD.top + 10, FIELD.bottom - 10);
  player.tilt += (input.x - player.tilt) * 0.22;
  player.invulnerable = Math.max(0, player.invulnerable - DT);
  player.cooldown -= DT;
  if (input.fire && player.cooldown <= 0) {
    for (const offset of [-9, 9]) world.shots.push({ x: player.x + offset, y: player.y - 17, vx: 0, vy: -970 });
    player.cooldown = world.combo >= OVERDRIVE_COMBO ? 0.078 : 0.15;
  }

  while (world.queue.length && world.queue[0].time <= world.waveAge) {
    const { kind, x } = world.queue.shift();
    world.enemies.push(drone(kind, x));
  }
  for (const enemy of world.enemies) advanceEnemy(enemy, world);

  for (const shot of world.shots) {
    shot.y += shot.vy * DT;
    const enemy = world.enemies.find(target => target.hp > 0 && enemyContact(shot, target, 3));
    if (!enemy) continue;
    shot.spent = true;
    enemy.hp--;
    enemy.flash = 0.11;
    if (!enemy.hp) kill(world, enemy);
  }
  world.shots = world.shots.filter(shot => !shot.spent && !outside(shot));
  world.enemies = world.enemies.filter(enemy => enemy.hp > 0);

  for (const bullet of world.hostile) {
    const ax = bullet.x - oldX;
    const ay = bullet.y - oldY;
    bullet.x += bullet.vx * DT;
    bullet.y += bullet.vy * DT;
    const bx = bullet.x - player.x;
    const by = bullet.y - player.y;
    const closest = segmentDistance(ax, ay, bx, by);
    if (closest <= HIT_RADIUS + bullet.radius) {
      bullet.spent = true;
      const lives = world.lives;
      hit(world, 'ENEMY FIRE');
      if (world.state !== 'play') return;
      if (world.lives !== lives) {
        oldX = player.x;
        oldY = player.y;
      }
    } else if (!bullet.grazed) {
      bullet.inGraze = bullet.inGraze || closest <= GRAZE_RADIUS;
      if (bullet.inGraze && Math.hypot(bx, by) > GRAZE_RADIUS) graze(world, bullet);
    }
  }
  world.hostile = world.hostile.filter(bullet => !bullet.spent && !outside(bullet));

  for (const enemy of world.enemies) {
    if (enemyContact(player, enemy, HIT_RADIUS - (enemy.kind === 'boss' ? 0 : enemy.radius * 0.25))) {
      hit(world, contactLabels.get(enemy.kind) ?? enemy.kind.toUpperCase() + ' RAM');
    }
    if (world.state !== 'play') return;
  }
  for (const core of world.cores) {
    core.y += 47 * DT;
    core.life -= DT;
    if (!near(player, core, 21)) continue;
    core.life = 0;
    award(world, 100);
    world.chain += 0.5;
    burst(world, core.x, core.y, '#67ffe5', 8);
  }
  world.cores = world.cores.filter(core => core.life > 0);
  for (const pickup of world.pickups) {
    pickup.y += 57 * DT;
    pickup.life -= DT;
    if (near(player, pickup, 24)) {
      player.shield = true;
      pickup.life = 0;
      burst(world, pickup.x, pickup.y, '#9fffea', 16);
    }
  }
  world.pickups = world.pickups.filter(pickup => pickup.life > 0);
  for (const floater of world.floaters) floater.life -= DT;
  world.floaters = world.floaters.filter(floater => floater.life > 0);
  for (const ring of world.rings) ring.life -= DT;
  world.rings = world.rings.filter(ring => ring.life > 0);
  for (const spark of world.sparks) {
    spark.x += spark.vx * DT;
    spark.y += spark.vy * DT;
    spark.life -= DT;
  }
  world.sparks = world.sparks.filter(spark => spark.life > 0);

  if (!world.queue.length && !world.enemies.length) {
    world.survived = world.wave;
    if (world.wave === 10) world.state = 'clear';
    else startWave(world, world.wave + 1);
  }
}
