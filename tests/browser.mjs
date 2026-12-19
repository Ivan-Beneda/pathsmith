import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { listen } from '../scripts/serve.mjs';
let browser, server, url;
before(async () => {
  server = await listen(0);
  url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({
    channel: process.env.CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
});
after(async () => {
  await browser?.close();
  server?.close();
});
async function open(t, width = 1280, height = 800, lang = 'en', mobile = width < 960, prepare) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    locale: lang === 'sk' ? 'sk-SK' : 'en-US',
  });
  const faults = [];
  page.on('pageerror', (err) => faults.push(err.message));
  page.on('request', (req) => {
    if (
      !req.url().startsWith(url) &&
      !req.url().startsWith('data:') &&
      !req.url().startsWith('blob:')
    )
      faults.push(req.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(faults, []);
  });
  page.setDefaultTimeout(7500);
  if (prepare) await prepare(page);
  await page.goto(url + '?lang=' + lang);
  await page.waitForSelector('body[data-ready=true]');
  await page.evaluate(() => document.fonts.ready);
  await fits(page);
  return page;
}
async function fits(page) {
  const overflow = await page.evaluate(() =>
    [...document.querySelectorAll('button,select,input,h1')]
      .filter((e) => e.offsetWidth && e.getBoundingClientRect().right > innerWidth + 1)
      .map((e) => e.id || e.textContent)
  );
  assert.deepEqual(overflow, []);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    page.viewportSize().width
  );
}
async function save(page, selector, extension) {
  const [event] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  assert.ok(event.suggestedFilename().endsWith(extension));
  const buffer = await readFile(await event.path());
  assert.ok(buffer.length > 0);
  return buffer;
}
async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((el, n) => {
    el.value = n;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

import { csv } from '../src/ledger.ts';
import { kernel, level } from '../src/routes.ts';
const run = kernel(await readFile('./core/search.wasm'));
const state = (p) => p.evaluate(() => JSON.parse(localStorage['ib.pathsmith.1']));
async function pixel(p, x, y) {
  const b = await p.locator('#grid').boundingBox();
  return [b.x + ((x + 0.5) / 29) * b.width, b.y + ((y + 0.5) / 17) * b.height];
}
test('A paired graph follows the Wasm route in both directions. CSV, JSON and PNG are real downloads', async (t) => {
  const p = await open(t),
    b = level();
  assert.deepEqual(await state(p), b);
  assert.match(await p.textContent('#verdict'), /steps \+6 · cost −24/);
  assert.equal(
    (await save(p, '#csv', '.csv')).toString(),
    csv(
      b,
      [0, 1, 2].map((n) => run(b, n))
    )
  );
  assert.deepEqual(JSON.parse(await save(p, '#save', '.json')), b);
  const png = await save(p, '#image', '.png');
  assert.equal(png.readUInt32BE(16), 29 * 54);
  assert.equal(png.readUInt32BE(20), 17 * 54);
  await p.click('[data-mode="2"]');
  await p.focus('#walk');
  await p.keyboard.press('Home');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.textContent('#billStep'), 'Step 1 / 42');
  assert.match(await p.textContent('#charges'), /BFS 1 A\* 1/);
  await setRange(p, '#walk', 37);
  assert.match(await p.textContent('#advice'), /BFS at goal/);
  await p.click('#step');
  assert.equal(await p.inputValue('#progress'), '1');
  assert.equal(await p.isChecked('#flood'), true);
  await p.click('#play');
  await p.waitForFunction(() => Number(document.querySelector('#progress').value) > 3);
  await p.click('#finish');
  assert.equal(await p.getAttribute('#app', 'data-state'), 'result');
  await p.check('#diagonal');
  assert.equal((await state(p)).diagonal, true);
  await p.reload();
  assert.equal(await p.isChecked('#diagonal'), true);
  await fits(p);
});

test('Dragging an endpoint crosses walls without erasing them. Drag painting is one undo operation', async (t) => {
  const p = await open(t);
  await p.mouse.move(...(await pixel(p, 1, 8)));
  await p.mouse.down();
  await p.mouse.move(...(await pixel(p, 12, 8)), { steps: 25 });
  await p.mouse.up();
  const moved = await state(p);
  assert.equal(moved.start, 8 * 29 + 12);
  assert.deepEqual(moved.cells, level().cells);
  await p.mouse.move(...(await pixel(p, 14, 0)));
  await p.mouse.down();
  await p.mouse.move(...(await pixel(p, 14, 16)), { steps: 6 });
  await p.mouse.up();
  assert.match(await p.textContent('#verdict'), /No route/);
  assert.equal((await save(p, '#csv', '.csv')).toString().trim().split('\r\n').length, 4);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await state(p), moved);
  await p.keyboard.press('Control+y');
  assert.match(await p.textContent('#verdict'), /No route/);
  await p.click('#undo');
  await p.click('#undo');
  assert.deepEqual(await state(p), level());
});

