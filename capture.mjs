import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const manifest = JSON.parse(await readFile(new URL('./shots.json', import.meta.url), 'utf8'));
const output = process.argv[2] ?? 'screenshots';
const origin = 'http://127.0.0.1:8080';
const profile = await mkdtemp(join(tmpdir(), 'starfall-chrome-'));
const browser = spawn(process.env.CHROME_BIN ?? 'chromium', [
  '--headless', '--no-sandbox', '--disable-gpu', '--disable-background-networking',
  '--no-first-run', '--remote-debugging-pipe', `--user-data-dir=${profile}`, 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const closed = new Promise(resolve => browser.once('close', resolve));
const pending = new Map();
let sequence = 0;
let sessionId;
let buffer = '';
const errors = [];

function send(method, params = {}, session) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Chrome timed out on ${method}`));
    }, 10000);
    pending.set(id, { resolve, reject, timer });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId: session }) + '\0');
  });
}

function terminate(error) {
  for (const { reject, timer } of pending.values()) {
    clearTimeout(timer);
    reject(error);
  }
  pending.clear();
}
browser.on('error', terminate);
browser.on('exit', () => terminate(new Error('Chrome exited')));
for (const pipe of browser.stdio.slice(3)) pipe.on('error', terminate);

async function handle(message) {
  if (message.id) {
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    clearTimeout(call.timer);
    if (message.error) call.reject(new Error(message.error.message));
    else call.resolve(message.result);
  } else if (message.method === 'Runtime.exceptionThrown') {
    errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  } else if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params;
    const url = new URL(request.url);
    const path = url.pathname;
    if (url.origin !== origin || !/^\/(index\.html|src\/[a-z]+\.js)$/.test(path)) {
      errors.push(`Unexpected request ${request.url}`);
      await send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }, sessionId);
      return;
    }
    const bytes = await readFile(new URL('./game' + path, import.meta.url));
    await send('Fetch.fulfillRequest', {
      requestId, responseCode: 200, body: bytes.toString('base64'),
      responseHeaders: [{ name: 'Content-Type', value: extname(path) === '.js' ? 'text/javascript' : 'text/html' }]
    }, sessionId);
  }
}

browser.stdio[4].setEncoding('utf8').on('data', chunk => {
  buffer += chunk;
  const packets = buffer.split('\0');
  buffer = packets.pop();
  for (const packet of packets) handle(JSON.parse(packet)).catch(error => errors.push(error.message));
});

async function ready(expression) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (errors.length) throw new Error(errors.join('\n'));
    const { result } = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
    if (result.value) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error(`Game did not render: ${expression}`);
}

try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  for (const domain of ['Page', 'Runtime', 'Fetch']) await send(`${domain}.enable`, {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);
  await mkdir(output, { recursive: true });
  if (process.env.STARFALL_SMOKE === '1') {
    await send('Page.navigate', { url: origin + '/index.html' }, sessionId);
    await ready("document.querySelector('canvas')?.getContext('2d').getImageData(640, 100, 1, 1).data[2] > 10");
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ' }, sessionId);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyR', key: 'r' }, sessionId);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyR', key: 'r' }, sessionId);
  }
  for (const { name, query } of manifest) {
    await send('Page.navigate', { url: origin + '/index.html' + query }, sessionId);
    const scene = new URLSearchParams(query).get('shots');
    await ready(`document.documentElement?.dataset.shotReady === ${JSON.stringify(scene)}`);
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 94 }, sessionId);
    const bytes = Buffer.from(data, 'base64');
    if (bytes.length > 262144) throw new Error(`${name} exceeds 256 KiB`);
    await writeFile(join(output, name), bytes);
    console.log(`${name} ${bytes.length} bytes`);
  }
} finally {
  if (browser.pid && browser.exitCode === null && browser.signalCode === null) browser.kill();
  await closed;
  await rm(profile, { recursive: true, force: true });
}
