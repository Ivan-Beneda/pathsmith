# Pathsmith

A C++ pathfinding lab with a paintable browser map. Compare the number of moves, weighted cost and expanded cells on exactly the same terrain.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=pathsmith&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=pathsmith) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![Weighted routes and algorithm visualisation on editable maps](docs/preview.webp)

## Try it

- The opening example has two answers. A* and Dijkstra take 42 moves for a cost of 42. Breadth-first search takes 36 moves but spends 66 crossing higher-cost terrain.
- Pick a brush, paint with a pointer or move the keyboard cursor with the arrow keys and press Space. A and B are the endpoints. Try painting a wall across the whole field, then undo.
- Choose a result to inspect it. Play the expansion order, single-step, seek and toggle diagonals. Save the current frame to PNG or move an editable grid to a different browser via JSON.

**Compare a single move.** Pick BFS. Tap or use the arrow keys on the cost plot to move both markers through the grid. The solid line is the selected result. The dashed line is its comparison, A* for BFS and BFS for the two weighted solvers. A route that finishes first stays at B without adding costs. Replay shows the order of expanded tiles instead. The small bars count those expansions.

**Edit precisely.** Drag A or B with a terrain brush active, or pick its letter and tap once. A wall only opens if the endpoint lands there. The magnifier has four one-cell controls and a paint button for small screens. With focus on the grid, use 1–4 for wall, trail, forest and marsh, A or B for an endpoint and Z for zoom. Escape cancels a stroke. Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z undo and redo a whole stroke.

**Audit the result.** The [sample CSV](docs/wetlands.csv) comes from an English browser export of the unedited Wetlands map. Coordinates start at zero at the top left. The first row of each route is the free starting tile. Each following row contains the entered tile's weight, the diagonal flag, the amount charged and the running cost. A disconnected board emits one row per algorithm with `reachable=0` and no coordinates. PNG captures the visible layers on the full grid, including a magnified view's off-screen cells.

[Cost comparison](docs/cost.webp) · [Frontier playback](docs/frontier.webp) · [Slovak phone](docs/phone.webp) · [Magnifier](docs/detail.webp)

## How it works

The freestanding [C++17 kernel](core/search.cpp) exports fixed-size workspace buffers and one solve operation. A* and Dijkstra use an indexed binary heap with decrease-key. Breadth-first search uses a FIFO and computes the actual terrain bill after reconstructing the path. Entering a tile costs its weight times 1 orthogonally or 1.4 diagonally. Diagonals require both adjacent orthogonal tiles to be open. The A* estimate uses Manhattan or octile distance and a minimum weight of one.

The [WebAssembly adapter](src/routes.ts) validates the grid and copies results before the next search overwrites the buffers. The supplied module has no imports. The build inlines its bytes in the JavaScript bundle. [Tests](tests/routes.test.mjs) compare against repeated full edge relaxation on 140 seeded obstacle maps. They also cover the maximum workspace, an isolated destination, corner cutting and start-equals-goal.

The [step ledger](src/ledger.ts) rebuilds the charge directly from each C++ path in integer tenths, checks the final bill against the kernel and drives both the plot and the CSV. [Ledger tests](tests/ledger.test.mjs) cover 80 further boards with different seeds, orientations and diagonal rules. The [terrain atlas](src/atlas.js) draws the pines, marsh reeds, masonry and trail textures locally.

### Design references

- [Amit Patel's interactive introduction to A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html) informed the separation of search order, frontier and final movement. A short route and a cheap route can now be read at the same step count.
- [Heuristic scales and grid movement](https://theory.stanford.edu/~amitp/GameProgramming/Heuristics.html) explain why the estimate uses the cheapest legal step and the same diagonal convention as the kernel.
- The [W3C guidance on dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) informed the tap-to-place endpoints and magnified navigation. The plot is a native range control with a spoken value.

Sources checked on 18 December 2026.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`.

To exercise the client, run `npx playwright install chromium` and `npm run test:browser`, or set `CHANNEL=msedge` when Edge is installed. The [browser suite](tests/browser.mjs) checks mouse, keyboard, touch, round trips, cancellation, invalid files and the maximum grid. The build embeds the Latin and extended Latin subsets of Bitter and Source Sans 3. Ship their OFL notices alongside the bundle.

## Rebuild the C++ module

The small [precompiled module](core/search.wasm) lets the browser client run without a local compiler. To regenerate it, use a Clang toolchain with the wasm32 target and wasm-ld available. The project was tested with Clang and LLD 22.

```sh
npm run compile
npm test
npm run build
```

Set `CXX` to a different clang++ executable if needed. [The build script](scripts/compile.mjs) checks the interface and rejects any unexpected host imports.

## Scope

The kernel handles rectangular grids up to 64 × 64 with integer weights 1 through 9 and zero for a wall. The editor accepts distinct endpoints, a minimum 5 × 4 input and an aspect ratio between 0.8 and 4. A diagonal move counts as one step for BFS. The board remains local to this browser.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
