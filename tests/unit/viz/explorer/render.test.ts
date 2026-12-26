import { describe, expect, it } from 'vitest';
import { computeH0, Flood, isEssential } from '../../../../src/lib/tda/index.ts';
import {
  basinMask,
  lakeMask,
  traceOutline,
  WaterPainter,
} from '../../../../src/lib/viz/explorer/map.ts';
import {
  identitySlots,
  indexLakes,
  nextDown,
  selectRows,
} from '../../../../src/lib/viz/explorer/model.ts';
import {
  barcodeHit,
  diagramBox,
  diagramHit,
  diagramPoint,
  drawStrip,
  levelToX,
  niceTicks,
  rowPitch,
  stripLayout,
  tickLabel,
  type StripCtx,
  type StripState,
} from '../../../../src/lib/viz/explorer/strip.ts';
import { heights, liveResult, meta } from './helpers.ts';

const res = liveResult();
const index = indexLakes(res.bars);
const W = meta.width;
const H = meta.height;
const n = W * H;

describe('water overlay = engine state', () => {
  it('a pixel is coloured iff its cell is wet, with its lake’s identity colour', () => {
    const slots = identitySlots(index, n);
    const cols = Uint32Array.from({ length: 12 }, (_, k) => 0x1000 + k);
    const neutral = 0xabcdef;
    const painter = new WaterPainter(W, H);
    painter.setColors(cols, neutral);
    const flood = new Flood(heights, W, H, { order: res.order });
    for (const level of [0, 900, 1671.4, 2400, 3500, 1200]) {
      flood.advanceTo(level);
      painter.paint(flood, slots);
      for (let i = 0; i < n; i += 7) {
        const wet = heights[i] <= level;
        const px = painter.pixels[i];
        if (!wet) {
          expect(px).toBe(0);
          continue;
        }
        const s = slots[flood.componentOf(i)];
        expect(px).toBe(s >= 0 ? cols[s] : neutral);
      }
    }
  });
});

describe('outline and basin', () => {
  it('traceOutline length equals a brute-force perimeter count', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 20; t++) {
      const w = 1 + Math.floor(rnd() * 12);
      const h = 1 + Math.floor(rnd() * 12);
      const mask = Uint8Array.from({ length: w * h }, () => (rnd() < 0.5 ? 1 : 0));
      let brute = 0;
      const at = (x: number, y: number) =>
        x < 0 || y < 0 || x >= w || y >= h ? 0 : mask[y * w + x];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!mask[y * w + x]) continue;
          brute += (at(x - 1, y) ? 0 : 1) + (at(x + 1, y) ? 0 : 1);
          brute += (at(x, y - 1) ? 0 : 1) + (at(x, y + 1) ? 0 : 1);
        }
      }
      let segLen = 0;
      const total = traceOutline(mask, w, h, (x0, y0, x1, y1) => {
        expect(x0 === x1 || y0 === y1).toBe(true);
        segLen += Math.abs(x1 - x0) + Math.abs(y1 - y0);
      });
      expect(total).toBe(brute);
      expect(segLen).toBe(brute);
    }
  });

  it('the basin just before the spill equals the live lake just below the death level', () => {
    const flood = new Flood(heights, W, H, { order: res.order });
    const a = new Uint8Array(n);
    const b = new Uint8Array(n);
    const queue = new Int32Array(n);
    for (const bar of index.ranked.slice(0, 15)) {
      flood.advanceTo(nextDown(bar.death));
      const na = lakeMask(flood, bar.birthCell, a);
      const nb = basinMask(bar.birthCell, bar.death, heights, W, H, b, queue);
      expect(nb).toBe(na);
      expect(a).toEqual(b);
    }
  });

  it('excludes every cell at the spill elevation, including earlier cells on its plateau', () => {
    const grid = Float32Array.of(1, 3, 3, 0);
    const { bars, order } = computeH0(grid, 4, 1);
    const bar = bars.find((b) => !isEssential(b))!;
    expect(bar.deathCell).toBe(2);
    const flood = new Flood(grid, 4, 1, { order });
    flood.advanceTo(nextDown(bar.death));
    const live = new Uint8Array(4);
    lakeMask(flood, bar.birthCell, live);
    expect([...live]).toEqual([1, 0, 0, 0]);
    flood.advanceTo(bar.death);
    expect(flood.componentOf(bar.birthCell)).toBe(bar.mergedInto);
    const remembered = new Uint8Array(4);
    basinMask(bar.birthCell, bar.death, grid, 4, 1, remembered, new Int32Array(4));
    expect(remembered).toEqual(live);
  });
});

