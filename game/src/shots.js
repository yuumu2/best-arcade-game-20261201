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

const frames = { cover: 1049, boss: 2024, graze: 536, gameover: 1320 };

export function captureScene(scene) {
  if (!Object.hasOwn(frames, scene)) throw new Error(`Unknown shot scene: ${scene}`);
  const world = newWorld(SHOT_SEED);
  let grazeLane;
  for (let frame = 0; frame < frames[scene]; frame++) {
    let command = scene === 'gameover' && frame > 970 ? idle : pilot(world);
    if (scene === 'cover' && frame >= 954) {
      // Move into the open lane as the next Darter winds up.
      command = { x: axis(680 - world.player.x), y: axis(480 - world.player.y), fire: frame >= 1038 };
    }
    if (scene === 'boss' && frame >= 1995 && frame < 2014) command.fire = false;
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
