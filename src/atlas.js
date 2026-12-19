// A 54 px grid makes exports independent of display density and zoom.
export const unit = 54;
const tau = Math.PI * 2;
function dot(g, x, y, r, color) {
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  g.fillStyle = color;
  g.fill();
}
function points(g, color, ...p) {
  g.beginPath();
  for (const [x, y] of p) g.lineTo(x, y);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}
function pine(g, x, y, s, shade) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#181e2736';
  g.beginPath();
  g.ellipse(4, 4, 13, 5, 0, 0, tau);
  g.fill();
  g.fillStyle = '#514232';
  g.fillRect(-2, -5, 4, 12);
  points(
    g,
    shade ? '#134f44' : '#23604b',
    [-12, 0],
    [-6, -11],
    [-10, -10],
    [0, -30],
    [10, -10],
    [6, -11],
    [13, 0]
  );
  points(g, shade ? '#489264' : '#61a463', [-12, 0], [-6, -11], [-10, -10], [0, -30], [0, -3]);
  points(g, '#ecf39793', [0, -30], [-7, -15], [-1, -19]);
  g.restore();
}
function terrainTile(value, pattern) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = unit;
  const g = tile.getContext('2d');
  g.translate(27, 27);
  const v = pattern;
  g.fillStyle = { 0: '#31453e', 1: '#f4e7be', 3: '#aace85', 7: '#61b8c5' }[value] || '#e3c18d';
  g.fillRect(-27, -27, 54, 54);
  if (v % 3 === 0) {
    g.fillStyle = '#ae883c12';
    g.fillRect(-27, -27, 54, 54);
  }
  switch (value) {
    case 0:
      g.fillStyle = '#4b6657';
      g.fillRect(-25, -25, 50, 42);
      g.fillStyle = '#718277';
      g.fillRect(-24, -24, 48, 34);
      g.fillStyle = '#b1b8a5';
      g.fillRect(-23, -24, 46, 5);
      g.fillStyle = '#516660';
      g.fillRect(-24, -6, 48, 3);
      g.fillRect(6 * ((v % 3) - 1) - 8, -24, 3, 18);
      g.fillRect(6 * ((v % 3) - 1) + 10, -5, 3, 15);
      g.fillStyle = '#3e5149';
      g.fillRect(-18, 10, 4, 14);
      g.fillRect(9, 10, 4, 14);
      break;
    case 3:
      pine(g, 9 - (v % 4), -1, 0.8, true);
      pine(g, -10, 11, 1.08, false);
      if (v % 2 === 0) pine(g, 11, 18, 0.83, true);
      else {
        dot(g, 12, 17, 3, '#77ad63');
        dot(g, 16, 13, 2, '#609653');
      }
      break;
    case 7:
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const x = -19 + ((v * 13 + i * 11) % 16),
          y = -14 + i * 14;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 6, y - 6, x + 13, y);
        g.quadraticCurveTo(x + 19, y + 6, x + 26, y);
        g.strokeStyle = i === 1 ? '#daefe4' : '#328a9a';
        g.lineWidth = i === 1 ? 3 : 2;
        g.stroke();
      }
      if (v % 3 === 0) {
        g.strokeStyle = '#236d5c';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-14, 17);
        g.lineTo(-18, 3);
        g.moveTo(-14, 17);
        g.lineTo(-11, -1);
        g.stroke();
        dot(g, -11, -1, 3, '#f8db82');
      }
      break;
    case 1:
      if (v % 4 === 0) {
        const x = ((v % 7) - 3) * 3,
          y = ((v % 5) - 2) * 6;
        points(
          g,
          '#b3a465',
          [x, y],
          [x - 8, y - 5],
          [x - 2, y - 2],
          [x, y - 9],
          [x + 2, y - 2],
          [x + 7, y - 7],
          [x + 3, y]
        );
        dot(g, x - 9, y + 8, 1.9, '#b9a56c');
      } else if (v % 4 === 1) {
        dot(g, -8, 7, 2.1, '#C6B177');
        dot(g, 0, 4, 1.8, '#d4c081');
      }
      break;
    default:
      g.font = 'bold 24px monospace';
      g.fillStyle = '#604925';
      g.textAlign = 'center';
      g.fillText(String(value), 0, 8);
  }
  g.strokeStyle = value ? '#6a74493f' : '#26372f';
  g.lineWidth = 1.5;
  g.strokeRect(-27, -27, 54, 54);
  return tile;
}

