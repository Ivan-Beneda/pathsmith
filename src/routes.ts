export type Board = {
  width: number;
  height: number;
  start: number;
  end: number;
  diagonal: boolean;
  cells: number[];
};
export type Result = { path: number[]; order: number[]; discovery: number[]; cost: number };
type Functions = {
  memory: WebAssembly.Memory;
  solve: (w: number, h: number, start: number, end: number, mode: number, diag: number) => number;
  cells: () => number;
  route: () => number;
  order: () => number;
  discovery: () => number;
  count: () => number;
  cost: () => number;
};
export function check(value: unknown) {
  if (!value || typeof value !== 'object') throw Error('invalid');
  const { width, height, start, end, diagonal, cells } = value as Board;
  const size = width * height;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    width > 64 ||
    height < 1 ||
    height > 64 ||
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end < 0 ||
    start >= size ||
    end >= size ||
    typeof diagonal !== 'boolean' ||
    !Array.isArray(cells) ||
    cells.length !== size ||
    !cells[start] ||
    !cells[end] ||
    !cells.every((v) => Number.isInteger(v) && v >= 0 && v <= 9)
  )
    throw Error('grid');
  return { width, height, start, end, diagonal, cells: [...cells] };
}
export function kernel(binary: Uint8Array<ArrayBuffer>) {
  const instance = new WebAssembly.Instance(new WebAssembly.Module(binary)),
    lib = instance.exports as unknown as Functions;
  const copy = (address: number, n: number) =>
    Array.from(new Int32Array(lib.memory.buffer, address, n));
  return function search(input: Board, mode: number): Result {
    const b = check(input);
    if (!Number.isInteger(mode) || mode < 0 || mode > 2) throw Error('algorithm');
    new Int32Array(lib.memory.buffer, lib.cells(), b.cells.length).set(b.cells);
    const n = lib.solve(b.width, b.height, b.start, b.end, mode, +b.diagonal);
    if (n < 0) throw Error('invalid');
    return {
      path: copy(lib.route(), n),
      order: copy(lib.order(), lib.count()),
      discovery: copy(lib.discovery(), b.cells.length),
      cost: n ? lib.cost() / 10 : -1,
    };
  };
}
export function level(seed = 33, kind = 0): Board {
  let state = seed;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const w = 29,
    h = 17,
    cells = Array(w * h).fill(1);
  const set = (x: number, y: number, v: number) => {
    cells[y * w + x] = v;
  };
  if (kind === 0) {
    // A fast detour around the marsh or fewer steps through it.
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (Math.hypot((x - 14) / 6, (y - 8) / 4) < 1.02 + rand() * 0.19) set(x, y, 7);
        if (
          Math.hypot((x - 5) / 4, (y - 4) / 3) < 1.09 + rand() * 0.3 ||
          Math.hypot((x - 22) / 4, (y - 12) / 3) < 1 + rand() * 0.24
        )
          set(x, y, 3);
        if (
          (x === 9 && y > 5 && y < 13) ||
          (x === 19 && y > 3 && y < 11) ||
          (x === 24 && y > 3 && y < 7) ||
          (y === 12 && x > 2 && x < 8) ||
          (y === 3 && x > 11 && x < 18)
        )
          set(x, y, 0);
      }
  } else if (kind === 1) {
    for (let x = 4; x < w - 2; x += 4) {
      const gap = 1 + Math.floor(rand() * (h - 2));
      for (let y = 0; y < h; y++) if (Math.abs(y - gap) > 1) set(x, y, 0);
    }
    for (let i = 0; i < 70; i++) {
      const j = Math.floor(rand() * cells.length);
      if (cells[j]) cells[j] = rand() > 0.5 ? 7 : 3;
    }
  } else if (kind === 2) {
    for (let i = 0; i < cells.length; i++) {
      const r = rand();
      cells[i] = r < 0.2 ? 0 : r < 0.34 ? 3 : r < 0.46 ? 7 : 1;
    }
    for (let x = 1; x < w - 1; x++) {
      const i = 8 * w + x;
      if (!cells[i]) cells[i] = 3;
    }
  }
  const start = 8 * w + 1,
    end = 8 * w + w - 2;
  cells[start] = cells[end] = 1;
  return { width: w, height: h, start, end, cells, diagonal: false };
}
