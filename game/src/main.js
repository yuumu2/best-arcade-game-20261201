import { DT } from './config.js';
import { keyboard } from './input.js';
import { render } from './render.js';
import { captureScene } from './shots.js';
import { newWorld, tick } from './world.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const scene = new URLSearchParams(location.search).get('shots');

if (scene !== null) {
  render(ctx, captureScene(scene));
  document.documentElement.dataset.shotReady = scene;
} else {
  const input = keyboard();
  let world = newWorld();
  world.state = 'title';
  let previous;
  let accumulator = 0;
  function frame(timestamp) {
    if (input.takeRestart()) {
      const loop = world.state === 'clear' ? world.loop + 1 : 1;
      world = newWorld(world.seed, world.high, loop);
      accumulator = 0;
      previous = timestamp;
    }
    accumulator += Math.min(0.1, (timestamp - (previous ?? timestamp)) / 1000);
    previous = timestamp;
    const command = input.read();
    while (accumulator >= DT) {
      tick(world, command);
      accumulator -= DT;
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
