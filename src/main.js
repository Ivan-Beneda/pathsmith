import { $, $$, t, number, read, store, toast, download, ready, capture } from './ui.js';
import { kernel, check, level } from './routes.ts';
import binary from '../core/search.wasm';
import './style.css';

const search = kernel(binary),
  names = ['A*', 'Dijkstra', 'BFS'];
const brushes = [
  ['0', t('Stena', 'Wall')],
  ['1', t('Cesta', 'Trail') + ' ×1'],
  ['3', t('Les', 'Forest') + ' ×3'],
  ['7', t('Močiar', 'Marsh') + ' ×7'],
  ['a', t('Štart', 'Start')],
  ['b', t('Cieľ', 'Goal')],
];
$('#app').innerHTML = `
<header class="row"><svg viewBox="0 0 42 38" width="39" aria-hidden="true"><path d="M5 31V17Q5 13 9 13H18Q22 13 22 17V25Q22 29 26 29H32Q37 29 37 24V6" fill="none" stroke="#f77943" stroke-width="4"/><circle cx="5" cy="31" r="5" fill="#134d52"/><circle cx="37" cy="6" r="5" fill="#134d52"/></svg>
<h1>Pathsmith</h1><span> C++ / WASM</span>
<select id="preset" class="push" aria-label="${t('Mapa', 'Level')}"><option value="0">${t('Močariny', 'Wetlands')}</option><option value="1">${t('Labyrint', 'Maze')}</option><option value="2">${t('Náhodná mapa', 'Random field')}</option><option value="3">${t('Prázdna mapa', 'Blank field')}</option><option value="4" disabled>${t('Vlastná mapa', 'Custom field')}</option></select>
<button id="new">${t('Obnoviť', 'Rebuild')}</button></header>
<div class="tools row">${brushes.map(([key, label]) => '<button data-pen="' + key + '"><i>' + (['a', 'b'].includes(key) ? key.toUpperCase() : '') + '</i>' + label + '</button>').join('')}<button id="undo" class="push" disabled>↶ ${t('Späť', 'Undo')}</button><button id="redo" disabled aria-label="${t('Zopakovať úpravu', 'Redo edit')}">↷</button></div>
<section class="layout">
<div class="view">
<canvas id="grid" tabindex="0" aria-label="${t('Mapa trás. Pohybuj sa šípkami a maľuj medzerníkom.', 'Path map. Use arrows to move and space to paint.')}"></canvas>
<div class="timeline row">
<button id="play" class="primary"></button>
<button id="step" aria-label="${t('Ďalší krok', 'Step forward')}">▷|</button>
<input type="range" min="0" id="progress" aria-label="${t('Prejdené uzly', 'Visited nodes')}">
<output id="counter"></output>
<button id="finish" aria-label="${t('Zobraziť výsledok', 'Go to result')}">⇥</button>
</div>
<div class="row legend"><span>${t('Preskúmané', 'Visited')}</span><span>${t('Na rade', 'Frontier')}</span><span>${t('Trasa', 'Path')}</span>
<label class="push"><input type="checkbox" id="diagonal"> ${t('Diagonály', 'Diagonal')}</label>
</div>
</div>
<aside><h2>${t('Porovnanie trás', 'Route comparison')}</h2>
<div id="results"></div>
<p id="explain"></p></aside>
</section>
<footer class="row"><p>${t('Ťahom kreslíš terén. Pri výbere A alebo B klikni na nové miesto.', 'Drag to paint terrain. Select A or B and click its new position.')}</p>
<button id="import">${t('Načítať', 'Open')} JSON</button><button id="save">JSON ↓</button><button id="image">PNG ↓</button><input id="file" type="file" accept=".json,application/json" hidden></footer>`;
const canvas = $('#grid'),
  g = canvas.getContext('2d');
let board,
  results = [],
  algo = 0,
  cursor = 0,
  frame = 0,
  playing = false,
  progress = 0,
  pen = '0',
  drawing = null,
  stamp = 0,
  base = 0;
