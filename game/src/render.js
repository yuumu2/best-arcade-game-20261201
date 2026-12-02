import { BOSS_TURRETS, CHAIN_TIME, DRONES, FIELD, HEIGHT, OVERDRIVE_COMBO, WIDTH, bossWave } from './config.js';
import { tellStrength } from './enemies.js';
import { mulberry32 } from './random.js';

const ink = '#eff8ff';
const pale = '#98b2ce';
const aqua = '#64f6e5';
const gold = '#ffda79';
const mono = 'monospace';
const display = 'system-ui, sans-serif';
const random = mulberry32(36018);
const stars = Array.from({ length: 220 }, () => ({
  x: random() * WIDTH, y: random() * HEIGHT, size: 0.6 + random() * 2,
  light: 0.13 + random() * 0.63
}));
const brightStars = Array.from({ length: 24 }, () => ({
  x: FIELD.left + random() * (FIELD.right - FIELD.left),
  y: random() * (FIELD.bottom - FIELD.top),
  size: 2.5 + random() * 1.5,
  light: 0.55 + random() * 0.35
}));

function text(ctx, value, x, y, size, color = ink, align = 'left', font = mono) {
  ctx.font = `700 ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function polygon(ctx, points, fill, stroke, lineWidth = 1.7) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function line(ctx, x, y, endX, endY, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function ring(ctx, x, y, radius, color, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 1, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function clipField(ctx) {
  ctx.beginPath();
  ctx.rect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);
  ctx.clip();
}

function background(ctx, world) {
  const haze = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  haze.addColorStop(0, '#040a20');
  haze.addColorStop(0.55, '#0b1438');
  haze.addColorStop(1, '#04071a');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  clipField(ctx);
  glow(ctx, 280, 320, 390, '#143d625e');
  glow(ctx, 1040, 400, 480, '#57296652');
  const band = ctx.createLinearGradient(580, 262, 700, 518);
  band.addColorStop(0, '#8ebaff00');
  band.addColorStop(0.5, '#8ebaff15');
  band.addColorStop(1, '#8ebaff00');
  ctx.fillStyle = band;
  ctx.fillRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);
  glow(ctx, 420, 412, 220, '#21baad29');
  glow(ctx, 846, 338, 246, '#ca3aab26');
  for (const star of stars) {
    ctx.globalAlpha = star.light;
    ctx.fillStyle = star.size > 2.25 ? '#a4e8ff' : '#8a9fc1';
    ctx.fillRect(star.x, (star.y + world.time * star.size * 7) % HEIGHT, star.size, star.size);
  }
  for (const star of brightStars) {
    const y = FIELD.top + (star.y + world.time * star.size * 12) % (FIELD.bottom - FIELD.top);
    ctx.globalAlpha = star.light * 0.45;
    line(ctx, star.x - 4, y, star.x + 4, y, '#9fdcff');
    line(ctx, star.x, y - 4, star.x, y + 4, '#9fdcff');
    ctx.globalAlpha = star.light;
    ctx.fillStyle = '#daefff';
    ctx.fillRect(star.x - star.size / 2, y - star.size / 2, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  const overdrive = world.combo >= OVERDRIVE_COMBO;
  if (overdrive) {
    glow(ctx, 37, 470, 324, '#ff9c3937');
    glow(ctx, 1243, 470, 324, '#ff9c3937');
    glow(ctx, 640, 720, 440, '#f1a73224');
    ctx.strokeStyle = '#eda74d48';
    ctx.lineWidth = 2;
    ctx.strokeRect(FIELD.left + 7, FIELD.top + 7, FIELD.right - FIELD.left - 14, FIELD.bottom - FIELD.top - 14);
  }
  ctx.restore();
  ctx.strokeStyle = world.grazeFlash > 0 ? '#ffe6a4' : overdrive ? '#f0b555' : '#455e8c80';
  ctx.lineWidth = world.grazeFlash > 0 || overdrive ? 3 : 1;
  ctx.strokeRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);
  for (const x of [FIELD.left, FIELD.right]) {
    const sign = x === FIELD.left ? 1 : -1;
    for (const y of [FIELD.top, FIELD.bottom]) {
      const rise = y === FIELD.top ? 1 : -1;
      line(ctx, x, y, x + sign * 33, y, '#76bdd6', 2);
      line(ctx, x, y, x, y + rise * 23, '#76bdd6', 2);
    }
    for (let y = 148; y < 658; y += 43) line(ctx, x, y, x + sign * 6, y, '#6886a77d');
  }
}

function wasp(ctx, x, y, time, scale = 1, tilt = 0, active = true, overdrive = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(tilt * 0.19);
  if (overdrive) {
    glow(ctx, 0, 4, 82, '#ffb53d9e');
    polygon(ctx, [-21, 7, -10, 12, -14, 32, -26, 48, -22, 25], '#ffa73abb');
    polygon(ctx, [21, 7, 10, 12, 14, 32, 26, 48, 22, 25], '#ffa73abb');
    ring(ctx, 0, 0, 30 + 2 * Math.sin(time * 22), '#ffc86a9f', 1.5);
  }
  if (active) {
    glow(ctx, 0, 8, 45, '#ffad3650');
    polygon(ctx, [-10, 13, -4, 14, -7, 29 + 6 * Math.sin(time * 43), 3, 15,
      9, 12, 11, 26, 0, 39 + 6 * Math.cos(time * 36)], '#f8a444');
  }
  if (active && !overdrive) glow(ctx, 0, 0, 54, '#ffbe6e47');
  polygon(ctx, [0, -22, 9, -5, 22, 13, 10, 10, 7, 17, 0, 11, -7, 17,
    -10, 10, -22, 13, -9, -5], overdrive ? '#ffd063' : '#d18a35', '#ffe59c');
  polygon(ctx, [0, -21, 7, 3, 0, 11, -7, 3], '#fff5c7');
  if (active) line(ctx, -13, 6, -5, -9, '#fff1b899');
  polygon(ctx, [0, -8, 4, 3, 0, 7, -4, 3], '#203455');
  if (active) ring(ctx, 0, 0, 3, '#ffffff');
  ctx.restore();
}

function drawBoss(ctx, enemy) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  glow(ctx, 0, 7, 246, '#bd254b4a');

  const hull = ctx.createLinearGradient(0, -40, 0, 55);
  hull.addColorStop(0, '#f54d71');
  hull.addColorStop(0.49, '#b7264c');
  hull.addColorStop(1, '#581835');
  ctx.beginPath();
  ctx.moveTo(-210, 2);
  ctx.lineTo(-173, -26);
  ctx.lineTo(-83, -26);
  ctx.lineTo(-48, -44);
  ctx.lineTo(48, -44);
  ctx.lineTo(83, -26);
  ctx.lineTo(173, -26);
  ctx.lineTo(210, 2);
  ctx.lineTo(177, 35);
  for (const x of [128, 0, -128]) {
    ctx.lineTo(x + 29, 35);
    ctx.bezierCurveTo(x + 24, 67, x - 24, 67, x - 29, 35);
  }
  ctx.lineTo(-177, 35);
  ctx.closePath();
  ctx.fillStyle = enemy.flash ? '#fff7f4' : hull;
  ctx.fill();
  ctx.strokeStyle = '#ff9cab';
  ctx.lineWidth = 3;
  ctx.stroke();

  line(ctx, -43, -39, 43, -39, '#ffd6de99');
  polygon(ctx, [-178, -4, -66, -4, -41, -25, 41, -25, 66, -4, 178, -4,
    155, 13, -155, 13], '#4c1736', '#ff8b9b', 1.5);
  line(ctx, -38, -11, 38, -11, '#fff5cb', 3);
  for (const [i, x] of BOSS_TURRETS.entries()) {
    const charging = enemy.phase === 'tell' && i === enemy.turret;
    if (charging) {
      const charge = 1 - enemy.clock / 0.6;
      glow(ctx, x, 39, 71 + charge * 15, '#ffb638bc');
      ring(ctx, x, 39, 21 + charge * 9, '#ffe497', 2);
    }
    polygon(ctx, [x - 12, 35, x, 27, x + 12, 35, x, 47], charging ? '#fff0b5' : '#731d40',
      charging ? '#fff7de' : '#ed779f', 2);
  }
  ctx.restore();
}

function drawDrone(ctx, enemy) {
  if (enemy.kind === 'boss') {
    drawBoss(ctx, enemy);
    return;
  }
  const color = DRONES[enemy.kind].color;
  const charge = tellStrength(enemy);
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  glow(ctx, 0, 4, enemy.radius + 32, color + '42');
  if (charge) {
    glow(ctx, 0, 0, 53, enemy.kind === 'darter' ? '#ff395b92' : '#ae64ff86');
    ring(ctx, 0, 0, enemy.radius + 10 + 4 * charge, charge > 0.95 ? '#fff9de' : color, 2);
  }
  const fill = enemy.flash || charge > 0.95 ? '#fff9ec' : color;
  if (enemy.kind === 'darter') {
    if (enemy.phase === 'dive') {
      ctx.rotate(Math.atan2(enemy.vy, enemy.vx) - Math.PI / 2);
      polygon(ctx, [-7, -11, 0, -37, 7, -11], '#ff637866');
    }
    polygon(ctx, [-22, -12, -13, -8, 0, -15, 13, -8, 22, -12, 15, 6, 0, 18, -15, 6], fill, '#ffd0c9');
    line(ctx, -12, -5, -2, -11, '#fff1e6');
    polygon(ctx, [-9, -5, 0, -9, 9, -5, 0, 10], '#311a35');
    line(ctx, -6, 0, 6, 0, '#fff0cf', 2);
  } else if (enemy.kind === 'weaver') {
    polygon(ctx, [-24, 1, -14, -13, 0, -8, 14, -13, 24, 1, 11, 3, 0, 18, -11, 3], fill, '#eadbff');
    line(ctx, -13, -10, -3, -7, '#f8efff');
    polygon(ctx, [-9, 0, 0, -8, 9, 0, 0, 12], '#231842');
    ring(ctx, 0, 2, 4 + charge * 4, '#f8d4ff', 2);
    if (charge) glow(ctx, 0, 5, 22, '#f4c4ffcc');
  }
  if (enemy.kind === 'splitter' || enemy.kind === 'mini') {
    if (enemy.kind === 'mini') ctx.scale(0.48, 0.48);
    polygon(ctx, [-27, -9, -14, -21, 14, -21, 27, -9, 24, 15, 0, 24, -24, 15], fill, '#ceffdc');
    polygon(ctx, [-14, 0, -7, -9, 7, -9, 14, 0, 9, 12, -9, 12], '#153f38');
    for (const x of [-10, 0, 10]) ring(ctx, x, 4, 2.5, '#d3ffe4', 2);
  }
  if (enemy.kind === 'bulwark') {
    polygon(ctx, [-31, -10, -20, -24, 20, -24, 31, -10, 29, 17, 16, 25,
      -16, 25, -29, 17], fill, '#ffebc8');
    polygon(ctx, [-12, -12, 12, -12, 17, 3, 8, 18, -8, 18, -17, 3], '#663038', '#ffca7e');
    line(ctx, -8, 2, 8, 2, '#fff4c4', 3);
    if (enemy.hp <= 5) {
      line(ctx, -23, -17, -19, -4, '#5a2532', 3);
      line(ctx, -19, -4, -27, 10, '#5a2532', 3);
    }
    if (enemy.hp <= 3) {
      line(ctx, 26, -13, 18, 2, '#5a2532', 3);
      line(ctx, 18, 2, 25, 17, '#5a2532', 3);
      line(ctx, 16, 2, 6, 13, '#5a2532', 2);
    }
  }
  ctx.restore();
}

function shieldIcon(ctx, x, y) {
  polygon(ctx, [x - 10, y - 8, x, y - 12, x + 10, y - 8, x + 8, y + 4,
    x, y + 11, x - 8, y + 4], '#25625d', '#a0ffea', 2);
}

function drawCore(ctx, core, time) {
  const twist = 5 + 3 * Math.abs(Math.sin(time * 6 + core.x));
  glow(ctx, core.x, core.y, 22, '#33fbd762');
  polygon(ctx, [core.x, core.y - 9, core.x + twist, core.y, core.x, core.y + 9,
    core.x - twist, core.y], '#3fc6bb', '#a9ffef');
}

const number = score => String(score).padStart(6, '0');
const timeText = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function hud(ctx, world) {
  ctx.fillStyle = '#060b1cf2';
  ctx.fillRect(0, 0, WIDTH, 104);
  ctx.fillRect(0, 678, WIDTH, 42);
  line(ctx, 39, 104, 1241, 104, '#34496d');
  line(ctx, 39, 678, 1241, 678, '#34496d');

  text(ctx, 'STARFALL ARENA', 39, 28, 22, ink, 'left', display);
  text(ctx, 'LIVES', 39, 66, 17, pale);
  ctx.fillStyle = '#0c1730';
  ctx.fillRect(100, 49, 127, 34);
  ctx.strokeStyle = '#476b8f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(100, 49, 127, 34);
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < world.lives ? 1 : 0.17;
    wasp(ctx, 110 + i * 37, 66, 0, 0.64, 0, false);
  }
  ctx.globalAlpha = 1;

  if (world.player.shield) shieldIcon(ctx, 224, 66);

  text(ctx, `SCORE ${number(world.score)}`, 640, 29, 32, ink, 'center');
  text(ctx, `HI ${number(world.high)}`, 640, 57, 18, pale, 'center');
  ctx.fillStyle = '#22314e';
  ctx.fillRect(479, 76, 322, 12);
  const overdrive = world.combo >= OVERDRIVE_COMBO;
  ctx.fillStyle = world.grazeFlash > 0 || overdrive ? gold : aqua;
  ctx.fillRect(479, 76, 322 * Math.min(1, world.chain / CHAIN_TIME), 12);
  text(ctx, `COMBO ×${world.combo}`, 828, 80, 19, overdrive ? gold : aqua);
  if (overdrive) {
    polygon(ctx, [489, 89, 791, 89, 780, 110, 500, 110], '#5b3824', '#f1bd66');
    text(ctx, 'OVERDRIVE', 640, 99, 17, '#fff1b3', 'center');
  }

  text(ctx, `WAVE ${world.wave}`, 1239, 29, 29, ink, 'right');
  for (let i = 1; i <= 10; i++) {
    ctx.fillStyle = i === world.wave ? aqua : i <= world.survived ? '#648fab' : '#263552';
    ctx.fillRect(1051 + (i - 1) * 19, 61, 15, 5);
  }
  text(ctx, 'ARROWS / WASD  MOVE     Z / SPACE  FIRE     R  RESTART', 39, 698, 20, ink);
  text(ctx, 'CREDIT 1', 1240, 698, 24, gold, 'right');
}

function banner(ctx, world) {
  if (world.waveAge > 1.65) return;
  const title = `WAVE ${world.wave}${bossWave(world.wave) ? ' - DREADNOUGHT' : ''}`;
  polygon(ctx, [198, 304, 1100, 304, 1082, 395, 180, 395], '#0b142af0', '#507591');
  line(ctx, 216, 311, 1081, 311, bossWave(world.wave) ? '#ff6481' : aqua, 2);
  text(ctx, title, 640, 349, 53, ink, 'center', display);
}

function titleScreen(ctx, world) {
  ctx.fillStyle = '#05091cba';
  ctx.fillRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);
  polygon(ctx, [303, 150, 1007, 150, 1007, 582, 977, 612, 273, 612, 273, 180],
    '#101831', '#65e6c9', 2);
  line(ctx, 315, 163, 988, 163, aqua, 3);
  wasp(ctx, 155, 402, world.time, 2.4, 0, true, false);
  text(ctx, 'STARFALL ARENA', 640, 198, 58, ink, 'center', display);
  text(ctx, 'ONE WASP - TEN WAVES - NO CONTINUES', 640, 238, 19, pale, 'center');
  const inventory = [
    '10 WAVES',
    '4 DRONE TYPES, EACH WITH A TELL',
    'DREADNOUGHT: WAVES 5 + 10',
    'COMBO UP TO x16',
    'GRAZE CHARGES OVERDRIVE',
    'SHIELD PICKUPS'
  ];
  inventory.forEach((entry, index) => text(ctx, entry, 640, 300 + index * 47, 31, ink, 'center'));
  ctx.fillStyle = '#223453';
  ctx.fillRect(424, 560, 432, 40);
  text(ctx, 'PRESS Z OR SPACE TO LAUNCH', 640, 580, 22, aqua, 'center');
}

function ending(ctx, world) {
  const clear = world.state === 'clear';
  ctx.fillStyle = '#05091cba';
  ctx.fillRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);
  polygon(ctx, [303, 174, 1007, 174, 1007, 550, 977, 580, 273, 580, 273, 204],
    '#101831', clear ? '#65e6c9' : '#d77386', 2);
  line(ctx, 315, 187, 988, 187, clear ? aqua : '#ff7188', 3);
  if (clear) {
    text(ctx, 'MISSION COMPLETE', 640, 232, 54, ink, 'center', display);
    text(ctx, 'ALL WAVES CLEAR', 640, 272, 21, gold, 'center');
    text(ctx, 'FINAL SCORE', 640, 316, 18, pale, 'center');
    text(ctx, number(world.score), 640, 362, 58, gold, 'center');
    line(ctx, 377, 399, 903, 399, '#34496d');
    text(ctx, 'WAVES CLEARED', 395, 430, 17, pale, 'center');
    text(ctx, 'BEST COMBO', 558, 430, 17, pale, 'center');
    text(ctx, 'GRAZES', 721, 430, 17, pale, 'center');
    text(ctx, 'CLEAR TIME', 884, 430, 17, pale, 'center');
    text(ctx, `${world.survived} / 10`, 395, 465, 28, ink, 'center');
    text(ctx, `×${world.best}`, 558, 465, 28, ink, 'center');
    text(ctx, `${world.grazes}`, 721, 465, 28, ink, 'center');
    text(ctx, timeText(world.time), 884, 465, 28, ink, 'center');
    ctx.fillStyle = '#223453';
    ctx.fillRect(444, 508, 392, 46);
    text(ctx, `PRESS R FOR LOOP ${world.loop + 1}`, 640, 532, 21, aqua, 'center');
    return;
  }
  text(ctx, 'GAME OVER', 640, 245, 58, ink, 'center', display);
  text(ctx, 'FINAL SCORE', 640, 309, 18, pale, 'center');
  text(ctx, number(world.score), 640, 358, 61, gold, 'center');
  line(ctx, 377, 399, 903, 399, '#34496d');
  text(ctx, 'WAVES SURVIVED', 483, 430, 17, pale, 'center');
  text(ctx, 'BEST COMBO', 797, 430, 17, pale, 'center');
  text(ctx, `${world.survived} / 10`, 483, 465, 28, ink, 'center');
  text(ctx, `×${world.best}`, 797, 465, 28, ink, 'center');
  if (world.downBy) text(ctx, 'DOWNED BY ' + world.downBy, 640, 487, 17, '#ffb3c0', 'center');
  ctx.fillStyle = '#223453';
  ctx.fillRect(444, 508, 392, 46);
  text(ctx, 'PRESS R TO RETRY', 640, 532, 21, aqua, 'center');
}

export function render(ctx, world) {
  background(ctx, world);
  ctx.save();
  clipField(ctx);
  const player = world.player;
  if (world.grazeFlash > 0) {
    ctx.globalAlpha = world.grazeFlash / 0.45;
    glow(ctx, player.x, player.y, 90, '#ffda7938');
    ctx.globalAlpha = 1;
  }
  for (const core of world.cores) drawCore(ctx, core, world.time);
  for (const pickup of world.pickups) {
    glow(ctx, pickup.x, pickup.y, 35, '#49ffd09c');
    shieldIcon(ctx, pickup.x, pickup.y);
  }
  for (const shot of world.shots) {
    line(ctx, shot.x, shot.y + 18, shot.x, shot.y, '#eab5508c', 5);
    line(ctx, shot.x, shot.y + 8, shot.x, shot.y - 7, '#fff3be', 2);
  }
  for (const enemy of world.enemies) drawDrone(ctx, enemy);
  for (const bullet of world.hostile) {
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
    glow(ctx, bullet.x, bullet.y, 22, '#ff507aad');
    line(ctx, bullet.x - bullet.vx / speed * 18, bullet.y - bullet.vy / speed * 18,
      bullet.x, bullet.y, '#ff5c88', 5);
    ring(ctx, bullet.x, bullet.y, bullet.radius, '#ffe1ed', 2);
  }
  for (const pulse of world.rings) {
    const remaining = pulse.life / pulse.maxLife;
    ctx.globalAlpha = remaining;
    ring(ctx, pulse.x, pulse.y, 6 + 46 * (1 - remaining), pulse.color, 2);
  }
  for (const spark of world.sparks) {
    ctx.globalAlpha = Math.min(1, spark.life * 4);
    line(ctx, spark.x, spark.y, spark.x - spark.vx * 0.035, spark.y - spark.vy * 0.035, spark.color, 2);
  }
  ctx.globalAlpha = 1;
  if (world.lives && (world.shieldFlash || Math.floor(player.invulnerable * 12) % 2 === 0)) {
    wasp(ctx, player.x, player.y, world.time, 1, player.tilt, true, world.combo >= OVERDRIVE_COMBO);
    if (player.shield) {
      glow(ctx, player.x, player.y, 47, '#4bf5d55e');
      ring(ctx, player.x, player.y, 28, '#a3ffeb', 2);
    }
    if (world.shieldFlash) ring(ctx, player.x, player.y, 27 + (0.5 - world.shieldFlash) * 60, '#eafff4', 2);
  }
  for (const floater of world.floaters) {
    const right = floater.x < 960;
    const label = `GRAZE! +${floater.points}`;
    const anchor = floater.x + (right ? 100 : -100);
    const y = Math.max(141, floater.y - 18 - (0.92 - floater.life) * 55);
    const align = right ? 'left' : 'right';
    ctx.font = `700 32px ${display}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const metrics = ctx.measureText(label);
    const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight + 24;
    const leftInset = metrics.actualBoundingBoxLeft + 12;
    const left = Math.max(FIELD.left + 4, Math.min(FIELD.right - 4 - width, anchor - leftInset));
    const x = left + leftInset;
    ctx.globalAlpha = Math.min(1, floater.life * 4);
    glow(ctx, x + (right ? 90 : -90), y, 115, '#36252bcc');
    ctx.fillStyle = 'rgba(8,10,24,0.78)';
    ctx.fillRect(left, y - metrics.actualBoundingBoxAscent - 7,
      width, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + 14);
    text(ctx, label, x, y, 32, '#ffe09b', align, display);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (world.state === 'play') {
    const boss = world.enemies.find(enemy => enemy.kind === 'boss');
    if (boss && world.waveAge > 1.65) {
      text(ctx, 'DREADNOUGHT', 441, 648, 28, '#ff8fa5', 'right');
      ctx.fillStyle = '#371b36';
      ctx.fillRect(453, 642, 374, 13);
      ctx.fillStyle = '#ee5776';
      ctx.fillRect(453, 642, 374 * boss.hp / boss.maxHp, 13);
      text(ctx, `${boss.hp} / ${boss.maxHp}`, 839, 648, 28, pale);
      text(ctx, 'OBJECTIVE — BREAK THE DREADNOUGHT', 640, 129, 19, gold, 'center');
    }
    banner(ctx, world);
  }
  else if (world.state === 'title') titleScreen(ctx, world);
  else ending(ctx, world);
  hud(ctx, world);
}