test('Keyboard editing clamps row boundaries. Cancel, invalid files and undo all keep the board intact', async (t) => {
  const p = await open(t, 1000, 700, 'sk');
  await p.focus('#grid');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('4');
  await p.keyboard.press('Space');
  const previous = await state(p);
  assert.equal(previous.cells[1], 7);
  await p.mouse.move(...(await pixel(p, 16, 2)));
  await p.mouse.down();
  await p.mouse.move(...(await pixel(p, 19, 2)));
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.deepEqual(await state(p), previous);
  const load = (map) =>
    p.setInputFiles('#file', {
      name: 'map.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(map)),
    });
  await load({ ...previous, width: 65 });
  await p.waitForSelector('.notice-toast');
  assert.deepEqual(await state(p), previous);
  await load(level(7, 3));
  await p.waitForFunction(() =>
    JSON.parse(localStorage['ib.pathsmith.1']).cells.every((v) => v === 1)
  );
  assert.deepEqual(await state(p), level(7, 3));
  await p.click('#undo');
  assert.deepEqual(await state(p), previous);
});

test('Touch at 320 px can paint, inspect costs, magnify, step one cell, reposition B and save', async (t) => {
  const p = await open(t, 320, 640, 'sk');
  await p.tap('[data-pen="7"]');
  await p.touchscreen.tap(...(await pixel(p, 4, 0)));
  assert.equal((await state(p)).cells[4], 7);
  await p.tap('#zoom');
  await p.tap('[data-nav="right"]');
  await p.tap('[data-pen="b"]');
  await p.tap('#paint');
  assert.equal((await state(p)).end, 5);
  await p.tap('#fit');
  await p.tap('[data-mode="2"]');
  await p.tap('#walk');
  assert.match(await p.textContent('#advice'), /BFS/);
  await fits(p);
  const file = await save(p, '#csv', '.csv');
  const b = await state(p);
  assert.equal(
    file.toString(),
    csv(
      b,
      [0, 1, 2].map((i) => run(b, i))
    )
  );
});

test('Touch graph survives landscape, every preset and the maximum grid', async (t) => {
  const p = await open(t, 812, 375, 'en');
  for (const k of ['1', '2', '3', '0']) {
    await p.selectOption('#preset', k);
    await p.tap('#walk');
    await fits(p);
  }
  const b = {
    width: 64,
    height: 64,
    start: 0,
    end: 4095,
    cells: Array(4096).fill(1),
    diagonal: false,
  };
  await p.setInputFiles('#file', {
    name: 'map.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(b)),
  });
  await p.waitForFunction(() => document.querySelector('#grid').width === 64 * 54);
  await p.tap('#zoom');
  await p.tap('#fit');
  await fits(p);
  assert.equal(
    (await save(p, '#csv', '.csv')).toString(),
    csv(
      b,
      [0, 1, 2].map((i) => run(b, i))
    )
  );
});
