import type { Bar } from '../../tda/index.ts';
import { isAlive, type StripView, type Units } from './model.ts';
import { fmt, M_PER_FT, NBSP } from './text.ts';

/**
 * The explorer's barcode strip and persistence diagram. Geometry and hit testing are pure; the
 * draw functions take any object with the 2-D canvas methods they use, so tests can record what
 * is drawn. Coordinates are device pixels. Each row is an engine Bar object, drawn from birth to
 * min(death, level); a thin rule marks the full selectable lifetime.
 */

export interface StripLayout {
  w: number;
  h: number;
  dpr: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface StripCtx {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
  stroke(): void;
  fill(): void;
  fillText(text: string, x: number, y: number): void;
  setLineDash(segments: number[]): void;
}

export interface StripColors {
  axis: string;
  text: string;
  level: string;
  highlight: string;
}

export interface StripState {
  L: StripLayout;
  view: StripView;
  rows: readonly Bar[];
  fills: readonly string[];
  level: number;
  minH: number;
  maxH: number;
  colors: StripColors;
  /** Selected row index, or −1. */
  selected: number;
  ticks: readonly number[];
  tickText: readonly string[];
  levelText: string;
  font: string;
}

const PAD = { left: 10, right: 16, top: 8, bottom: 22 } as const;
const MAX_PITCH = 10;
/** Width for the diagram key when it sits beside the axes (CSS px). */
const DIAGRAM_KEY_WIDTH = 180;
const GHOST_ALPHA = 0.22;
const INFINITY_INSET = 3;
const FONT_SIZE = 11;
const CHAR_WIDTH = 0.6 * FONT_SIZE;
const NO_DASH: number[] = [];
const DASH: number[] = [4, 3];

export function stripFont(dpr: number): string {
  return `${FONT_SIZE * dpr}px "IBM Plex Mono", ui-monospace, monospace`;
}

export function stripLayout(cssW: number, cssH: number, dpr: number): StripLayout {
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  return {
    w,
    h,
    dpr,
    left: PAD.left * dpr,
    right: w - PAD.right * dpr,
    top: PAD.top * dpr,
    bottom: h - PAD.bottom * dpr,
  };
}

export function levelToX(level: number, minH: number, maxH: number, L: StripLayout): number {
  const span = maxH - minH || 1;
  const t = (Math.min(maxH, Math.max(minH, level)) - minH) / span;
  return L.left + t * (L.right - L.left);
}

export function rowPitch(nRows: number, L: StripLayout): number {
  return Math.min((L.bottom - L.top) / Math.max(1, nRows), MAX_PITCH * L.dpr);
}

/** The paint stays at least one CSS pixel thick even when several rows share that pixel. */
function barThickness(pitch: number, dpr: number): number {
  return Math.max(dpr, pitch * 0.66);
}

export function rowAtY(y: number, nRows: number, L: StripLayout): number {
  if (nRows === 0) return -1;
  const k = Math.floor((y - L.top) / rowPitch(nRows, L));
  return k >= 0 && k < nRows ? k : -1;
}

/** "Nice" axis ticks (values in metres) for [minH, maxH] shown in `units`. */
export function niceTicks(minH: number, maxH: number, units: Units, target = 5): number[] {
  const f = units === 'ft' ? 1 / M_PER_FT : 1;
  const lo = minH * f;
  const hi = maxH * f;
  const raw = (hi - lo) / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v / f);
  return out;
}

export function tickLabel(m: number, units: Units): string {
  const v = units === 'ft' ? m / M_PER_FT : m;
  return `${fmt(Math.round(v), 0)}${NBSP}${units}`;
}

// ---- barcode ---------------------------------------------------------------------------------

export function drawStrip(ctx: StripCtx, s: StripState): void {
  if (s.view === 'diagram') drawDiagram(ctx, s);
  else drawBarcode(ctx, s);
}

