import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
const cls = process.env.CXX || 'clang++';
const api = ['cells', 'order', 'discovery', 'route', 'count', 'cost', 'solve'];
const flags = [
  '--target=wasm32',
  '-std=c++17',
  '-O3',
  '-Wall',
  '-Werror',
  '-ffreestanding',
  '-fno-exceptions',
  '-fno-rtti',
  '-nostdlib',
  '-fno-builtin',
  '-Wl,--no-entry',
  '-Wl,--strip-all',
  '-Wl,--export-memory',
  ...api.map((k) => '-Wl,--export=' + k),
];
const dest = 'core/search.wasm';
const old = existsSync(dest) ? readFileSync(dest) : null;
const build = spawnSync(cls, [...flags, 'core/search.cpp', '-o', dest], { stdio: 'inherit' });
if (build.error) throw build.error;
if (build.status !== 0) process.exit(1);
const bytes = readFileSync(dest);
const module = new WebAssembly.Module(bytes);
if (WebAssembly.Module.imports(module).length) throw Error('standalone module expected');
const names = WebAssembly.Module.exports(module).map((d) => d.name);
if (!['memory', ...api].every((n) => names.includes(n))) throw Error('incomplete interface');
console.log(dest, bytes.length, 'bytes', old?.equals(bytes) ? 'unchanged' : 'compiled');
