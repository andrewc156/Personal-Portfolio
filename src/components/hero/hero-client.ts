import { syncSliderOutput } from '../site/settings';
import { normalizeSeed, optionalSeed, randomSeed } from '../../lib/viz/common/rng';
import type { PaletteName } from '../../lib/viz/common/palettes';
import {
  HERO_DEFAULTS,
  HeroController,
  type HeroSettings,
  type HeroUiState,
} from '../../lib/viz/hero/controller';
import type { BarcodeView } from '../../lib/viz/hero/barcode';
import type { Pacing } from '../../lib/viz/hero/model';
import type { ColorBy } from '../../lib/viz/hero/render-map';
import { terrainHelp } from '../../lib/viz/hero/text';
import { heroHref } from '../../lib/viz/hero/url';

declare global {
  interface HTMLElement {
    __hero?: HeroController;
  }
}

function replaceHeroUrl(seed?: number): void {
  try {
    const href = heroHref(location.href, seed);
    if (href !== location.href) history.replaceState(history.state, '', href);
  } catch {
    // The animation also works in contexts that restrict history.
  }
}

function byId<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function readForm(seed: number): HeroSettings {
  const num = (id: string, fallback: number) => {
    const el = byId<HTMLInputElement>(id);
    const v = el ? Number(el.value) : NaN;
    return Number.isFinite(v) ? v : fallback;
  };
  const str = (id: string, fallback: string) => byId<HTMLSelectElement>(id)?.value ?? fallback;
  const bool = (id: string, fallback: boolean) => byId<HTMLInputElement>(id)?.checked ?? fallback;
  const D = HERO_DEFAULTS;
  return {
    seed,
    scale: num('hero-scale', D.scale),
    roughness: num('hero-roughness', D.roughness),
    speed: num('hero-speed', D.speed),
    pacing: str('hero-pacing', D.pacing) as Pacing,
    loop: bool('hero-loop', D.loop),
    showBarcode: bool('hero-show-barcode', D.showBarcode),
    minPersistence: num('hero-min-persistence', D.minPersistence),
    maxBars: num('hero-max-bars', D.maxBars),
    view: str('hero-view', D.view) as BarcodeView,
    palette: str('hero-palette', D.palette) as PaletteName,
    colorBy: str('hero-color-by', D.colorBy) as ColorBy,
    shoreline: bool('hero-shoreline', D.shoreline),
  };
}

