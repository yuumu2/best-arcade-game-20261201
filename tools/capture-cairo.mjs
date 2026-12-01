import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../game/src/render.js';
import { captureScene } from '../game/src/shots.js';

const manifest = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
const encoder = fileURLToPath(new URL('./canvas-jpeg.py', import.meta.url));
const output = process.argv[2] ?? 'screenshots';
mkdirSync(output, { recursive: true });

function gradient(kind, args) {
  return { kind, args, stops: [], addColorStop(position, color) { this.stops.push([position, color]); } };
}

for (const { name, query } of manifest) {
  const commands = [];
  const ctx = new Proxy({
    createLinearGradient: (...args) => gradient('linear', args),
    createRadialGradient: (...args) => gradient('radial', args)
  }, {
    get(target, key) {
      return target[key] ?? ((...args) => commands.push([key, ...args]));
    },
    set(target, key, value) {
      commands.push(['set', key, value]);
      return true;
    }
  });
  render(ctx, captureScene(new URLSearchParams(query).get('shots')));
  const destination = join(output, name);
  const temporary = mkdtempSync(join(tmpdir(), 'starfall-canvas-'));
  const stream = join(temporary, 'commands.json');
  writeFileSync(stream, JSON.stringify(commands));
  const descriptor = openSync(stream, 'r');
  let result;
  try {
    result = spawnSync('python3', [encoder, destination], { stdio: [descriptor, 'inherit', 'inherit'] });
  } finally {
    closeSync(descriptor);
    rmSync(temporary, { recursive: true, force: true });
  }
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Cairo failed on ${name}`);
  const bytes = statSync(destination).size;
  if (bytes > 262144) throw new Error(`${name} exceeds 256 KiB`);
  console.log(`${name} ${bytes} bytes`);
}
