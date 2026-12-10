import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { allFiniteBars, computeH0, computeH1Islands } from '../../../src/lib/tda/index.ts';

const dir = 'public/data/colorado/';
const bytes = readFileSync(dir + 'grid.f32');
const heights = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const {width,height} = JSON.parse(readFileSync(dir+'meta.json'));
const python = JSON.parse(execFileSync('pipeline/.venv/bin/python', ['-c', [
  'import json, math, numpy as np',
  'from pipeline.tda_ref import compute_h0, compute_islands',
  'from pathlib import Path',
  "folder = Path('public/data/colorado')",
  "m = json.loads((folder/'meta.json').read_text())",
  "grid = np.fromfile(folder/'grid.f32',dtype='<f4').reshape(m['height'],m['width'])",
  'h = compute_h0(grid,4)',
  'lakes = [[b.birth, None if math.isinf(b.death) else b.death, b.birth_cell,b.death_cell,b.merged_into] for b in h.finite+h.essential]',
  'islands = [[b.birth,b.death,b.peak_cell,b.saddle_cell,b.merged_into] for b in compute_islands(grid,4).bars]',
  'print(json.dumps([lakes,islands]))',
].join('\n')], {encoding:'utf8'}));
const h = computeH0(heights,width,height);
const lakes = [...allFiniteBars(h),...h.bars.filter(b=>b.death===Infinity)]
  .map(b=>[b.birth,b.death===Infinity?null:b.death,b.birthCell,b.deathCell,b.mergedInto]);
const islands = computeH1Islands(heights,width,height);
const order = i => -islands.rank[i.saddleCell]*heights.length-islands.rank[i.peakCell];
const islandRecords = [...islands.bars,...islands.zeroLength].sort((a,b)=>order(a)-order(b))
  .map(b=>[b.birth,b.death,b.peakCell,b.saddleCell,b.mergedInto]);
assert.deepEqual(lakes,python[0]);
assert.deepEqual(islandRecords,python[1]);
console.log(JSON.stringify({h0:lakes.length,islands:islandRecords.length,fieldsPerRecord:5,identicalInSweepOrder:true}));
