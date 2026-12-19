import type { Board, Result } from './routes.ts';

export const names = ['A*', 'Dijkstra', 'BFS'];
export type Step = {
  step: number;
  index: number;
  x: number;
  y: number;
  weight: number;
  diagonal: boolean;
  increment: number;
  cost: number;
};

/** Keep the kernel's integer units until a step is displayed. The source is free. */
export function ledger(b: Board, r: Result): Step[] {
  let ticks = 0;
  const steps = r.path.map((index, step) => {
    const x = index % b.width,
      y = Math.floor(index / b.width);
    const old = r.path[Math.max(0, step - 1)];
    const diagonal = x !== old % b.width && y !== Math.floor(old / b.width);
    const weight = b.cells[index];
    const add = step ? weight * (diagonal ? 14 : 10) : 0;
    ticks += add;
    return { step, index, x, y, weight, diagonal, increment: add / 10, cost: ticks / 10 };
  });
  if ((steps.length ? ticks / 10 : -1) !== r.cost) throw Error('kernel and cost ledger disagree');
  return steps;
}

/** Preserve the route of a comparison that arrives earlier. It waits at B. */
export function pair(routes: Step[][], selected: number) {
  const other = selected === 2 ? 0 : 2;
  const primary = routes[selected],
    alternate = routes[other];
  const moves = Math.max(primary.length, alternate.length) - 1;
  function read(index: number) {
    if (!Number.isInteger(index) || index < 0 || index > moves) throw Error('step');
    return [
      primary[Math.min(index, primary.length - 1)],
      alternate[Math.min(index, alternate.length - 1)],
    ];
  }
  return { other, primary, alternate, moves, read };
}

/** All three reports use the same zero-based coordinates and decimal separator. */
export function csv(b: Board, results: Result[]) {
  const rows = ['algorithm,reachable,expanded,step,x,y,weight,diagonal,increment,cost'];
  results.forEach((result, id) => {
    const head = [names[id], Number(!!result.path.length), result.order.length];
    if (!result.path.length) rows.push([...head, '', '', '', '', '', '', ''].join(','));
    for (const s of ledger(b, result))
      rows.push([...head, s.step, s.x, s.y, s.weight, +s.diagonal, s.increment, s.cost].join(','));
  });
  return rows.join('\r\n') + '\r\n';
}