/** Records the calls the strip makes. */
function recorder() {
  const rects: { x: number; y: number; w: number; h: number; fill: string; alpha: number }[] = [];
  const arcs: {
    x: number;
    y: number;
    r: number;
    color: string;
    kind: 'fill' | 'stroke';
    alpha: number;
  }[] = [];
  const labels: { text: string; x: number; y: number; align: CanvasTextAlign }[] = [];
  let arc: { x: number; y: number; r: number } | null = null;
  const ctx: StripCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    clearRect() {},
    fillRect(x, y, w, h) {
      rects.push({ x, y, w, h, fill: String(ctx.fillStyle), alpha: ctx.globalAlpha });
    },
    strokeRect() {},
    beginPath() {
      arc = null;
    },
    moveTo() {},
    lineTo() {},
    arc(x, y, r) {
      arc = { x, y, r };
    },
    stroke() {
      if (arc)
        arcs.push({
          ...arc,
          color: String(ctx.strokeStyle),
          kind: 'stroke',
          alpha: ctx.globalAlpha,
        });
    },
    fill() {
      if (arc)
        arcs.push({ ...arc, color: String(ctx.fillStyle), kind: 'fill', alpha: ctx.globalAlpha });
    },
    fillText(text, x, y) {
      labels.push({ text, x, y, align: ctx.textAlign });
    },
    setLineDash() {},
  };
  return { ctx, rects, arcs, labels };
}