function init(): void {
  const root = document.querySelector<HTMLElement>('[data-hero]');
  if (!root) return;
  const map = root.querySelector<HTMLCanvasElement>('[data-hero-map]');
  const strip = root.querySelector<HTMLCanvasElement>('[data-hero-strip]');
  const stripBox = root.querySelector<HTMLElement>('[data-hero-strip-box]');
  const readout = root.querySelector<HTMLElement>('[data-hero-readout]');
  const summary = root.querySelector<HTMLElement>('[data-hero-summary]');
  const caption = document.querySelector<HTMLElement>('[data-hero-caption]');
  const form = document.querySelector<HTMLFormElement>('[data-hero-settings]');
  const panel = document.getElementById('settings-panel');
  const seedInput = byId<HTMLInputElement>('hero-seed');
  const levelInput = byId<HTMLInputElement>('hero-level');
  if (
    !map ||
    !strip ||
    !stripBox ||
    !readout ||
    !summary ||
    !caption ||
    !form ||
    !panel ||
    !seedInput ||
    !levelInput
  )
    return;

  const selectHint = document.querySelector<HTMLElement>('[data-hero-select]');
  const params = new URLSearchParams(location.search);
  const seed = optionalSeed(params.get('seed')) ?? randomSeed();
  if (params.has('mode')) replaceHeroUrl();
  seedInput.value = String(seed);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const islandsCopy = form.querySelector<HTMLElement>('[data-hero-islands-copy]');
  const settings = readForm(seed);
  stripBox.hidden = !settings.showBarcode;
  const showCaption = ({ showBarcode, view }: HeroSettings) => {
    const help = terrainHelp(view, showBarcode);
    if (caption.textContent !== help.caption) caption.textContent = help.caption;
    if (selectHint && selectHint.textContent !== help.select) selectHint.textContent = help.select;
    if (view === 'islands' && islandsCopy && islandsCopy.textContent !== help.caption) {
      islandsCopy.textContent = help.caption;
    }
  };
  let hero: HeroController;
  try {
    hero = new HeroController(
      { root, map, strip, stripBox, readout, summary, islandsCopy },
      settings,
      { reducedMotion: motion.matches },
    );
  } catch {
    root.dataset.heroUnavailable = '';
    readout.textContent = 'A still picture. The interactive canvas is unavailable.';
    return;
  }

  showCaption(settings);
  root.setAttribute('aria-describedby', 'hero-keys');
  root.setAttribute(
    'aria-keyshortcuts',
    'Space ArrowLeft ArrowRight ArrowUp ArrowDown Home End Escape N',
  );
  map.removeAttribute('aria-hidden');
  strip.removeAttribute('aria-hidden');
  root.querySelector('.hero__fallback')?.setAttribute('aria-hidden', 'true');
  root.tabIndex = 0;
  root.__hero = hero;

  const { signal } = hero;
  const playButtons = document.querySelectorAll<HTMLButtonElement>('[data-hero-play]');
  for (const button of playButtons) {
    button.disabled = false;
    button.addEventListener('click', () => hero.togglePlay(), { signal });
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hero-new]')) {
    button.disabled = false;
    button.addEventListener('click', () => hero.newTerrain(), { signal });
  }

  let urlSeed = seed;
  let editingSeed = false;
  const sync = (s: HeroUiState) => {
    if (s.seed !== urlSeed) {
      urlSeed = s.seed;
      replaceHeroUrl(s.seed);
    }
    const label = s.playing ? 'Pause' : 'Play';
    for (const button of playButtons) if (button.textContent !== label) button.textContent = label;
    if (!editingSeed && seedInput.value !== String(s.seed)) {
      seedInput.value = String(s.seed);
    }
    if (!panel.hidden && !levelInput.matches(':active')) {
      const value = String(Math.round(s.progress * 200) / 2);
      if (levelInput.value !== value) {
        levelInput.value = value;
        syncSliderOutput(levelInput);
      }
    }
  };
  const syncNow = () =>
    sync({ playing: hero.playing, progress: hero.progress, seed: hero.settings.seed });
  hero.onUi = sync;
  panel.addEventListener('settings:toggle', syncNow, { signal });
  window.addEventListener(
    'popstate',
    () => {
      const params = new URLSearchParams(location.search);
      const restored = optionalSeed(params.get('seed')) ?? seed;
      if (restored === hero.settings.seed) return;
      editingSeed = false;
      urlSeed = restored;
      hero.newTerrain(restored);
    },
    { signal },
  );
  motion.addEventListener(
    'change',
    (event) => {
      if (event.matches) hero.setPlaying(false);
    },
    { signal },
  );

  const updateSettings = () => {
    hero.update(readForm(hero.settings.seed));
    showCaption(hero.settings);
  };
  form.addEventListener('submit', (event) => event.preventDefault(), { signal });
  form.addEventListener(
    'input',
    (event) => {
      if (event.target === seedInput) editingSeed = true;
      else if (event.target === levelInput) hero.scrubTo(levelInput.valueAsNumber / 100);
      else updateSettings();
    },
    { signal },
  );
  seedInput.addEventListener(
    'change',
    () => {
      editingSeed = false;
      hero.newTerrain(normalizeSeed(seedInput.value));
    },
    { signal },
  );
  seedInput.addEventListener(
    'blur',
    () => {
      editingSeed = false;
      syncNow();
    },
    { signal },
  );
  form.addEventListener(
    'reset',
    () => {
      setTimeout(() => {
        if (signal.aborted) return;
        editingSeed = false;
        updateSettings();
        syncNow();
      }, 0);
    },
    { signal },
  );
  syncNow();
  root.dataset.heroReady = '';
  document.dispatchEvent(new Event('hero:ready'));
}

init();
