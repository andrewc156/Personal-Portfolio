export const THEME_STORAGE_KEY = 'theme';
export type Theme = 'light' | 'dark';

/** Set when this document could not persist a choice; storage then no longer speaks for it. */
let unpersisted = false;

const media = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)');

export function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return media().matches ? 'dark' : 'light';
}

function withoutTransitions(change: () => void): void {
  const root = document.documentElement;
  root.setAttribute('data-theme-switching', '');
  change();
  // Commit the new colours with transitions off.
  void getComputedStyle(root).backgroundColor;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.removeAttribute('data-theme-switching')),
  );
}

export function setTheme(theme: Theme): void {
  withoutTransitions(() => {
    document.documentElement.dataset.theme = theme;
  });
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    unpersisted = false;
  } catch {
    unpersisted = true;
  }
  sync();
}

/** The stored preference: null when absent or invalid, undefined when storage is blocked. */
function storedTheme(): Theme | null | undefined {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return undefined;
  }
}

export function adoptStoredTheme(): void {
  const stored = unpersisted ? undefined : storedTheme();
  if (stored === undefined) {
    sync();
    return;
  }
  const root = document.documentElement;
  const shown =
    root.dataset.theme === 'light' || root.dataset.theme === 'dark' ? root.dataset.theme : null;
  if (stored !== shown) {
    withoutTransitions(() => {
      if (stored) root.dataset.theme = stored;
      else delete root.dataset.theme;
    });
  }
  sync();
}

function sync(): void {
  const dark = currentTheme() === 'dark';
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(dark));
  });
}

export function initThemeToggle(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.disabled = false;
    btn.addEventListener('click', () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark'));
  });
  media().addEventListener('change', () => withoutTransitions(sync));
  // Another tab changed the preference (key null = storage cleared).
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) adoptStoredTheme();
  });
  // Storage events can miss frozen or cached documents; re-check when shown again.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) adoptStoredTheme();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') adoptStoredTheme();
  });
  adoptStoredTheme();
}
