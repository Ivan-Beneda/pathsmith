import { $, $$, t, number, read, store, toast, download, ready, capture } from './ui.js';
import { kernel, check, level } from './routes.ts';
import { names, csv, ledger, pair } from './ledger.ts';
import { unit, atlas } from './atlas.js';
import binary from '../core/search.wasm';
import './style.css';

const search = kernel(binary);
const brushes = [
  ['0', t('Stena', 'Wall')],
  ['1', t('Cesta', 'Trail') + ' ×1'],
  ['3', t('Les', 'Forest') + ' ×3'],
  ['7', t('Močiar', 'Marsh') + ' ×7'],
  ['a', t('Štart', 'Start')],
  ['b', t('Cieľ', 'Goal')],
];

const icon = (d) =>
  `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const zoomArrows = [
  ['left', '←', t('Doľava', 'Left')],
  ['up', '↑', t('Hore', 'Up')],
  ['down', '↓', t('Dole', 'Down')],
  ['right', '→', t('Doprava', 'Right')],
];
$('#app').innerHTML = `
<header class="row"><svg viewBox="0 0 52 42" width="46" aria-hidden="true">
 <path fill="#c6d6a5" d="M1 34 14 7l7 10L32 1l19 33H1Zm20-10h8l4-7 5 5-6-12Z" fill-rule="evenodd"/>
 <path d="M7 39h30q5 0 5-4t-4-4H18q-4 0-4-4t4-4h3" stroke="#f8a280" stroke-width="3.5" fill="none"/>
 <circle cx="7" cy="39" r="3" fill="#ffffec"/></svg><h1>Pathsmith</h1>
 <span>${t('Hľadanie trás', 'Route finder')} <i></i> C++ / Wasm</span>
 <select id="preset" class="push" aria-label="${t('Mapa', 'Level')}"><option value="0">${t('Močariny', 'Wetlands')}</option><option value="1">${t('Labyrint', 'Maze')}</option><option value="2">${t('Náhodná mapa', 'Random field')}</option><option value="3">${t('Prázdna mapa', 'Blank field')}</option><option value="4" disabled>${t('Vlastná mapa', 'Custom field')}</option></select>

 <button id="new" aria-label="${t('Obnoviť', 'Rebuild')}">${icon('M4 10a8 8 0 1 1 2 8 M4 4v6h6')}<span>${t('Obnoviť', 'Rebuild')}</span></button>
</header>
<div class="tools row">
 ${brushes.map(([key, label], i) => `<button data-pen="${key}" aria-keyshortcuts="${i < 4 ? i + 1 : key}" title="${label} (${i < 4 ? i + 1 : key.toUpperCase()})"><i aria-hidden="true">${i > 3 ? key.toUpperCase() : ''}</i>${label}</button>`).join('')}
 <button id="undo" class="push" aria-label="${t('Späť', 'Undo')}" title="Ctrl Z" disabled>${icon('M4 10 10 4M4 10l6 6M4 10h10q6 0 6 6v3')}</button>
 <button id="redo" disabled aria-label="${t('Zopakovať úpravu', 'Redo edit')}" title="Ctrl Y">${icon('m20 10-6-6m6 6-6 6m6-6H10q-6 0-6 6v3')}</button>
 <button id="zoom" aria-pressed="false" aria-label="${t('Detail mapy', 'Magnify map')}">${icon('M17 17l5 5M3 11a8 8 0 1 1 16 0 8 8 0 0 1-16 0m8-4v8m-4-4h8')}</button>
