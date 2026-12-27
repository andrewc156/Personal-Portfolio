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

function whenScrollSettles(restore: () => void): void {
  const run = ++settleRun;
  const isCurrent = (): boolean => run === settleRun;
  let polling = false;

  const onScrollEnd = (): void => {
    if (isCurrent()) restore();
  };
  const pollUntilStable = (): void => {
    if (polling || !isCurrent()) return;
    polling = true;
    let lastY = window.scrollY;
    let stableFrames = 0;
    const checkPosition = (): void => {
      if (!isCurrent()) return;
      const y = window.scrollY;
      stableFrames = y === lastY ? stableFrames + 1 : 0;
      lastY = y;
      if (stableFrames >= STABLE_FRAMES) {
        polling = false;
        restore();
        return;
      }
      requestAnimationFrame(checkPosition);
    };
    requestAnimationFrame(checkPosition);
  };
  const finishAtCap = (): void => {
    window.removeEventListener('scroll', pollUntilStable);
    window.removeEventListener('scrollend', onScrollEnd);
    onScrollEnd();
  };

  window.addEventListener('scroll', pollUntilStable, { passive: true });
  window.addEventListener('scrollend', onScrollEnd);
  window.setTimeout(finishAtCap, SETTLE_CAP_MS);
  pollUntilStable();
}

export function initFocusRestore(): void {
  let previousHash = location.hash;
  let linkHref: string | undefined;
  const cancelRestore = () => {
    linkHref = undefined;
    settleRun++;
  };
  for (const event of ['keydown', 'pointerdown', 'wheel']) {
    window.addEventListener(event, cancelRestore, { capture: true, passive: true });
  }
  document.addEventListener('click', (event) => {
    cancelRestore();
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
    whenScrollSettles(() => reconcileFocus(target !== null));
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) whenScrollSettles(() => reconcileFocus(false));
  });
}
