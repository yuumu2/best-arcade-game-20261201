import { BOSS_TURRETS, DRONES, DT, FIELD, WAVES, bossWave } from './config.js';

export function formation(wave, random) {
  const counts = [...WAVES[wave - 1]];
  const order = [];
  while (counts.some(Boolean)) {
    for (const [i, kind] of ['darter', 'weaver', 'splitter', 'bulwark'].entries()) {
      const amount = Math.min(counts[i], i === 0 ? 3 : 1);
      for (let n = 0; n < amount; n++) order.push(kind);
      counts[i] -= amount;
    }
  }
  return order.map((kind, i) => ({
    kind,
    time: (bossWave(wave) ? 1.57 : 0.3) + i * (0.42 - wave * 0.012),
    x: 640 + Math.sin(i * 0.56 + wave) * 373 + (random() - 0.5) * 76
  }));
}

export function drone(kind, x, y = 117) {
  const stats = DRONES[kind];
  return { kind, x, y, anchor: x, age: 0, hp: stats.hp, radius: stats.radius,
    phase: 'enter', clock: 0, flash: 0, vx: 0, vy: 0 };
}

export function dreadnought(wave) {
  const boss = drone('boss', 640, 101);
  boss.hp = wave === 10 ? 106 : DRONES.boss.hp;
  boss.maxHp = boss.hp;
  boss.turret = 0;
  boss.phase = 'enter';
  boss.clock = 0.52;
  return boss;
}

function advanceBoss(enemy, world) {
  const { scale } = world;
  enemy.age += DT;
  enemy.flash = Math.max(0, enemy.flash - DT);
  enemy.clock -= DT;
  enemy.y = Math.min(203, 101 + enemy.age * 91 * scale) + 8 * Math.sin(enemy.age * 1.7);
  enemy.x = 640 + Math.sin(Math.max(0, enemy.age - 1.1) * 0.88 * scale) * 226;
  if (enemy.clock > 0) return;
  if (enemy.phase !== 'tell') {
    enemy.phase = 'tell';
    enemy.clock = 0.6;
    return;
  }
  const enraged = enemy.hp / enemy.maxHp < 0.5;
  const spread = enraged || world.wave === 10 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.18, 0, 0.18];
  for (const angle of spread) {
    aimed(world, enemy.x + BOSS_TURRETS[enemy.turret], enemy.y + 52, 274 * scale, angle);
  }
  enemy.turret = (enemy.turret + 1) % 3;
  enemy.phase = 'reload';
  enemy.clock = (enraged ? 0.34 : 0.65) / scale;
}

export function aimed(world, x, y, speed, offset = 0) {
  const angle = Math.atan2(world.player.y - y, world.player.x - x) + offset;
  world.hostile.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: 5 });
}

export function advanceEnemy(enemy, world) {
  if (enemy.kind === 'boss') {
    advanceBoss(enemy, world);
    return;
  }
  const scale = world.scale;
  const speed = DRONES[enemy.kind].speed * scale;
  enemy.age += DT * scale;
  enemy.flash = Math.max(0, enemy.flash - DT);
  enemy.clock -= DT * scale;

  if (enemy.kind === 'darter') {
    if (enemy.phase === 'enter') {
      enemy.y += speed * DT;
      if (enemy.age >= 1.4) {
        enemy.phase = 'tell';
        enemy.clock = 0.72;
      }
    } else if (enemy.phase === 'tell' && enemy.clock <= 0) {
      const angle = Math.atan2(world.player.y - enemy.y, world.player.x - enemy.x);
      enemy.vx = Math.cos(angle) * 365 * scale;
      enemy.vy = Math.sin(angle) * 365 * scale;
      enemy.phase = 'dive';
    } else if (enemy.phase === 'dive') {
      enemy.x += enemy.vx * DT;
      enemy.y += enemy.vy * DT;
    }
  } else if (enemy.kind === 'weaver') {
    enemy.y += speed * DT;
    enemy.x = enemy.anchor + Math.sin(enemy.age * 3.2) * 75;
    if (enemy.phase === 'tell' && enemy.clock <= 0) {
      aimed(world, enemy.x, enemy.y + 16, 275 * scale);
      enemy.phase = 'enter';
      enemy.clock = 1.25;
    } else if (enemy.phase === 'enter' && enemy.clock <= 0 && enemy.age > 0.65) {
      enemy.phase = 'tell';
      enemy.clock = 0.58;
    }
  }

  if (enemy.kind === 'splitter' || enemy.kind === 'bulwark') enemy.y += speed * DT;
  if (enemy.kind === 'mini') {
    enemy.y += speed * DT;
    enemy.x += enemy.vx * DT;
    enemy.vx *= 0.965;
  }

  // Missed drones re-enter so a wave only advances when its targets are cleared.
  if (enemy.y > FIELD.bottom + 42 || enemy.y < FIELD.top - 42 ||
      enemy.x < FIELD.left - 42 || enemy.x > FIELD.right + 42) {
    Object.assign(enemy, drone(enemy.kind, enemy.anchor));
  }
}

export function tellStrength(enemy) {
  if (enemy.phase !== 'tell') return 0;
  if (enemy.kind === 'darter') {
    return enemy.clock > 0.54 || (enemy.clock < 0.33 && enemy.clock > 0.14) ? 1 : 0.24;
  }
  return 1 - Math.max(0, enemy.clock) / 0.7;
}