export function drawBarcode(ctx: StripCtx, s: StripState): void {
  const { L, rows, fills, level, minH, maxH, colors } = s;
  ctx.clearRect(0, 0, L.w, L.h);
  ctx.globalAlpha = 1;
  drawAxis(ctx, s);
  const pitch = rowPitch(rows.length, L);
  const thick = barThickness(pitch, L.dpr);
  for (let k = 0; k < rows.length; k++) {
    const b = rows[k];
    const y = L.top + k * pitch + (pitch - thick) / 2;
    const x0 = levelToX(b.birth, minH, maxH, L);
    const xEnd = Number.isFinite(b.death) ? levelToX(b.death, minH, maxH, L) : L.right;
    ctx.fillStyle = fills[k];
    ctx.globalAlpha = GHOST_ALPHA;
    ctx.fillRect(x0, y, xEnd - x0, thick);
    ctx.globalAlpha = 1;
    const x1 = levelToX(Math.max(b.birth, Math.min(b.death, level)), minH, maxH, L);
    if (level >= b.birth) ctx.fillRect(x0, y, x1 - x0, thick);
    if (x1 < xEnd) {
      const rule = Math.min(thick, 2 * L.dpr);
      ctx.fillStyle = colors.text;
      ctx.fillRect(x1, y + (thick - rule) / 2, xEnd - x1, rule);
    }
    if (k === s.selected) {
      ctx.strokeStyle = colors.highlight;
      ctx.lineWidth = 1.5 * L.dpr;
      ctx.strokeRect(x0 - 1.5 * L.dpr, y - 1.5 * L.dpr, xEnd - x0 + 3 * L.dpr, thick + 3 * L.dpr);
    }
    if (!Number.isFinite(b.death)) {
      ctx.fillStyle = colors.text;
      ctx.font = s.font;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('∞', L.right + INFINITY_INSET * L.dpr, y + thick / 2);
    }
  }
  const xl = levelToX(level, minH, maxH, L);
  ctx.strokeStyle = colors.level;
  ctx.lineWidth = 1.5 * L.dpr;
  ctx.setLineDash(NO_DASH);
  ctx.beginPath();
  ctx.moveTo(xl, L.top - 4 * L.dpr);
  ctx.lineTo(xl, L.bottom);
  ctx.stroke();
}

function drawAxis(ctx: StripCtx, s: StripState): void {
  const { L, colors, minH, maxH } = s;
  ctx.strokeStyle = colors.axis;
  ctx.lineWidth = L.dpr;
  ctx.setLineDash(NO_DASH);
  ctx.beginPath();
  ctx.moveTo(L.left, L.bottom + 0.5 * L.dpr);
  ctx.lineTo(L.right, L.bottom + 0.5 * L.dpr);
  ctx.stroke();
  ctx.fillStyle = colors.text;
  ctx.font = s.font;
  ctx.textBaseline = 'top';
  const xl = levelToX(s.level, minH, maxH, L);
  // Monospace labels: width ≈ 0.6 em per character, so no text measuring per frame.
  const charW = CHAR_WIDTH * L.dpr;
  const lw = s.levelText.length * charW;
  const la = xl > L.right - lw / 2 ? 'right' : xl < L.left + lw / 2 ? 'left' : 'center';
  const l0 = la === 'left' ? xl : la === 'right' ? xl - lw : xl - lw / 2;
  const pad = 8 * L.dpr;
  let previousRight = -Infinity;
  for (let t = 0; t < s.ticks.length; t++) {
    const x = levelToX(s.ticks[t], minH, maxH, L);
    ctx.beginPath();
    ctx.moveTo(x, L.bottom);
    ctx.lineTo(x, L.bottom + 3 * L.dpr);
    ctx.stroke();
    const tw = s.tickText[t].length * charW;
    const ta = x > L.right - tw / 2 ? 'right' : x < L.left + tw / 2 ? 'left' : 'center';
    const t0 = ta === 'left' ? x : ta === 'right' ? x - tw : x - tw / 2;
    if (t0 < previousRight + pad || (t0 < l0 + lw + pad && l0 < t0 + tw + pad)) continue;
    previousRight = t0 + tw;
    ctx.textAlign = ta;
    ctx.fillText(s.tickText[t], x, L.bottom + 5 * L.dpr);
  }
  ctx.textAlign = la;
  ctx.fillStyle = colors.level;
  ctx.fillText(s.levelText, xl, L.bottom + 5 * L.dpr);
}

/**
 * Hit the complete painted interval or the essential bar’s infinity glyph. At high row counts
 * the ink can extend into a neighbouring lane. Prefer ink under the pointer, then the nearest
 * edge within the tolerance. In overlapping ink choose the nearer centre, then the later row.
 */
