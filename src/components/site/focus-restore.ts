const RESTORE_MARK = 'data-focus-restore';

function inView(el: Element): boolean {
  const rects = el.getClientRects();
  if (rects.length === 0) return false;
  const r = el.getBoundingClientRect();
  const h = window.innerHeight || document.documentElement.clientHeight;
  const w = window.innerWidth || document.documentElement.clientWidth;
  return r.bottom > 0 && r.top < h && r.right > 0 && r.left < w;
}

function focusQuietly(el: HTMLElement): void {
  const temporaryTabIndex = !el.hasAttribute('tabindex') && el.tabIndex < 0;
  if (temporaryTabIndex) el.tabIndex = -1;
  el.focus({ preventScroll: true });
  if (!temporaryTabIndex) return;

  el.removeAttribute('tabindex');
  if (el !== document.body && document.activeElement === el) {
    el.setAttribute(RESTORE_MARK, '');
    el.addEventListener('blur', () => el.removeAttribute(RESTORE_MARK), { once: true });
  }
}

function fragmentTarget(hash: string): HTMLElement | null {
  const raw = hash.slice(1);
  if (!raw) return null;
  try {
    return document.getElementById(decodeURIComponent(raw));
  } catch {
    return document.getElementById(raw);
  }
}

function sectionAtTop(): HTMLElement | null {
  const x = Math.round((window.innerWidth || 0) / 2);
  const hit = document.elementFromPoint(x, 1);
  return hit?.closest<HTMLElement>('section[id], section, article, main, header, footer') ?? null;
}

function focusAtRoot(): boolean {
  return (
    document.activeElement === document.body || document.activeElement === document.documentElement
  );
}

function reconcileFocus(fragmentChanged: boolean): void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return;
  if (focusAtRoot() ? !fragmentChanged : inView(active)) return;

  const target = fragmentTarget(location.hash);
  if (target && inView(target)) {
    focusQuietly(target);
    return;
  }
  if (window.scrollY <= 1) {
    focusQuietly(document.body);
    return;
  }
  focusQuietly(sectionAtTop() ?? document.body);
}

const SETTLE_CAP_MS = 1000;
const STABLE_FRAMES = 3;

let settleRun = 0;

function whenScrollSettles(restore: () => void, tabStart?: HTMLElement): void {
  const run = ++settleRun;
  const initialFocus = document.activeElement;
  const initialY = window.scrollY;
  let polling = false;
  let expired = false;
  let lastY = initialY;
  let stableFrames = 0;

  const checkPosition = (): void => {
    if (run !== settleRun) return;
    const y = window.scrollY;
    if (y !== lastY) {
      if (expired) return;
      lastY = y;
      stableFrames = 0;
    } else {
      stableFrames++;
    }
    if (stableFrames >= STABLE_FRAMES) {
      polling = false;
      if (y !== initialY) tabStart = undefined;
      restore();
      return;
    }
    requestAnimationFrame(checkPosition);
  };
  const restart = (event?: Event): void => {
    if (run !== settleRun) return;
    if (tabStart && event instanceof KeyboardEvent && event.key === 'Tab') {
      if (document.activeElement === initialFocus) focusQuietly(tabStart);
      tabStart = undefined;
    }
    lastY = window.scrollY;
    stableFrames = 0;
    if (polling) return;
    polling = true;
    requestAnimationFrame(checkPosition);
  };

  const input = { capture: true, passive: true };
  window.addEventListener('keydown', restart, input);
  window.addEventListener('wheel', restart, input);
  window.addEventListener('scroll', restart, { passive: true });
  window.setTimeout(() => {
    expired = true;
    window.removeEventListener('keydown', restart, input);
    window.removeEventListener('wheel', restart, input);
    window.removeEventListener('scroll', restart);
  }, SETTLE_CAP_MS);
  restart();
}

export function initFocusRestore(): void {
  let previousHash = location.hash;
  let linkHref: string | undefined;
  const onInput = (event: Event) => {
    linkHref = undefined;
    if (event.type === 'pointerdown' || event.type === 'click') settleRun++;
  };
  for (const event of ['keydown', 'pointerdown', 'wheel']) {
    window.addEventListener(event, onInput, { capture: true, passive: true });
  }
  document.addEventListener('click', (event) => {
    onInput(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return;
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (link instanceof HTMLAnchorElement && link.hash) linkHref = link.href;
  });
  window.addEventListener('popstate', () => {
    const from = previousHash;
    previousHash = location.hash;
    const followedLink = location.href === linkHref;
    linkHref = undefined;
    if (followedLink) return;

    const fragmentChanged = location.hash !== from;
    const target = fragmentChanged ? fragmentTarget(location.hash || from) : null;
    let tabStart: HTMLElement | undefined;
    if (target) {
      const start = location.hash ? target : document.body;
      const active = document.activeElement;
      if (focusAtRoot()) focusQuietly(start);
      else if (active instanceof HTMLAnchorElement) {
        const leavingLink = location.hash ? !target.contains(active) : target.contains(active);
        if (leavingLink) tabStart = start;
      }
    }
    whenScrollSettles(() => reconcileFocus(target !== null), tabStart);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) whenScrollSettles(() => reconcileFocus(false));
  });
}
