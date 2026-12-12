# Pathsmith

A C++ pathfinding lab with a paintable browser map. Compare the number of moves, weighted cost and expanded cells on exactly the same terrain.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=pathsmith&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=pathsmith) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![Weighted routes and algorithm visualisation on editable maps](docs/preview.webp)

## Try it

- The opening example has two answers. A* and Dijkstra take 42 moves for a cost of 42. Breadth-first search takes 36 moves but spends 66 crossing higher-cost terrain.
- Pick a brush, paint with a pointer or move the keyboard cursor with the arrow keys and press Space. A and B are the endpoints. Try painting a wall across the whole field, then undo.
- Choose a result to inspect it. Play the expansion order, single-step, seek and toggle diagonals. Save the current frame to PNG or move an editable grid to a different browser via JSON.

## How it works

The freestanding [C++17 kernel](core/search.cpp) exports fixed-size workspace buffers and one solve operation. A* and Dijkstra use an indexed binary heap with decrease-key. Breadth-first search uses a FIFO and computes the actual terrain bill after reconstructing the path. Entering a tile costs its weight times 1 orthogonally or 1.4 diagonally. Diagonals require both adjacent orthogonal tiles to be open. The A* estimate uses Manhattan or octile distance and a minimum weight of one.

The [WebAssembly adapter](src/routes.ts) validates the grid and copies results before the next search overwrites the buffers. The supplied module has no imports. The build inlines its bytes in the JavaScript bundle. [Tests](tests/routes.test.mjs) compare against repeated full edge relaxation on 140 seeded obstacle maps. They also cover the maximum workspace, an isolated destination, corner cutting and start-equals-goal.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`.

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
