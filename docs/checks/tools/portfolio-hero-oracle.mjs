// Reproduce the checker’s small-grid comparisons with Node from the repository root.
import assert from 'node:assert/strict';
import { computeH0 } from '../../../src/lib/tda/index.ts';
import { basinMask } from '../../../src/lib/viz/hero/model.ts';

function neighbors(cell, width, height) {
  const x = cell % width;
  const offsets = [];
  if (x > 0) offsets.push(cell - 1);
  if (x + 1 < width) offsets.push(cell + 1);
  if (cell >= width) offsets.push(cell - width);
  if (cell + width < width * height) offsets.push(cell + width);
  return offsets;
}

function connected(start, width, height, allowed) {
  const cells = [];
  if (!allowed(start)) return cells;
  const seen = new Set([start]);
  cells.push(start);
  for (let offset = 0; offset < cells.length; offset++) {
    for (const next of neighbors(cells[offset], width, height)) {
      if (seen.has(next) || !allowed(next)) continue;
      seen.add(next);
      cells.push(next);
    }
  }
  return cells;
}

const totals = { grids: 0, scalarLevels: 0, records: 0, strictMasks: 0 };
function checkGrid(values, width, height) {
  const heights = Float32Array.from(values);
  const order = [...heights.keys()].sort((a, b) => heights[a] - heights[b] || a - b);
  const rank = new Int32Array(heights.length);
  order.forEach((cell, i) => (rank[cell] = i));
  const expected = [];
  for (const birth of order) {
    if (neighbors(birth, width, height).some((i) => rank[i] < rank[birth])) continue;
    let death = -1;
    let survivor = -1;
    // Recompute connected cells at each cut until the birth can reach an elder.
    for (let cutoff = rank[birth] + 1; cutoff < heights.length; cutoff++) {
      const cells = connected(birth, width, height, (i) => rank[i] <= cutoff);
      const elder = cells.reduce((best, i) => (rank[i] < rank[best] ? i : best), birth);
      if (elder === birth) continue;
      death = order[cutoff];
      survivor = elder;
      break;
    }
    const spill = death < 0 ? Infinity : heights[death];
    expected.push([birth, death, survivor, heights[birth], spill]);
    if (death < 0) continue;
    const mask = new Uint8Array(heights.length);
    const strict = connected(birth, width, height, (i) => heights[i] < spill);
    const count = basinMask(birth, spill, heights, width, height, mask, new Int32Array(mask.length));
    assert.equal(count, strict.length);
    assert.deepEqual([...mask.keys()].filter((i) => mask[i]), strict.sort((a, b) => a - b));
    totals.strictMasks++;
  }

  const computed = computeH0(heights, width, height);
  const bars = [...computed.bars, ...computed.zeroLength];
  const actual = bars.map((b) => [b.birthCell, b.deathCell, b.mergedInto, b.birth, b.death]);
  const byCell = (a, b) => a[0] - b[0];
  assert.deepEqual(actual.sort(byCell), expected.sort(byCell));
  for (const level of new Set(heights)) {
    const seen = new Set();
    let count = 0;
    for (const i of order) {
      if (heights[i] > level || seen.has(i)) continue;
      for (const c of connected(i, width, height, (j) => heights[j] <= level)) seen.add(c);
      count++;
    }
    assert.equal(count, bars.filter((b) => b.birth <= level && level < b.death).length);
    totals.scalarLevels++;
  }
  totals.records += bars.length;
  totals.grids++;
}

checkGrid([1, 3, 3, 0], 4, 1);
checkGrid([10, 1, 8, 3, 6, 5, 10], 7, 1);
checkGrid([0, 1, 1, 0], 2, 2);
let state = 94271;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 2 ** 32;
}
for (let trial = 0; trial < 120; trial++) {
  const width = 2 + Math.floor(random() * 7);
  const height = 1 + Math.floor(random() * 6);
  const values = Array.from({ length: width * height }, () =>
    trial % 2 ? Math.round(4 * random()) : random() * 100,
  );
  checkGrid(values, width, height);
}
console.log(JSON.stringify(totals));
