import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { level, kernel } from '../src/routes.ts';
import { ledger, pair, csv } from '../src/ledger.ts';
const run = kernel(readFileSync(new URL('../core/search.wasm', import.meta.url)));
const solve = (b) => [0, 1, 2].map((mode) => run(b, mode));

test('Wetlands shows both arrivals at the same move count and cost remains constant after arrival', () => {
  const b = level(),
    r = solve(b),
    rows = r.map((x) => ledger(b, x));
  const { moves, read, other } = pair(rows, 0);
  assert.equal(moves, 42);
  assert.equal(other, 2);
  assert.deepEqual(
    read(0).map((e) => [e.step, e.index, e.cost]),
    [
      [0, b.start, 0],
      [0, b.start, 0],
    ]
  );
  assert.deepEqual(
    read(42).map((e) => [e.step, e.index, e.cost]),
    [
      [42, b.end, 42],
      [36, b.end, 66],
    ]
  );
  assert.equal(pair(rows, 2).other, 0);
  assert.throws(() => read(43));
});

test('The bill charges for entering and recognises diagonals from either side', () => {
  const b = { width: 3, height: 2, start: 0, end: 5, cells: [8, 1, 1, 1, 2, 7], diagonal: true };
  const rows = ledger(b, { order: [], discovery: [], path: [0, 4, 5], cost: 9.8 });
  assert.deepEqual(
    rows.map((r) => [r.diagonal, r.increment]),
    [
      [false, 0],
      [true, 2.8],
      [false, 7],
    ]
  );
  assert.throws(() => ledger(b, { path: [0, 4, 5], cost: 10 }));
});

test('Each entry, endpoint and CSV total agrees with the C++ kernel across all presets and orientations', () => {
  for (let i = 0; i < 80; i++) {
    const b = level(123 + i, i % 4);
    b.diagonal = !!(i & 4);
    if (i & 8) [b.start, b.end] = [b.end, b.start];
    const r = solve(b);
    const report = csv(b, r).trim().split('\r\n');
    assert.equal(report.length, 1 + r.reduce((n, r) => n + r.path.length, 0));
    let k = 1;
    r.forEach((result) => {
      const bill = ledger(b, result);
      assert.equal(bill.at(-1).cost, result.cost);
      for (const entry of bill) {
        const row = report[k++].split(',');
        assert.equal(+row[2], result.order.length);
        assert.equal(+row[3], entry.step);
        assert.equal(+row[5] * b.width + +row[4], entry.index);
        assert.equal(+row[9], entry.cost);
      }
    });
  }
});
test('Disconnected routes export an explicit failed summary for each algorithm', () => {
  const b = { width: 3, height: 1, start: 0, end: 2, cells: [1, 0, 1], diagonal: false },
    r = solve(b);
  const rows = csv(b, r)
    .trim()
    .split('\r\n')
    .map((s) => s.split(','));
  assert.equal(rows.length, 4);
  assert.ok(rows.every((row) => row.length === 10));
  assert.ok(rows.slice(1).every((row) => row[1] === '0' && row[9] === ''));
  assert.equal(
    pair(
      r.map((x) => ledger(b, x)),
      0
    ).moves,
    -1
  );
});
