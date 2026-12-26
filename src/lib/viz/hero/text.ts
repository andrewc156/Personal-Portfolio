import type { Bar, IslandBar } from '../../tda/index.ts';
import { isEssential, persistence } from '../../tda/index.ts';
import type { BarcodeView } from './barcode.ts';

/** Text for the hero's readout line and its screen-reader summary. Copy stays within spec §6.6. */

/** U+00A0 between a number and its unit, so "17 m" never wraps between the two. */
export const NBSP = '\u00a0';

const metreCache: string[] = [];

/** "412 m" (no-break space), cached by whole metre so frames don't build new strings. */
export function metres(v: number): string {
  const r = Math.round(v);
  if (r >= 0 && r <= 5000) return (metreCache[r] ??= `${r}${NBSP}m`);
  return `${r}${NBSP}m`;
}

export function lakesText(n: number): string {
  return n === 1 ? '1 lake' : `${n} lakes`;
}

const lakes =
  'Water rises over a random landscape. Lakes form in the valleys, and when two meet, the older one carries on.';
const islands =
  'An island appears when rising water cuts a hill off from land connected to the edge of the grid. A new island can also form when water splits an existing island in two. An island disappears when its last dry cell goes underwater.';

const chartHelp = {
  barcode: {
    caption: `${lakes} The barcode gives each lake a bar from the level where it forms to the level where it merges.`,
    select: 'Select a lake bar',
  },
  diagram: {
    caption:
      'Each dot in the persistence diagram marks a lake. Read across for the level where it forms and up for the level where it merges. A hollow ring tracks the water level until the merger. The lowest lake never merges into another lake, so its dot stays on the infinity line.',
    select: 'Select a dot',
  },
  islands: {
    caption: `${islands} Each bar spans the water levels where one island appears and disappears.`,
    select: 'Select an island bar',
  },
};

export function terrainHelp(view: BarcodeView, showBarcode: boolean) {
  if (showBarcode) return chartHelp[view];
  return view === 'islands'
    ? { caption: islands, select: 'Select an island' }
    : { caption: lakes, select: 'Select a lake' };
}

/** Accessible name of the barcode strip canvas for the current view. */
export function stripLabel(view: BarcodeView): string {
  if (view === 'islands') return 'Islands barcode';
  return view === 'diagram'
    ? 'Persistence diagram: each dot marks birth across and death up. Its vertical height above the diagonal is persistence for a finite lake. A hollow ring tracks the current level while that lake is alive. The lowest lake never dies and its dot stays on the infinity line.'
    : "Barcode: one bar per lake, from the water level where it is born to the level where it spills into an older lake. The lowest lake's bar never ends.";
}

/** Default readout: level and lake count. */
export function levelReadout(level: number, alive: number): string {
  return `Level ${metres(level)} · ${lakesText(alive)}`;
}

export function islandLevelReadout(level: number, alive: number): string {
  return `Level ${metres(level)} · ${alive === 1 ? '1 island' : `${alive} islands`}`;
}

export function islandBarReadout(bar: IslandBar): string {
  return `Island · appears at ${metres(bar.birth)} · goes underwater at ${metres(bar.death)}`;
}

/** Readout for a map cell under the pointer. `label` 0 = dry land. */
export function cellReadout(height: number, label: number): string {
  return label > 0
    ? `Height ${metres(height)} · Lake ${label}`
    : `Height ${metres(height)} · dry land`;
}

/** Readout for a highlighted bar. */
export function barReadout(bar: Bar, label: number, intoLabel: number): string {
  if (isEssential(bar)) {
    return `Lake ${label} · born ${metres(bar.birth)} · never dies (the lowest lake)`;
  }
  return `Lake ${label} · born ${metres(bar.birth)} · spills into Lake ${intoLabel} at ${metres(
    bar.death,
  )} · persistence ${metres(persistence(bar))}`;
}

export interface SummaryInput {
  playing: boolean;
  progress: number;
  level: number;
  alive: number;
  /** Bars currently drawn (born at this level) and in total. */
  shown: number;
  rows: number;
  /** Longest finite bar among the rows, with its lake number. */
  longest: { bar: Bar; label: number } | null;
  seed: number;
  /** Which chart is visible; omitted means the barcode. `null` = the chart is hidden. */
  view?: 'barcode' | 'diagram' | null;
  /** The explicitly selected bar, if any (appended as one short sentence). */
  selected?: string | null;
}

function summaryStart(s: Pick<SummaryInput, 'playing' | 'seed' | 'level' | 'progress'>): string {
  const pct = Math.round(s.progress * 200) / 2;
  return `${s.playing ? 'Playing' : 'Paused'}. Terrain ${s.seed}. Water level ${metres(s.level)}, ${pct}% through playback.`;
}

export function islandsSummaryText(
  s: Omit<SummaryInput, 'longest' | 'view'> & { chart?: boolean },
): string {
  const count = s.alive === 1 ? '1 island is' : `${s.alive} islands are`;
  const chart =
    s.chart === false ? '' : ` The islands barcode shows ${s.shown} of ${s.rows} bars so far.`;
  const sel = s.selected ? ` ${s.selected}` : '';
  return `${summaryStart(s)} ${count} present.${chart}${sel}`;
}

/**
 * Screen-reader summary, refreshed on pause, scrub, new terrain, explicit selection and a few
 * coarse milestones during playback (not every frame).
 */
export function summaryText(s: SummaryInput): string {
  const parts = [
    summaryStart(s),
    `${s.alive === 1 ? '1 lake is' : `${s.alive} lakes are`} present.`,
  ];
  const view = s.view === undefined ? 'barcode' : s.view;
  if (view === 'diagram') {
    parts.push(`The persistence diagram shows ${s.shown} of ${s.rows} points so far.`);
  } else if (view === 'barcode') {
    parts.push(`The barcode shows ${s.shown} of ${s.rows} bars so far.`);
  }
  if (s.longest && view !== null) {
    const lead =
      view === 'diagram'
        ? 'The merged lake with the greatest persistence shown is'
        : 'The longest completed bar shown is';
    parts.push(
      `${lead} Lake ${s.longest.label}, persistence ${metres(persistence(s.longest.bar))}.`,
    );
  }
  if (s.selected) parts.push(s.selected);
  return parts.join(' ');
}

/** Live-region text for an explicitly selected lake bar (keyboard, click or tap). */
export function selectedLakeText(bar: Bar, label: number, intoLabel: number): string {
  if (isEssential(bar)) {
    return `Selected Lake ${label}: born at ${metres(bar.birth)}, never dies. It is the lowest lake.`;
  }
  return `Selected Lake ${label}: born at ${metres(bar.birth)}, spills into Lake ${intoLabel} at ${metres(
    bar.death,
  )}, persistence ${metres(persistence(bar))}.`;
}

/** Live-region text for an explicitly selected island bar. */
export function selectedIslandText(bar: IslandBar): string {
  return `Selected island: appears at ${metres(bar.birth)}, goes underwater at ${metres(bar.death)}.`;
}
