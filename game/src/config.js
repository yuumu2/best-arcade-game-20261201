export const WIDTH = 1280;
export const HEIGHT = 720;
export const DT = 1 / 60;
export const FIELD = { left: 38, right: 1242, top: 112, bottom: 670 };
export const HOME = { x: 640, y: 628 };
export const PLAYER_SPEED = 1020;
export const HIT_RADIUS = 6;
export const CHAIN_TIME = 2;
export const GRAZE_RADIUS = 26;
export const BUILD_TIER = 3;

export const OVERDRIVE_COMBO = 8;
export const BOSS_TURRETS = [-128, 0, 128];
export const bossWave = wave => wave === 5 || wave === 10;

export const WAVES = [
  [8, 0, 0, 0], [10, 4, 0, 0], [12, 6, 0, 0], [10, 6, 3, 0],
  [6, 0, 0, 0], [12, 8, 4, 0], [10, 8, 4, 2], [14, 10, 5, 3],
  [16, 10, 6, 4], [10, 6, 2, 2]
];

export const DRONES = {
  darter: { hp: 1, radius: 19, speed: 48, score: 100, color: '#ff516b' },
  weaver: { hp: 2, radius: 23, speed: 40, score: 180, color: '#ba91ff' },
  splitter: { hp: 5, radius: 29, speed: 33, score: 350, color: '#70f68d' },
  mini: { hp: 1, radius: 12, speed: 93, score: 90, color: '#a8fa76' },
  bulwark: { hp: 7, radius: 31, speed: 26, score: 520, color: '#ff9d4d' },
  boss: { hp: 74, radius: 180, speed: 60, score: 3000, color: '#e63761' }
};