const undo = [],
  redo = [];
const current = () => results[algo];
function select(name) {
  pen = name;
  $$('[data-pen]').forEach((e) => e.setAttribute('aria-pressed', String(pen === e.dataset.pen)));
}
for (const btn of $$('[data-pen]')) btn.onclick = () => select(btn.dataset.pen);
function setBoard(candidate, save = true) {
  const next = check(candidate);
  if (save && board) {
    undo.push(board);
    if (undo.length > 55) undo.shift();
    redo.length = 0;
  }
  board = next;
  cursor = Math.min(cursor, board.cells.length - 1);
  canvas.width = board.width * 54;
  canvas.height = board.height * 54;
  $('#diagonal').checked = board.diagonal;
  calculate();
}
function calculate() {
  playing = false;
  results = [0, 1, 2].map((a) => search(board, a));
  progress = current().order.length;
  $('#undo').disabled = !undo.length;
  $('#redo').disabled = !redo.length;
  store('pathsmith.1', board);
  compare();
  render();
}
function compare() {
  const max = Math.max(...results.map((r) => r.order.length));
  $('#results').innerHTML = results
    .map(
      (r, i) => `<button data-mode="${i}" aria-pressed="${algo === i}"><strong>${names[i]}</strong>
 <b>${r.cost < 0 ? t('Bez trasy', 'No path') : t('Cena ', 'Cost ') + number(r.cost, 1)}</b>
 <span>${Math.max(0, r.path.length - 1)} ${t('krokov', 'steps')} · ${r.order.length} ${t('uzlov', 'visited')}</span>
 <i><em style="width:${(100 * r.order.length) / max}%"></em></i></button>`
    )
    .join('');
  for (const btn of $$('[data-mode]'))
    btn.onclick = () => {
      algo = Number(btn.dataset.mode);
      progress = current().order.length;
      playing = false;
      compare();
      render();
      $('[data-mode="' + algo + '"]').focus({ preventScroll: true });
    };
  $('#explain').textContent = [
    t(
      'A* pridáva k doterajšej cene odhad vzdialenosti do cieľa. Pre diagonály používa cenu 1,4.',
      'A* adds an estimate of remaining distance to the cost so far. A diagonal move costs 1.4 before terrain.'
    ),
    t(
      'Dijkstra vždy pokračuje z najlacnejšieho dostupného poľa. Na tejto mape nájde minimálnu cenu.',
      'Dijkstra expands the least expensive unvisited tile first. It finds the lowest cost on this map.'
    ),
    t(
      'BFS hľadá najmenej krokov. Cenu terénu spočíta až po nájdení trasy.',
      'BFS minimises the number of moves. It adds terrain costs only after finding a route.'
    ),
  ][algo];
}
function spot(x, y, r, ink) {
  g.fillStyle = ink;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function mid(i) {
  return [((i % board.width) + 0.5) * 54, (Math.floor(i / board.width) + 0.5) * 54];
}
function tree(x, y, w) {
  g.fillStyle = '#387859';
  g.beginPath();
  g.moveTo(x - w, y + 6);
  g.lineTo(x, y - w * 1.6);
  g.lineTo(x + w, y + 6);
  g.fill();
  g.fillStyle = '#245c44';
  g.fillRect(x - 1, y + 6, 3, 5);
}
function render() {
  const r = current(),
    cut = Math.floor(progress),
    done = cut >= r.order.length;
  const visited = new Set(r.order.slice(0, cut));
  const drawn = drawing?.next || board;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < drawn.cells.length; i++) {
    const [x, y] = mid(i),
      v = drawn.cells[i];
    g.fillStyle =
      v === 0
        ? '#344d4f'
        : v === 3
          ? '#a1cf85'
          : v === 7
            ? '#71becb'
            : v === 1
              ? '#f7edce'
              : '#eccb96';
    g.fillRect(x - 27, y - 27, 54, 54);
    if (!v) {
      g.fillStyle = '#476667';
      g.fillRect(x - 24, y - 25, 48, 42);
      g.fillStyle = '#5e7976';
      g.fillRect(x - 24, y - 25, 48, 6);
    } else if (v === 3) {
      tree(x - 8, y + 5, 10);
      tree(x + 9, y - 5, 10);
    } else if (v === 7) {
      g.strokeStyle = '#e2f5e1';
      g.lineWidth = 3;
      for (const dy of [-7, 6]) {
        g.beginPath();
        g.moveTo(x - 16, y + dy);
        g.quadraticCurveTo(x - 8, y + dy - 7, x, y + dy);
        g.quadraticCurveTo(x + 8, y + dy + 7, x + 16, y + dy);
        g.stroke();
      }
    } else if (v !== 1) {
      g.fillStyle = '#765738';
      g.font = '600 23px monospace';
      g.fillText(String(v), x, y);
    } else if (i % 7 === 1 || i % 11 === 5) {
      spot(x - 6, y + 1, 2.4, '#c7bf99');
      spot(x + 3, y - 4, 2, '#d7cfa5');
    }
    if (!drawing && visited.has(i)) {
      g.fillStyle = '#34a59255';
      g.fillRect(x - 26, y - 26, 52, 52);
      spot(x, y, 4, '#32877e88');
    } else if (!drawing && r.discovery[i] >= 0 && r.discovery[i] <= cut) {
      g.fillStyle = '#ffcb477d';
      g.fillRect(x - 27, y - 27, 54, 54);
      spot(x, y, 6, '#cb8218');
    }
    g.strokeStyle = '#39544b27';
    g.lineWidth = 1.5;
    g.strokeRect(x - 27, y - 27, 54, 54);
  }
  if (!drawing && done && r.path.length) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const [w, col] of [
      [17, '#ffffea'],
      [10, '#ed5a23'],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.beginPath();
      for (const n of r.path) g.lineTo(...mid(n));
      g.stroke();
    }
    for (const n of r.path) spot(...mid(n), 4, '#ffe7aa');
  } else if (!drawing && cut && !done) spot(...mid(r.order[cut - 1]), 14, '#235859');
  for (const [i, name, color] of [
    [drawn.start, 'A', '#195557'],
    [drawn.end, 'B', '#c33723'],
  ]) {
    const [x, y] = mid(i);
    spot(x, y, 26, '#fffef2');
    spot(x, y, 22, color);
    g.fillStyle = 'white';
    g.font = 'bold 30px "Segoe UI"';
    g.fillText(name, x, y - 1);
  }
  if (document.activeElement === canvas && canvas.matches(':focus-visible')) {
    const [x, y] = mid(cursor);
    g.lineWidth = 4;
    g.strokeStyle = '#743870';
    g.strokeRect(x - 25, y - 25, 50, 50);
  }
  $('#counter').textContent = cut + ' / ' + r.order.length;
  $('#progress').max = r.order.length;
  $('#progress').value = cut;
  $('#play').textContent = playing
    ? t('Ⅱ Pauza', 'Ⅱ Pause')
    : done
      ? t('▶ Prehrať', '▶ Replay')
      : t('▶ Spustiť', '▶ Play');
  $('#app').dataset.state = playing ? 'playing' : done ? 'result' : 'step';
}
function apply(i) {
  if (!drawing || i < 0 || i >= board.cells.length) return;
  const b = drawing.next;
  if (pen === 'a' || pen === 'b') {
    if ((pen === 'a' ? b.end : b.start) === i) return;
    b[pen === 'a' ? 'start' : 'end'] = i;
    if (!b.cells[i]) b.cells[i] = 1;
  } else if (i !== b.start && i !== b.end) b.cells[i] = Number(pen);
  cursor = i;
}
function move(e) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - box.x) / box.width) * board.width),
    y = Math.floor(((e.clientY - box.y) / box.height) * board.height);
  if (x < 0 || y < 0 || x >= board.width || y >= board.height || !drawing) return;
  const last = drawing.last || [x, y],
    dx = x - last[0],
    dy = y - last[1],
    steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i = 1; i <= steps; i++)
    apply(
      Math.round(last[0] + (dx * i) / steps) + board.width * Math.round(last[1] + (dy * i) / steps)
    );
  drawing.last = [x, y];
  render();
}
function commit() {
  if (!drawing) return;
  const next = drawing.next;
  drawing = null;
  if (JSON.stringify(next) !== JSON.stringify(board)) {
    $('#preset').value = '4';
    setBoard(next);
  } else render();
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || drawing) return;
  playing = false;
  canvas.setPointerCapture(e.pointerId);
  drawing = { id: e.pointerId, next: check(board) };
  move(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (drawing?.id === e.pointerId) move(e);
});
canvas.addEventListener('lostpointercapture', (e) => {
  if (drawing?.id === e.pointerId) commit();
});
canvas.onkeydown = (e) => {
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -board.width, ArrowDown: board.width };
  if (e.key === ' ') {
    e.preventDefault();
    drawing = { next: check(board) };
    apply(cursor);
    commit();
  }
  if (Object.hasOwn(delta, e.key)) {
    e.preventDefault();
    cursor = Math.min(board.cells.length - 1, Math.max(0, cursor + delta[e.key]));
    render();
  }
};
canvas.onfocus = canvas.onblur = () => render();
function change(source, dest) {
  if (!source.length) return;
  dest.push(board);
  $('#preset').value = '4';
  setBoard(source.pop(), false);
}
$('#undo').onclick = () => change(undo, redo);
$('#redo').onclick = () => change(redo, undo);
function preset() {
  const type = +$('#preset').value;
  if (type === 4) $('#preset').value = '0';
  const b = level(type === 0 ? 33 : Math.floor(Math.random() * 1e8), type === 4 ? 0 : type);
  b.diagonal = board.diagonal;
  setBoard(b);
}
$('#new').onclick = preset;
$('#preset').onchange = preset;
$('#diagonal').onchange = (e) => setBoard({ ...board, diagonal: e.target.checked });
$('#play').onclick = () => {
  if (progress >= current().order.length) progress = 0;
  playing = !playing;
  stamp = performance.now();
  render();
};
$('#finish').onclick = () => {
  playing = false;
  progress = current().order.length;
  render();
};
$('#step').onclick = () => {
  playing = false;
  progress = progress >= current().order.length ? 1 : Math.floor(progress) + 1;
  render();
};
$('#progress').oninput = (e) => {
  playing = false;
  progress = +e.target.value;
  render();
};
function animate(now) {
  if (playing) {
    const n = current().order.length,
      old = Math.floor(progress);
    progress = Math.min(n, progress + (Math.min(100, now - stamp) * Math.max(12, n / 4)) / 1000);
    stamp = now;
    if (progress >= n) playing = false;
    if (Math.floor(progress) !== old) render();
  }
  requestAnimationFrame(animate);
}
$('#image').onclick = () => capture(canvas, 'pathsmith.png');
$('#save').onclick = () => download('pathsmith.json', JSON.stringify(board), 'application/json');
$('#import').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 32768) throw Error();
    const b = check(JSON.parse(await file.text()));
    if (
      b.width < 5 ||
      b.height < 4 ||
      b.height > b.width * 1.25 ||
      b.width > b.height * 4 ||
      b.start === b.end
    )
      throw Error();
    $('#preset').value = '4';
    setBoard(b);
  } catch {
    toast(t('Neplatná mapa', 'Invalid grid'));
  }
};
select('0');
try {
  setBoard(check(read('pathsmith.1', null)), false);
  $('#preset').value = '4';
} catch {
  setBoard(level(), false);
}
ready();
requestAnimationFrame(animate);