export function barcodeHit(x: number, y: number, s: StripState): number {
  const { L, rows, minH, maxH } = s;
  const pitch = rowPitch(rows.length, L);
  const halfInk = barThickness(pitch, L.dpr) / 2;
  const halfLane = Math.max(halfInk, pitch / 2);
  const tolerance = 4 * L.dpr;
  let best = -1;
  let bestDistance = Infinity;
  let bestCenter = Infinity;
  for (let k = 0; k < rows.length; k++) {
    const bar = rows[k];
    const dy = Math.abs(y - (L.top + (k + 0.5) * pitch));
    let distance = Infinity;
    if (dy <= halfLane) {
      const start = levelToX(bar.birth, minH, maxH, L);
      const end = levelToX(bar.death, minH, maxH, L);
      if (x >= start - tolerance && x <= end + tolerance) {
        const dx = Math.max(0, start - x, x - end);
        distance = dx * dx + Math.max(0, dy - halfInk) ** 2;
      }
    }
    if (!Number.isFinite(bar.death) && dy <= (FONT_SIZE * L.dpr) / 2) {
      const left = L.right + INFINITY_INSET * L.dpr;
      const right = left + CHAR_WIDTH * L.dpr;
      if (x >= left - tolerance && x <= right + tolerance) {
        const dx = Math.max(0, left - x, x - right);
        distance = Math.min(distance, dx * dx);
      }
    }
    if (distance === Infinity) continue;
    if (distance < bestDistance || (distance === bestDistance && dy <= bestCenter)) {
      best = k;
      bestDistance = distance;
      bestCenter = dy;
    }
  }
  return best;
}

// ---- persistence diagram ---------------------------------------------------------------------

/** Square plot box [x0, y0, size] in device px, plus the ∞-line offset. */
export function diagramBox(L: StripLayout, out: Float64Array): Float64Array {
  const d = L.dpr;
  // Reserve space for the key, both axes and a separate infinity line at every width.
  const sideKey = L.w >= 460 * d;
  const left = L.left + 58 * d;
  const right = sideKey ? L.right - DIAGRAM_KEY_WIDTH * d : L.right;
  const y = L.top + (sideKey ? 18 : 53) * d;
  const infinityGap = 13 * d;
  const size = Math.max(infinityGap + 1, Math.min(L.bottom - 18 * d - y, right - left));
  out[0] = left + Math.max(0, (right - left - size) / 2);
  out[1] = y;
  out[2] = size;
  out[3] = infinityGap;
  return out;
}

const box = new Float64Array(4);

/** Project a bar's birth and the supplied elevation, with a separate line for ∞. */
export function diagramPoint(
  bar: Bar,
  y: number,
  minH: number,
  maxH: number,
  L: StripLayout,
  out: Float64Array,
): Float64Array {
  diagramBox(L, box);
  const axis = box[2] - box[3];
  const span = maxH - minH || 1;
  out[0] = box[0] + ((bar.birth - minH) / span) * axis;
  out[1] = Number.isFinite(y)
    ? box[1] + box[3] + (1 - (Math.min(maxH, y) - minH) / span) * axis
    : box[1];
  return out;
}

const pt = new Float64Array(2);

/** A hollow ring tracks the finite water level, including for the essential lake. */
function liveDiagramPoint(bar: Bar, s: StripState, out: Float64Array): boolean {
  if (!isAlive(bar, s.level)) return false;
  diagramPoint(bar, s.level, s.minH, s.maxH, s.L, out);
  return true;
}

