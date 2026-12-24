import { computeH0 } from '../../../src/lib/tda/h0.ts';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

// Rebuild a fresh BFS partition after every insertion, even equal-level insertions.
// The minimum member of each component under the full tie order identifies its life.
function brute(h, w, c = 4) {
  const earlier = (i, j) => h[i] - h[j] || i - j;
  const order = Array.from(h.keys()).sort(earlier);
  const wet = new Set(),
    bars = [];
  let previous = [];
  for (const cell of order) {
    wet.add(cell);
    const pool = new Set(wet);
    const components = [];
    while (pool.size) {
      const start = pool.values().next().value;
      const queue = [start];
      pool.delete(start);
      for (const idx of queue) {
        for (const other of pool) {
          const dx = Math.abs((idx % w) - (other % w)),
            dy = Math.abs(Math.floor(idx / w) - Math.floor(other / w));
          if (c === 4 ? dx + dy === 1 : Math.max(dx, dy) === 1) {
            queue.push(other);
            pool.delete(other);
          }
        }
      }
      components.push(queue.sort(earlier));
    }
    for (const elder of previous) {
      const survivor = components.find((comp) => comp.includes(elder))[0];
      if (elder !== survivor) bars.push([h[elder], h[cell], elder, cell, survivor]);
    }
    previous = components.map((comp) => comp[0]);
  }
  for (const elder of previous) bars.push([h[elder], Infinity, elder, -1, -1]);
  return bars.sort((a, b) => a[2] - b[2]);
}
function pack(b) {
  return [b.birth, b.death, b.birthCell, b.deathCell, b.mergedInto];
}
function compare(heights, w, h, c) {
  const grid = new Float32Array(heights);
  const expected = brute(grid, w, c);
  const actual = computeH0(grid, w, h, c === 4 ? {} : { connectivity: c });
  assert.deepEqual(
    [...actual.bars, ...actual.zeroLength].map(pack).sort((a, b) => a[2] - b[2]),
    expected,
  );
  return actual;
}
let state = 0x31415926;
const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
let ties = 0,
  zero = 0;
for (let i = 0; i < 256; i++) {
  const w = 1 + Math.floor(random() * 7),
    h = 1 + Math.floor(random() * 7);
  const heights = Array.from({ length: w * h }, () =>
    i % 4 === 0 ? random() * 20 - 10 : Math.floor(random() * ((i % 7) + 1)) - 3,
  );
  ties += Number(new Set(heights).size < heights.length);
  for (const c of [4, 8]) zero += compare(heights, w, h, c).zeroLength.length;
}
console.log('BFS 256 grids × both connectivities, tied grids', ties, 'zero bars', zero);
const golden = compare([10, 1, 8, 3, 6, 5, 10], 7, 1, 4).bars.map(pack);
assert.deepEqual(golden, [
  [5, 6, 5, 4, 3],
  [3, 8, 3, 2, 1],
  [1, Infinity, 1, -1, -1],
]);
assert.deepEqual(compare([0, 1, 1, 0], 2, 2, 4).bars.map(pack), [
  [0, 1, 3, 1, 0],
  [0, Infinity, 0, -1, -1],
]);
assert.deepEqual(compare([0, 1, 1, 0], 2, 2, 8).bars.map(pack), [[0, Infinity, 0, -1, -1]]);
console.log('Golden and checkerboards passed.');
const dir = 'public/data/colorado/';
function load(name) {
  return JSON.parse(readFileSync(dir + name, 'utf8'));
}
const m = load('meta.json'),
  ref = load('barcode.json');
assert.deepEqual(m.bbox, [-115.201667, 31.8175, -107.060833, 42.1575]);
assert.deepEqual([m.width, m.height, m.cells, m.connectivity], [326, 414, 134964, 4]);
for (const [file, description] of Object.entries(m.files)) {
  const bytes = readFileSync(dir + file);
  assert.equal(description.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.equal(description.bytes, bytes.length);
  assert.deepEqual(bytes, readFileSync('dist/data/colorado/' + file));
}
const buffer = readFileSync(dir + 'grid.f32');
const grid = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4);
assert.equal(grid.length, m.cells);
assert(grid.every(Number.isFinite));
const begin = performance.now();
const js = computeH0(grid, m.width, m.height);
const ms = performance.now() - begin;
const selected = js.bars
  .filter((x) => x.death - x.birth >= 1)
  .map((x) => [
    x.birth,
    Number.isFinite(x.death) ? x.death : null,
    x.birthCell,
    x.deathCell,
    x.mergedInto,
  ]);
const py = JSON.parse(
  execFileSync(
    'pipeline/.venv/bin/python',
    [
      '-c',
      `
from pipeline.tda_ref import compute_h0
import numpy as np,json
out=compute_h0(np.fromfile('public/data/colorado/grid.f32',dtype='<f4').reshape(414,326))
print(json.dumps([[x.birth,None if x.essential else x.death,x.birth_cell,x.death_cell,x.merged_into] for x in [*out.finite,*out.essential] if x.persistence>=1]))
`,
    ],
    { encoding: 'utf8' },
  ),
);
assert.equal(py.length, 600);
assert.deepEqual(selected, py);
assert.deepEqual(
  py,
  ref.b.map((v, i) => [v, ref.d[i], ref.bi[i], ref.di[i], ref.mi[i]]),
);
console.log('JS, Python and reference matched 600 on all 5 fields.', js.stats, 'JS ms', ms);
function location(i) {
  const row = Math.floor(i / 326),
    col = i % 326;
  return [
    m.native.extent[3] - (row * 30 + Math.min(30, m.native.height - row * 30) / 2) / 1200,
    m.native.extent[0] + (col * 30 + Math.min(30, m.native.width - col * 30) / 2) / 1200,
  ].map((x) => +x.toFixed(6));
}
for (const name of ['min', 'max']) {
  const selector = name === 'min' ? Math.min : Math.max;
  const value = grid.reduce((a, b) => selector(a, b));
  const index = grid.indexOf(value);
  assert.equal(index, m[name].cell);
  assert(Math.abs(value - m[name].value) < 0.001);
  assert.deepEqual(location(index), [m[name].lat, m[name].lon]);
  console.log(name, value, index, ...location(index));
}
const finite = js.bars
  .filter((b) => Number.isFinite(b.death))
  .sort((a, b) => b.death - b.birth - (a.death - a.birth));
for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 47]) {
  const b = finite[i - 1];
  const index = b.birthCell;
  const edge = index % 326 === 0 || index % 326 === 325 || index < 326 || index >= 326 * 413;
  console.log(
    i,
    ...location(index),
    'pers',
    +(b.death - b.birth).toFixed(1),
    edge ? 'edge' : 'interior',
  );
}
for (const [i, lat, lon] of [
  [3, 41.1628677, -112.5353656],
  [3, 40.7996521, -113.8000029],
  [47, 42.0002345, -108.0009183],
]) {
  const bar = finite[i - 1];
  const goal =
    Math.floor((m.native.extent[3] - lat) / 0.025) * 326 +
    Math.floor((lon - m.native.extent[0]) / 0.025);
  const seen = new Set([bar.birthCell]);
  for (const j of seen)
    for (const k of [j - 326, j + 326, j - 1, j + 1]) {
      if (Math.abs((k % 326) - (j % 326)) <= 1 && grid[k] < bar.death) seen.add(k);
    }
  console.log('connected to', i, 'before spill', lat, lon, seen.has(goal), 'cells', seen.size);
}