</div>
<section class="layout">
 <div class="view">
  <div id="viewport"><canvas id="grid" tabindex="0" aria-label="${t('Mapa trás. Pohybuj sa šípkami a maľuj medzerníkom.', 'Path map. Use arrows to move and space to paint.')}"></canvas></div>
  <div class="row zoom-nav" hidden>${zoomArrows.map(([k, a, label]) => `<button data-nav="${k}" aria-label="${label}">${a}</button>`).join('')}
   <button id="paint">${t('Naniesť', 'Paint')}</button><button id="fit">${t('Celá mapa', 'Fit')}</button></div>
  <div class="row legend"><label><input id="overlay" type="checkbox" checked/>${t('Druhá trasa', 'Compare')}</label>
  <label><input id="flood" type="checkbox"/>${t('Prieskum', 'Search')}</label>
  <label><input type="checkbox" id="diagonal"/>${t('Diagonály', 'Diagonal')}</label>
  <output id="tile" class="push" aria-live="off"></output></div>
  <div class="timeline row">
<button id="play" class="primary"></button>
<button id="step" aria-label="${t('Ďalší krok', 'Step forward')}">${icon('M5 5l10 7-10 7ZM19 5v14')}</button>
<input type="range" min="0" id="progress" aria-label="${t('Prejdené uzly', 'Visited nodes')}">
<output id="counter"></output>
<button id="finish" aria-label="${t('Zobraziť výsledok', 'Go to result')}">${icon('M4 12h14m-7-7 7 7-7 7m10-14v14')}</button>
</div>

  <div class="row search-key" hidden><span>${t('Preskúmané', 'Visited')}</span><span>${t('Na rade', 'Frontier')}</span><span id="opened"></span></div>
 </div>
 <aside>
  <div class="head"><h2>${t('Porovnanie trás', 'Route comparison')}</h2><span id="dims"></span></div>
  <div id="results"></div>
  <p id="verdict" aria-live="polite"></p>
  <section id="bill">
   <div class="head"><h2>${t('Cena po krokoch', 'Cost by step')}</h2>
   <button id="csv">CSV ${icon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4')}</button></div>
   <div id="graph"><svg viewBox="0 0 320 116" preserveAspectRatio="none" aria-hidden="true"></svg>
    <input id="walk" type="range" min="0" aria-label="${t('Porovnať cenu po krokoch', 'Compare cost by step')}"></div>
   <div class="readout"><label for="walk" id="billStep"></label><output id="charges"></output></div>
   <p id="advice">${t('Dotykom grafu nájdeš oba body na mape.', 'Touch the graph to locate both routes on the map.')}</p>
  </section>
  <p id="explain"></p>
 </aside>
</section>
<footer class="row"><p>${t('Ťahom kreslíš terén alebo posúvaš A a B. Šípky posúvajú kurzor, medzerník kreslí.', 'Drag to paint or move A and B. Use arrow keys on the map, then Space to paint.')}</p>
 <button id="import">${t('Načítať', 'Open')} JSON</button><button id="save">JSON ↓</button><button id="image">PNG ↓</button><input id="file" type="file" accept=".json,application/json" hidden></footer>`;
const canvas = $('#grid'),
  viewport = $('#viewport'),
  draw = atlas(canvas.getContext('2d', { alpha: false }));
let routes,
  markers,
  zoomed = false;
let board,
  results = [],
  algo = 0,
  cursor = 0,
  playing = false,
  progress = 0,
  pen = '0',
  drawing = null,
  stamp = 0;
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
  drawing = null;
  if (save && board) {
    undo.push(board);
    if (undo.length > 55) undo.shift();
    redo.length = 0;
  }
  board = next;
  cursor = Math.min(cursor, board.cells.length - 1);
  canvas.width = board.width * unit;
  canvas.height = board.height * unit;
  $('#diagonal').checked = board.diagonal;
  zoomLayout();
  calculate();
}
function calculate() {
  playing = false;
  results = [0, 1, 2].map((a) => search(board, a));
  routes = results.map((r) => ledger(board, r));
  progress = current().order.length;
  $('#undo').disabled = !undo.length;
  $('#redo').disabled = !redo.length;
  store('pathsmith.1', board);
  compare();
  render();
}

function compare() {
  markers = pair(routes, algo);
  markers.active = false;
  markers.step = markers.moves;
  const max = Math.max(...results.map((r) => r.order.length));
  $('#dims').textContent = board.width + ' × ' + board.height;
  $('#results').innerHTML = results
    .map(
      (r, i) => `<button data-mode="${i}" aria-pressed="${algo === i}">
 <strong>${names[i]}</strong>
 <b>${r.cost < 0 ? t('Bez trasy', 'No path') : t('Cena ', 'Cost ') + number(r.cost, 1)}</b>
 <span><span>${t('Kroky', 'Steps')} ${r.path.length ? r.path.length - 1 : '–'}</span><span>${t('Uzly', 'Visited')} ${r.order.length}</span></span>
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
  const primary = current(),
    secondary = results[markers.other];
  const steps = primary.path.length - secondary.path.length;
  const delta = Number((primary.cost - secondary.cost).toFixed(1));
  const signed = (n) => (n > 0 ? '+' + number(n, 1) : n < 0 ? '−' + number(-n, 1) : '±0');
  $('#verdict').textContent =
    primary.cost < 0
      ? t(
          'Cesta je uzavretá. Vymaž časť steny nástrojom Cesta.',
          'No route. Cut an opening in the wall with the Trail brush.'
        )
      : `${names[algo]} ${t('oproti', 'vs')} ${names[markers.other]} · ${t('kroky', 'steps')} ${signed(steps)} · ${t('cena', 'cost')} ${signed(delta)}`;
  $('#walk').max = Math.max(0, markers.moves);
  $('#walk').value = Math.max(0, markers.moves);
  $('#bill').classList.toggle('empty', markers.moves < 0);
  $('#walk').disabled = markers.moves < 0;
  graph();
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

function graph() {
  if (markers.moves < 0) return;
  const { primary, alternate, moves, other } = markers;
  const peak = Math.max(1, primary.at(-1).cost, alternate.at(-1).cost);
  const pos = (x) => 8 + (x / Math.max(1, moves)) * 304,
    elevation = (y) => 100 - (90 * y) / peak;
  const line = (series) =>
    series.map((s) => pos(s.step).toFixed(2) + ',' + elevation(s.cost).toFixed(2)).join(' ');
  const end = (series) => `${pos(moves)},${elevation(series.at(-1).cost)}`;
  const [a, b] = markers.read(markers.step);
  const x = pos(markers.step);
  $('#graph svg').innerHTML = `<g fill="none" stroke="#718676" stroke-opacity=".3">
 ${[10, 40, 70, 100].map((y) => `<path d="M8 ${y}H312"/>`).join('')}
 </g>
 <polygon points="8,100 ${line(primary)} ${end(primary)} 312,100" fill="#e676321b"/>
 <g fill="none" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
 <polyline stroke="#444183" stroke-dasharray="4 5" points="${line(alternate)} ${end(alternate)}"/>
 <polyline stroke="#c74319" points="${line(primary)} ${end(primary)}"/>
 </g>
 <path d="M${x} 3V106" stroke="#173c36" stroke-opacity=".8" stroke-width="1.5"/>
 <circle cx="${x}" cy="${elevation(b.cost)}" r="5" fill="#444183" stroke="#fffdf3" stroke-width="1.5"/>
 <circle cx="${x}" cy="${elevation(a.cost)}" r="4" fill="#c74319" stroke="#fffdf3" stroke-width="1.5"/>
 <text x="8" y="13" fill="#405650" font-size="12">${number(peak, 1)}</text>`;
  $('#billStep').textContent = t('Krok ', 'Step ') + markers.step + ' / ' + moves;
  $('#charges').innerHTML =
    `<b>${names[algo]} ${number(a.cost, 1)}</b> <b>${names[other]} ${number(b.cost, 1)}</b>`;
  $('#walk').setAttribute(
    'aria-valuetext',
    $('#billStep').textContent + ' · ' + $('#charges').textContent
  );
  const bill = [a, b].map((q, i) => {
    const label = names[i ? other : algo];
    if (q.step < markers.step) return label + ' ' + t('v cieli', 'at goal');
    if (q.step === 0) return label + ' ' + t('na štarte', 'at start');
    return (
      label +
      ' ' +
      (brushes.find(([k]) => k === String(q.weight))?.[1].split(' ×')[0] || t('Pole', 'Tile')) +
      ' +' +
      number(q.increment, 1)
    );
  });
  $('#advice').textContent = markers.active
    ? bill.join(' · ')
    : t(
        'Dotykom grafu nájdeš oba body na mape.',
        'Touch the graph to locate both routes on the map.'
      );
}
$('#walk').oninput = (e) => {
  playing = false;
  progress = current().order.length;
  markers.active = true;
  markers.step = Number(e.target.value);
  $('#overlay').checked = true;
  $('#flood').checked = false;
  graph();
  render();
  if (zoomed) reveal(markers.read(markers.step)[0].index);
};
$('#walk').onpointerdown = () => {
  if (!markers.active) $('#walk').dispatchEvent(new Event('input'));
};
$('#overlay').onchange = () => {
  if ($('#overlay').checked) {
    $('#flood').checked = false;
    playing = false;
    progress = current().order.length;
  }
  markers.active = false;
  graph();
  render();
};
$('#flood').onchange = () => {
  playing = false;
  if ($('#flood').checked) $('#overlay').checked = false;
  else progress = current().order.length;
  markers.active = false;
  graph();
  render();
};
function inspect(i) {
  const b = drawing?.next || board,
    name =
      brushes.find(([k]) => k === String(b.cells[i]))?.[1] ||
      t('Terén ×', 'Terrain ×') + b.cells[i];
  $('#tile').textContent = `${i % b.width}, ${Math.floor(i / b.width)} · ${name}`;
}
function render() {
  const r = current(),
    cut = Math.floor(progress),
    done = cut >= r.order.length;
  const mode = drawing
    ? 'editing'
    : !done || $('#flood').checked
      ? 'search'
      : $('#overlay').checked
        ? 'both'
        : 'route';
  draw(
    drawing?.next || board,
    r,
    cut,
    mode,
    { ...markers, active: markers.active && done && !drawing },
    !drawing && ((zoomed && !markers.active) || canvas.matches(':focus-visible')) ? cursor : null
  );
  $('.search-key').hidden = mode !== 'search';
  $('#opened').textContent =
    t('Na rade ', 'Frontier ') + (r.discovery.filter((n) => n >= 0 && n <= cut).length - cut);
  inspect(cursor);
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

function zoomLayout() {
  const px = Math.max(34, Math.min(86, viewport.clientWidth / 10));
  canvas.style.width = zoomed ? Math.max(px * board.width, viewport.clientWidth) + 'px' : '100%';
  viewport.style.aspectRatio = zoomed ? 'auto' : board.width + ' / ' + board.height;
  viewport.classList.toggle('magnified', zoomed);
  $('.zoom-nav').hidden = !zoomed;
  $('#zoom').setAttribute('aria-pressed', String(zoomed));
  reveal(cursor);
}
function reveal(i) {
  if (!zoomed) return;
  const left = (((i % board.width) + 0.5) * canvas.clientWidth) / board.width;
  const top = ((Math.floor(i / board.width) + 0.5) * canvas.clientHeight) / board.height;
  if (left < viewport.scrollLeft + 34 || left > viewport.scrollLeft + viewport.clientWidth - 34)
    viewport.scrollLeft = left - viewport.clientWidth / 2;
  if (top < viewport.scrollTop + 34 || top > viewport.scrollTop + viewport.clientHeight - 34)
    viewport.scrollTop = top - viewport.clientHeight / 2;
}
$('#zoom').onclick = () => {
  zoomed = !zoomed;
  markers.active = false;
  graph();
  zoomLayout();
  render();
};
$('#fit').onclick = () => {
  zoomed = false;
  zoomLayout();
  render();
};
new ResizeObserver(() => {
  if (zoomed) zoomLayout();
}).observe(viewport);
function moveCursor(dir) {
  const x = cursor % board.width,
    y = Math.floor(cursor / board.width);
  if (dir === 'left' && x > 0) cursor--;
  if (dir === 'right' && x + 1 < board.width) cursor++;
  if (dir === 'up' && y > 0) cursor -= board.width;
  if (dir === 'down' && y + 1 < board.height) cursor += board.width;
  markers.active = false;
  graph();
  reveal(cursor);
  render();
}
for (const btn of $$('[data-nav]')) btn.onclick = () => moveCursor(btn.dataset.nav);
function apply(i) {
  if (!drawing || i < 0 || i >= board.cells.length) return;
  const b = drawing.next,
    p = drawing.pen;
  if (p === 'a' || p === 'b') {
    if ((p === 'a' ? b.end : b.start) === i) return;
    b.cells = [...board.cells];
    b[p === 'a' ? 'start' : 'end'] = i;
    if (!b.cells[i]) b.cells[i] = 1;
  } else if (i !== b.start && i !== b.end) b.cells[i] = Number(p);
  cursor = i;
}
function point(e) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - box.x) / box.width) * board.width),
    y = Math.floor(((e.clientY - box.y) / box.height) * board.height);
  if (x < 0 || y < 0 || x >= board.width || y >= board.height) return null;
  return [x, y];
}
function move(e) {
  const p = point(e);
  if (!p) return;
  const [x, y] = p;
  if (!drawing) {
    inspect(y * board.width + x);
    return;
  }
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
  const p = point(e);
  if (!p) return;
  const i = p[0] + board.width * p[1];
  playing = false;
  markers.active = false;
  graph();
  const brush =
    pen === 'a' || pen === 'b' ? pen : i === board.start ? 'a' : i === board.end ? 'b' : pen;
  canvas.setPointerCapture(e.pointerId);
  drawing = { id: e.pointerId, pen: brush, next: check(board) };
  move(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drawing || drawing.id === e.pointerId) move(e);
});
canvas.onpointerup = (e) => {
  if (drawing?.id === e.pointerId) {
    move(e);
    commit();
  }
};
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (drawing?.id === e.pointerId) {
    drawing = null;
    render();
  }
};
canvas.onpointerleave = () => inspect(cursor);
$('#paint').onclick = () => {
  if (drawing) return;
  playing = false;
  drawing = { pen, next: check(board) };
  apply(cursor);
  commit();
};
canvas.onkeydown = (e) => {
  if (drawing) {
    if (e.key === 'Escape') {
      drawing = null;
      render();
    }
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
    $('#paint').click();
  }
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    moveCursor(e.key.slice(5).toLowerCase());
  }
  const key = e.key.toLowerCase();
  if (key === 'a' || key === 'b') select(key);
  if (/^[1-4]$/.test(key)) select(brushes[+key - 1][0]);
  if (key === 'z' && !e.ctrlKey && !e.metaKey) $('#zoom').click();
};
document.addEventListener('keydown', (e) => {
  if (drawing || !(e.ctrlKey || e.metaKey) || e.altKey || /INPUT|SELECT/.test(e.target.tagName))
    return;
  const k = e.key.toLowerCase();
  if (k === 'z' || k === 'y') {
    e.preventDefault();
    $(k === 'y' || e.shiftKey ? '#redo' : '#undo').click();
  }
});
function showSearch() {
  markers.active = false;
  graph();
  $('#flood').checked = true;
  $('#overlay').checked = false;
}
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
  showSearch();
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
  showSearch();
  playing = false;
  progress = progress >= current().order.length ? 1 : Math.floor(progress) + 1;
  render();
};
$('#progress').oninput = (e) => {
  showSearch();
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
$('#csv').onclick = () =>
  download('pathsmith-routes.csv', csv(board, results), 'text/csv;charset=utf-8');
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
