import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { check, level, kernel } from '../src/routes.ts';
const bytes = readFileSync(new URL('../core/search.wasm', import.meta.url));
const run = kernel(bytes);
function verifyRoute(b, r) {
  if (r.cost < 0) {
    assert.equal(r.path.length, 0);
    return;
  }
  assert.equal(r.path[0], b.start);
  assert.equal(r.path.at(-1), b.end);
  let cost = 0;
  for (let i = 1; i < r.path.length; i++) {
    const a = r.path[i - 1],
      z = r.path[i],
      dx = (z % b.width) - (a % b.width),
      dy = Math.floor(z / b.width) - Math.floor(a / b.width);
    assert.ok(b.cells[z] > 0 && Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx || dy));
    if (dx && dy) assert.ok(b.diagonal && b.cells[a + dx] && b.cells[a + dy * b.width]);
    cost += b.cells[z] * (dx && dy ? 14 : 10);
  }
  assert.equal(r.cost, cost / 10);
}
function reference(b, unweighted) {
  const d = Array(b.cells.length).fill(Infinity);
  d[b.start] = 0;
  // Deliberately slow relaxation across every edge. No priority queue or A* estimate.
  for (let pass = 0; pass < b.cells.length; pass++) {
    let changed = false;
    for (let i = 0; i < b.cells.length; i++) {
      const x = i % b.width,
        y = Math.floor(i / b.width);
      if (!Number.isFinite(d[i])) continue;
      for (let xx = Math.max(0, x - 1); xx <= Math.min(b.width - 1, x + 1); xx++)
        for (let yy = Math.max(0, y - 1); yy <= Math.min(b.height - 1, y + 1); yy++) {
          const idx = yy * b.width + xx,
            diag = x !== xx && y !== yy;
          if (
            !b.cells[idx] ||
            idx === i ||
            (diag && (!b.diagonal || !b.cells[yy * b.width + x] || !b.cells[y * b.width + xx]))
          )
            continue;
          const candidate = d[i] + (unweighted ? 1 : (diag ? 14 : 10) * b.cells[idx]);
          if (candidate < d[idx]) {
            d[idx] = candidate;
            changed = true;
          }
        }
    }
    if (!changed) break;
  }
  return Number.isFinite(d[b.end]) ? d[b.end] / (unweighted ? 1 : 10) : -1;
}
test('WebAssembly has no host imports', () =>
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)), []));
test('weighted terrain favours a longer walk', () => {
  const b = level(),
    a = run(b, 0),
    d = run(b, 1),
    f = run(b, 2);
  assert.equal(a.cost, d.cost);
  assert.ok(a.cost < f.cost);
  assert.ok(a.order.length < d.order.length);
  assert.ok(f.path.length < a.path.length);
});
test('all algorithms match independent relaxation over 140 obstacle grids', () => {
  let seed = 127;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 140; i++) {
    const b = {
      width: 9,
      height: 8,
      diagonal: i % 2 === 0,
      start: 0,
      end: 71,
      cells: Array.from({ length: 72 }, () => (rnd() < 0.29 ? 0 : 1 + Math.floor(rnd() * 8))),
    };
    b.cells[0] = b.cells[71] = 1;
    const cost = reference(b, false),
      steps = reference(b, true);
    for (const k of [0, 1, 2]) {
      const r = run(b, k);
      verifyRoute(b, r);
      if (k === 2) assert.equal(r.path.length - 1, steps);
      else assert.equal(r.cost, cost);
      assert.equal(new Set(r.order).size, r.order.length);
    }
  }
});
test('a diagonal cannot cut a blocked corner', () => {
  const b = { width: 2, height: 2, start: 0, end: 3, cells: [1, 0, 0, 1], diagonal: true };
  assert.equal(run(b, 0).cost, -1);
  b.cells = [1, 1, 1, 1];
  assert.equal(run(b, 0).cost, 1.4);
});
test('start and end can coincide', () => {
  for (const mode of [0, 1, 2]) {
    const r = run({ width: 1, height: 1, cells: [3], start: 0, end: 0, diagonal: true }, mode);
    assert.deepEqual(r.path, [0]);
    assert.equal(r.cost, 0);
  }
});
test('largest legal grid and results from different calls stay independent', () => {
  const b = {
    width: 64,
    height: 64,
    cells: Array(4096).fill(1),
    start: 0,
    end: 4095,
    diagonal: false,
  };
  const r = run(b, 1);
  assert.equal(r.order.length, 4096);
  assert.equal(r.cost, 126);
  const copy = structuredClone(r);
  run(level(281, 2), 0);
  assert.deepEqual(copy, r);
});
test('bad dimensions, blocked terminals, fractional costs and unknown algorithms are refused', () => {
  for (const patch of [
    { width: 65 },
    { height: 0 },
    { start: -1 },
    { end: 493 },
    { diagonal: null },
    { cells: Array(493).fill(0) },
    { cells: Array(493).fill(1.5) },
  ])
    assert.throws(() => check({ ...level(), ...patch }));
  assert.throws(() => run(level(), 3));
});
test('prepared levels preserve a valid route', () => {
  for (let i = 0; i < 35; i++) for (let k = 0; k < 4; k++) assert.ok(run(level(i, k), 0).cost > 0);
});