export function atlas(g) {
  const tiles = new Map();
  function base(board) {
    board.cells.forEach((v, i) => {
      const variant = Math.imul(i + 1, 0x9e3779b9) >>> 28;
      const id = v * 16 + variant;
      if (!tiles.has(id)) tiles.set(id, terrainTile(v, variant));
      g.drawImage(tiles.get(id), (i % board.width) * unit, Math.floor(i / board.width) * unit);
    });
  }
  function drawRoute(points, alternate) {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [w, color] of alternate
      ? [
          [17, '#ffffe9'],
          [10, '#3f4186'],
        ]
      : [
          [21, '#fffbe6'],
          [13, '#dc461e'],
        ]) {
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.strokeStyle = color;
      g.lineWidth = w;
      g.setLineDash(alternate ? [15, 15] : []);
      g.stroke();
    }
    g.setLineDash([]);
    if (!alternate) for (const [x, y] of points) dot(g, x, y, 3, '#fff2bd');
  }
  function draw(b, r, cut, mode, markers, keyboard) {
    const mid = (i) => [((i % b.width) + 0.5) * unit, (Math.floor(i / b.width) + 0.5) * unit];
    base(b);
    if (mode === 'search') {
      const visited = new Set(r.order.slice(0, cut));
      for (let i = 0; i < b.cells.length; i++) {
        const visitedNow = visited.has(i);
        if (!visitedNow && (r.discovery[i] < 0 || r.discovery[i] > cut)) continue;
        const [x, y] = mid(i);
        g.fillStyle = visitedNow ? '#1a88734f' : '#fdb1218e';
        g.fillRect(x - 26, y - 26, 52, 52);
        dot(g, x, y, visitedNow ? 4 : 6, visitedNow ? '#135b5cc0' : '#b95905');
      }
      if (cut > 0 && cut < r.order.length) dot(g, ...mid(r.order[cut - 1]), 14, '#16453f');
    }
    if (mode !== 'editing' && cut === r.order.length && r.path.length) {
      if (mode === 'both')
        drawRoute(
          markers.alternate.map((s) => mid(s.index)),
          true
        );
      drawRoute(r.path.map(mid), false);
    }
    for (const [index, name, color] of [
      [b.start, 'A', '#154b42'],
      [b.end, 'B', '#9b2b15'],
    ]) {
      const [x, y] = mid(index);
      dot(g, x, y, 26, '#fffdf2');
      dot(g, x, y, 22, color);
      g.fillStyle = 'white';
      g.font = 'bold 31px Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, x, y + 1);
    }
    if (markers.active) {
      const show = markers.read(markers.step);
      for (const n of mode === 'both' ? [1, 0] : [0]) {
        const s = show[n],
          [x, y] = mid(s.index);
        g.lineWidth = 6;
        g.strokeStyle = n ? '#3f4186' : '#b83b18';
        g.beginPath();
        g.arc(x, y, n ? 34 : 27, 0, tau);
        g.stroke();
        if (s.index !== b.start && s.index !== b.end) {
          dot(g, x, y, 21, '#fffdf2');
          dot(g, x, y, 14, n ? '#3f4186' : '#dc461e');
          dot(g, x, y, 7, '#fffdf2');
        }
      }
    }
    if (keyboard !== null) {
      const [x, y] = mid(keyboard);
      g.lineWidth = 7;
      g.strokeStyle = '#fff9dc';
      g.strokeRect(x - 23, y - 23, 46, 46);
      g.lineWidth = 4;
      g.strokeStyle = '#243332';
      g.strokeRect(x - 22, y - 22, 44, 44);
    }
  }
  return draw;
}