describe('barcode strip draws the engine bars', () => {
  const rows = selectRows(index, 10, 40, res.rank);
  const fills = rows.map((_, k) => `#00${String(k).padStart(2, '0')}00`);
  const L = stripLayout(480, 272, 2);
  const minH = res.bars.reduce((m, b) => Math.min(m, b.birth), Infinity);
  const maxH = heights[meta.max.cell];
  const state = (level: number, view: 'barcode' | 'diagram'): StripState => ({
    L,
    view,
    rows,
    fills,
    level,
    minH,
    maxH,
    colors: { axis: '#000', text: '#000', level: '#000', highlight: '#000' },
    selected: -1,
    ticks: niceTicks(minH, maxH, 'm'),
    tickText: niceTicks(minH, maxH, 'm').map((v) => tickLabel(v, 'm')),
    levelText: '',
    font: '',
  });

  it('shows each future interval as a solid thin rule, distinct from the progress fill', () => {
    const s = state(minH, 'barcode');
    const { ctx, rects } = recorder();
    drawStrip(ctx, s);
    const future = rects.filter((r) => r.alpha === 1 && r.w > 0);
    expect(future).toHaveLength(rows.length);
    for (const r of future) expect(r).toMatchObject({ fill: s.colors.text, alpha: 1 });
    const complete = recorder();
    drawStrip(complete.ctx, state(maxH, 'barcode'));
    expect(complete.rects.find((r) => r.alpha === 1 && r.fill === fills[0])!.h).toBeGreaterThan(
      future[0].h,
    );
  });

  it('each born row is drawn from birth to min(death, level); ghosts span the whole lifetime', () => {
    const level = 1800;
    const { ctx, rects } = recorder();
    drawStrip(ctx, state(level, 'barcode'));
    rows.forEach((b, k) => {
      const mine = rects.filter((r) => r.fill === fills[k]);
      const ghost = mine.find((r) => r.alpha < 1)!;
      expect(ghost.x).toBeCloseTo(levelToX(b.birth, minH, maxH, L), 6);
      expect(ghost.x + ghost.w).toBeCloseTo(levelToX(b.death, minH, maxH, L), 6);
      const solid = mine.filter((r) => r.alpha === 1);
      if (level < b.birth) {
        expect(solid).toHaveLength(0);
        return;
      }
      expect(solid).toHaveLength(1);
      const end = levelToX(Math.min(b.death, level), minH, maxH, L);
      expect(solid[0].x + solid[0].w).toBeCloseTo(end, 6);
    });
  });

  it.each([1, 2])('paints zero and subpixel lengths exactly at DPR %i', (dpr) => {
    const b = { ...index.ranked[0], birth: 3, death: 3.04 };
    const L = stripLayout(320, 200, dpr);
    for (const level of [3, 3.01, 3.04, 4]) {
      const s = { ...state(level, 'barcode'), minH: 0, maxH: 100, rows: [b], L };
      const { ctx, rects } = recorder();
      drawStrip(ctx, s);
      const [ghost, solid] = rects;
      const widthPerUnit = (L.right - L.left) / 100;
      expect(ghost.w).toBeCloseTo((b.death - b.birth) * widthPerUnit, 12);
      expect(ghost.w).toBeLessThan(1);
      expect(solid.w).toBeCloseTo((Math.min(level, b.death) - b.birth) * widthPerUnit, 12);
    }
  });

  it.each([1, 2])('picks the full interval plus four CSS pixels at either end, DPR %i', (dpr) => {
    const L = stripLayout(375, 272, dpr);
    const s = { ...state(minH, 'barcode'), L };
    const pitch = rowPitch(rows.length, L);
    for (const k of [0, 5, rows.length - 1]) {
      const y = L.top + (k + 0.5) * pitch;
      const x0 = levelToX(rows[k].birth, minH, maxH, L);
      const x1 = levelToX(rows[k].death, minH, maxH, L);
      for (const x of [x0 - 4 * dpr, x0, (x0 + x1) / 2, x1, x1 + 4 * dpr]) {
        expect(barcodeHit(x, y, s)).toBe(k);
      }
      expect(barcodeHit(x0 - 4.1 * dpr, y, s)).toBe(-1);
      if (!isEssential(rows[k])) expect(barcodeHit(x1 + 4.1 * dpr, y, s)).toBe(-1);
    }
    expect(barcodeHit(L.left, L.top - 1, s)).toBe(-1);
    expect(barcodeHit(L.left, L.top + rows.length * pitch, s)).toBe(-1);
  });

  it.each([1, 2])('picks the infinity glyph to the right of the axis at DPR %i', (dpr) => {
    const s = { ...state(minH, 'barcode'), L: stripLayout(340, 240, dpr) };
    const { ctx, labels } = recorder();
    drawStrip(ctx, s);
    const glyph = labels.find((l) => l.text === '∞')!;
    const x = glyph.x + 3.3 * dpr;
    expect(x).toBeGreaterThan(s.L.right + 4 * dpr);
    expect(barcodeHit(x, glyph.y, s)).toBe(rows.indexOf(index.essential!));
    expect(barcodeHit(x + 12 * dpr, glyph.y, s)).toBe(-1);
    expect(barcodeHit(x, glyph.y + 12 * dpr, s)).toBe(-1);
  });

  it('picks the only painted interval at a pixel straddled by dense Colorado rows', () => {
    const dense = selectRows(index, 1, 600, res.rank);
    expect(dense.length).toBe(600);
    const s = {
      ...state(maxH, 'barcode'),
      rows: dense,
      fills: dense.map((_, k) => String(k)),
      L: stripLayout(340, 240, 1),
    };
    const { ctx, rects } = recorder();
    drawStrip(ctx, s);
    const x = 14.5;
    const y = 8.5;
    const ink = rects.filter(
      (r) => r.alpha === 1 && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
    );
    expect(ink.map((r) => dense[Number(r.fill)])).toEqual([index.essential]);
    expect(dense[barcodeHit(x, y, s)]).toBe(index.essential);
  });

  it('prefers exact ink to tolerance, then nearest row centre in overlapping ink', () => {
    const L = { ...stripLayout(340, 240, 1), bottom: 9 }; // two rows, pitch 0.5 px
    const a = { ...index.ranked[0], birth: 0, death: 80 };
    const b = { ...index.ranked[1], birth: 20, death: 90 };
    const s = { ...state(0, 'barcode'), minH: 0, maxH: 100, rows: [a, b], L };
    expect(barcodeHit(levelToX(20, 0, 100, L) - 2, 8.7, s)).toBe(0);
    const x = levelToX(40, 0, 100, L);
    expect(barcodeHit(x, 8.3, s)).toBe(0);
    expect(barcodeHit(x, 8.7, s)).toBe(1);
    expect(barcodeHit(x, 8.5, s)).toBe(1); // exact tie: later paint
  });

  it('diagram: finished lakes sit at (birth, death); the lowest lake on the ∞ line; hits pick them', () => {
    const { ctx, arcs } = recorder();
    const s = state(maxH, 'diagram');
    drawStrip(ctx, s);
    const p = new Float64Array(2);
    for (let k = 0; k < rows.length; k++) {
      diagramPoint(rows[k], rows[k].death, minH, maxH, L, p);
      expect(arcs.some((a) => Math.abs(a.x - p[0]) < 1e-6 && Math.abs(a.y - p[1]) < 1e-6)).toBe(
        true,
      );
      if (!isEssential(rows[k])) {
        const hit = diagramHit(p[0], p[1], 0.5, s);
        expect(rows[hit].death).toBe(rows[k].death);
      }
    }
  });

  it.each([1, 2])(
    'selects live rings and final dots at the reduced-motion starting level, DPR %i',
    (dpr) => {
      const s = { ...state(1602.959, 'diagram'), L: stripLayout(450, 272, dpr) };
      const { ctx, arcs } = recorder();
      drawStrip(ctx, s);
      for (const bar of [index.essential!, index.ranked[5]]) {
        const k = rows.indexOf(bar);
        const points = arcs.filter((arc) => arc.color === fills[k]);
        expect(points).toHaveLength(2);
        const [dot, ring] = points;
        expect(dot.kind).toBe('fill');
        expect(ring.kind).toBe('stroke');
        expect(ring.r).toBeGreaterThan(dot.r);
        expect(dot.alpha).toBe(1);
        expect(ring.alpha).toBe(1);
        expect(dot.y).toBeLessThan(ring.y);
        for (const { x, y } of points) {
          expect(diagramHit(x, y, 10 * dpr, s)).toBe(k);
        }
      }
    },
  );

  it('breaks equal-distance ties in paint order and ignores clicks outside the radius', () => {
    // Different death heights, same birth height: both live rings share a center.
    const bar = index.ranked[5];
    const s = { ...state(bar.birth, 'diagram'), rows: [bar, { ...bar, death: bar.death + 1 }] };
    const { ctx, arcs } = recorder();
    drawStrip(ctx, s);
    const [first, second] = arcs.filter((arc) => arc.kind === 'stroke');
    expect([second.x, second.y]).toEqual([first.x, first.y]);
    expect(diagramHit(first.x, first.y, 10 * L.dpr, s)).toBe(1);
    expect(diagramHit(first.x - 11 * L.dpr, first.y, 10 * L.dpr, s)).toBe(-1);
  });

  it('keeps the essential dot at infinity and its live ring at the highest finite elevation', () => {
    const s = { ...state(maxH, 'diagram'), rows: [index.essential!] };
    const { ctx, arcs } = recorder();
    drawStrip(ctx, s);
    const [x, y, , gap] = diagramBox(L, new Float64Array(4));
    expect(arcs.map(({ kind, x, y }) => [kind, x, y])).toEqual([
      ['fill', x, y],
      ['stroke', x, y + gap],
    ]);
  });

  it.each(['m', 'ft'] as const)(
    'shows both mark meanings and scaled axes on a narrow plot in %s',
    (units) => {
      const s = { ...state(maxH, 'diagram'), L: stripLayout(240, 250, 2) };
      s.ticks = niceTicks(minH, maxH, units);
      s.tickText = s.ticks.map((v) => tickLabel(v, units));
      const { ctx, labels } = recorder();
      drawStrip(ctx, s);
      const texts = labels.map((l) => l.text);
      expect(texts).toEqual(
        expect.arrayContaining([
          '● Final (birth, death)',
          '○ Live (birth, water level)',
          'Death ↑',
          'Birth →',
          '∞',
        ]),
      );
      expect(texts.filter((t) => t.endsWith(units)).length).toBeGreaterThan(2);
      for (const { text, x, y, align } of labels) {
        const width = text.length * 6.6 * s.L.dpr;
        const left = align === 'left' ? x : align === 'center' ? x - width / 2 : x - width;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + width).toBeLessThanOrEqual(s.L.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y + 11 * s.L.dpr).toBeLessThanOrEqual(s.L.h);
      }
    },
  );

  it('niceTicks covers the range in either unit', () => {
    const m = niceTicks(minH, maxH, 'm');
    const ft = niceTicks(minH, maxH, 'ft');
    expect(m.length).toBeGreaterThanOrEqual(3);
    expect(ft.length).toBeGreaterThanOrEqual(3);
    for (const v of [...m, ...ft]) {
      expect(v).toBeGreaterThanOrEqual(minH - 1e-9);
      expect(v).toBeLessThanOrEqual(maxH + 1e-9);
    }
    // Feet ticks are round numbers of feet.
    for (const v of ft) expect(Math.abs(v / 0.3048 - Math.round(v / 0.3048))).toBeLessThan(1e-6);
  });
});