export function drawDiagram(ctx: StripCtx, s: StripState): void {
  const { L, rows, fills, level, minH, maxH, colors } = s;
  ctx.clearRect(0, 0, L.w, L.h);
  ctx.globalAlpha = 1;
  diagramBox(L, box);
  const [bx, by, size, inf] = box;
  ctx.strokeStyle = colors.axis;
  ctx.lineWidth = L.dpr;
  ctx.setLineDash(NO_DASH);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx, by + size);
  ctx.lineTo(bx + size - inf, by + size);
  ctx.stroke();
  ctx.beginPath(); // diagonal: death = birth
  ctx.moveTo(bx, by + size);
  ctx.lineTo(bx + size - inf, by + inf);
  ctx.stroke();
  ctx.setLineDash(DASH);
  ctx.beginPath(); // ∞ line
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + size - inf, by);
  ctx.stroke();
  const span = maxH - minH || 1;
  const yl = by + inf + (1 - (Math.min(maxH, Math.max(minH, level)) - minH) / span) * (size - inf);
  ctx.strokeStyle = colors.level;
  ctx.beginPath();
  ctx.moveTo(bx, yl);
  ctx.lineTo(bx + size - inf, yl);
  ctx.stroke();
  ctx.setLineDash(NO_DASH);
  ctx.fillStyle = colors.text;
  ctx.font = s.font;
  const d = L.dpr;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const sideKey = L.w >= 460 * d;
  const keyX = sideKey ? bx + size + 4 * d : L.left;
  ctx.fillText('● Final (birth, death)', keyX, L.top);
  ctx.fillText('○ Live (birth, water level)', keyX, L.top + 15 * d);
  ctx.fillText('Death ↑', bx - 58 * d, by - 16 * d);
  const levelX = sideKey ? keyX : bx;
  const levelY = sideKey ? L.top + 35 * d : by - 16 * d;
  ctx.setLineDash(DASH);
  ctx.strokeStyle = colors.level;
  ctx.beginPath();
  ctx.moveTo(levelX, levelY + 5 * d);
  ctx.lineTo(levelX + 14 * d, levelY + 5 * d);
  ctx.stroke();
  ctx.setLineDash(NO_DASH);
  ctx.fillStyle = colors.level;
  ctx.fillText(s.levelText, levelX + 18 * d, levelY);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('∞', bx - 6 * d, by);

  let previousRight = -Infinity;
  let previousY = Infinity;
  for (let k = 0; k < s.ticks.length; k++) {
    const offset = ((s.ticks[k] - minH) / span) * (size - inf);
    const x = bx + offset;
    const y = by + size - offset;
    const text = s.tickText[k];
    ctx.beginPath();
    ctx.moveTo(bx - 3 * d, y);
    ctx.lineTo(bx, y);
    ctx.moveTo(x, by + size);
    ctx.lineTo(x, by + size + 3 * d);
    ctx.strokeStyle = colors.axis;
    ctx.stroke();
    if (previousY - y >= 14 * d) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx - 6 * d, y);
      previousY = y;
    }
    const width = text.length * CHAR_WIDTH * d;
    const left = Math.min(L.w - width - 2 * d, x - width / 2);
    if (left >= previousRight + 5 * d) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(text, left, by + size + 5 * d);
      previousRight = left + width;
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Birth →', bx + (size - inf) / 2, by + size + 20 * d);

  const dot = 2.8 * d;
  for (let k = 0; k < rows.length; k++) {
    const b = rows[k];
    diagramPoint(b, b.death, minH, maxH, L, pt);
    const fx = pt[0];
    const fy = pt[1];
    ctx.fillStyle = fills[k];
    ctx.beginPath();
    ctx.arc(fx, fy, dot, 0, Math.PI * 2);
    ctx.fill();
    if (liveDiagramPoint(b, s, pt)) {
      ctx.strokeStyle = fills[k];
      ctx.lineWidth = 1.5 * d;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 4.5 * d, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (k === s.selected) {
      ctx.strokeStyle = colors.highlight;
      ctx.lineWidth = 1.5 * d;
      ctx.strokeRect(fx - 6 * d, fy - 6 * d, 12 * d, 12 * d);
    }
  }
}

/** Pick the nearest final dot or live ring within the device-pixel radius.
 * Equal distances favor the row painted last.
 */
export function diagramHit(x: number, y: number, radius: number, s: StripState): number {
  let best = -1;
  let bestD = radius * radius;
  for (let k = 0; k < s.rows.length; k++) {
    const bar = s.rows[k];
    diagramPoint(bar, bar.death, s.minH, s.maxH, s.L, pt);
    let d = (pt[0] - x) ** 2 + (pt[1] - y) ** 2;
    if (liveDiagramPoint(bar, s, pt)) {
      d = Math.min(d, (pt[0] - x) ** 2 + (pt[1] - y) ** 2);
    }
    if (d <= bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}
