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

function homeControls(): HTMLElement[] {
  const controls = document.querySelectorAll<HTMLElement>(
    '.site-header a[href], .site-header button, main a[href], main summary, .site-footer a[href]',
  );
  return Array.from(controls).filter(
    (control) =>
      control.tabIndex >= 0 &&
      !control.matches(':disabled') &&
      !control.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]') &&
      (control.checkVisibility
        ? control.checkVisibility({ visibilityProperty: true, opacityProperty: true })
        : control.getClientRects().length > 0 &&
          getComputedStyle(control).visibility === 'visible'),
  );
}

function homeReadingControl(offset = 0): HTMLElement | null {
  const visible: HTMLElement[] = [];
  const skip = window.scrollY <= 1 ? document.querySelector<HTMLElement>('.skip-link') : null;
  if (skip) visible.push(skip);
  const fragment = skip ? null : fragmentTarget(location.hash);
  let partial: { control: HTMLElement; pixels: number } | undefined;
  let below: { control: HTMLElement; top: number } | undefined;
  for (const control of homeControls()) {
    const rect = control.getBoundingClientRect();
    const top = Math.round(rect.top);
    const bottom = Math.round(rect.bottom);
    if (bottom <= 0 || bottom <= top || rect.right <= 0 || rect.left >= window.innerWidth) continue;
    if (top >= window.innerHeight) {
      if (!below || top < below.top) below = { control, top };
      continue;
    }

    if (top >= 0 && bottom <= window.innerHeight) {
      visible.push(control);
    } else {
      const pixels = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
      if (!partial || pixels > partial.pixels) partial = { control, pixels };
    }
  }
  const preferred = visible.findIndex(
    (control) => !fragment || control.closest('.site-header') || fragment.contains(control),
  );
  if (!visible.length) return partial?.control ?? below?.control ?? null;
  const index = offset < 0 ? visible.length + offset : Math.max(0, preferred) + offset;
  return visible[Math.max(0, Math.min(index, visible.length - 1))];
}

function homeReadingStart(control = homeReadingControl()): HTMLElement | null {
  if (!control) return null;
  return control.localName === 'summary' ? control.closest('section') : control.parentElement;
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
  const start =
    fragmentChanged && !location.hash && document.querySelector('main > .home-section')
      ? homeReadingStart()
      : null;
  focusQuietly(start ?? sectionAtTop() ?? document.body);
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
    if (event?.type === 'wheel') tabStart = undefined;
    if (
      tabStart &&
      event instanceof KeyboardEvent &&
      event.key === 'Tab' &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      if (
        document.activeElement === initialFocus &&
        (!event.shiftKey || initialFocus instanceof HTMLAnchorElement)
      )
        focusQuietly(tabStart);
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

const HOME_SCROLL_START_FRAMES = 10;

type HomeScroll = 'top' | 'up' | 'down';

function homeScrollKey(event: KeyboardEvent): HomeScroll | undefined {
  if (event.ctrlKey || event.altKey) return;
  if (event.metaKey) return event.key === 'ArrowUp' ? 'top' : undefined;
  if (event.key === ' ') return event.shiftKey ? 'up' : 'down';
  if (event.shiftKey) return;
  if (event.key === 'Home') return 'top';
  if (event.key === 'PageUp' || event.key === 'ArrowUp') return 'up';
  if (event.key === 'PageDown' || event.key === 'ArrowDown' || event.key === 'End') return 'down';
}

type HomeTab = {
  offset: number;
  altKey: boolean;
  lastLinkAltKey?: boolean;
  target?: HTMLElement;
};
type PendingScroll =
  { direction: HomeScroll; tab?: HomeTab } | { direction: 'wheel'; tab: HomeTab };

function finishHomeTab({ offset, target }: HomeTab, direction: PendingScroll['direction']): void {
  if (!target || document.activeElement !== target) return;
  const atTop = direction !== 'wheel' && window.scrollY === 0 && offset >= 0;
  if (!atTop) {
    const box = target.getBoundingClientRect();
    const above = Math.round(box.top) < 0;
    const below = Math.round(box.bottom) > window.innerHeight;
    if (direction === 'wheel') {
      if (!above && !below) return;
    } else {
      const clipped = direction === 'down' ? above : below;
      if (!clipped) return;
      if (inView(target)) {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        return;
      }
    }
  }
  const next = homeReadingControl(offset);
  if (next && next !== target && (next.matches('.skip-link') || inView(next))) focusQuietly(next);
}

function trackHomeReading(): void {
  const listeners = new AbortController();
  const { signal } = listeners;
  const stop = () => listeners.abort();
  const returnURL = location.href;
  let pending: (PendingScroll & { fromY: number; stableFrames: number }) | undefined;

  const cancelScroll = () => {
    if (pending?.tab) stop();
    pending = undefined;
  };
  const observeScroll = (input: PendingScroll) => {
    const scroll = { ...input, fromY: window.scrollY, stableFrames: 0 };
    const { direction, fromY } = scroll;
    const wheel = direction === 'wheel';
    pending = scroll;
    let lastY = fromY;
    const check = () => {
      if (signal.aborted || pending !== scroll) return;
      if (pending.tab && document.activeElement !== pending.tab.target) return stop();
      const y = window.scrollY;
      if (!wheel && (direction === 'down' ? y < lastY : y > lastY)) return cancelScroll();
      scroll.stableFrames = y === lastY ? scroll.stableFrames + 1 : 0;
      lastY = y;
      const settled =
        scroll.stableFrames >= (y === fromY ? HOME_SCROLL_START_FRAMES : STABLE_FRAMES);
      if (settled || (!wheel && y === 0 && direction !== 'down')) {
        const { tab } = pending;
        cancelScroll();
        if (tab && (wheel || y !== fromY)) finishHomeTab(tab, direction);
        return;
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  };
  const onFocus = (event: FocusEvent) => {
    if (!pending?.tab) {
      if (!focusAtRoot()) stop();
      return;
    }
    const { tab } = pending;
    if (tab.target || !(event.target instanceof HTMLElement)) return stop();
    if (pending.direction !== 'wheel') pending.stableFrames = 0;
    if (event.target instanceof HTMLAnchorElement) tab.lastLinkAltKey = tab.altKey;
    tab.target = event.target;
  };

  window.addEventListener(
    'popstate',
    () => {
      if (pending?.tab || location.href !== returnURL) stop();
    },
    { signal },
  );
  window.addEventListener(
    'wheel',
    () => {
      if (pending?.tab) observeScroll({ direction: 'wheel', tab: pending.tab });
      else cancelScroll();
    },
    { signal, passive: true, capture: true },
  );
  for (const type of ['pointerdown', 'touchstart', 'click', 'pagehide', 'hashchange']) {
    window.addEventListener(type, stop, { signal, capture: true, passive: true });
  }
  window.addEventListener('focusin', onFocus, { signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented) return cancelScroll();
      if (event.key === 'Alt' || event.key === 'Shift') return;
      const tab = pending?.tab;
      if (event.key !== 'Tab') {
        const direction = homeScrollKey(event);
        if (tab || !direction) return cancelScroll();
        observeScroll({ direction });
        return;
      }
      if (event.ctrlKey || event.metaKey) return stop();
      if (tab) {
        if (
          !tab.target ||
          document.activeElement !== tab.target ||
          tab.target.matches('.skip-link')
        )
          return stop();
        const step = event.shiftKey ? -1 : 1;
        const current = tab.target;
        tab.offset += step;
        tab.target = undefined;
        tab.altKey = event.altKey;
        if (
          tab.lastLinkAltKey === event.altKey &&
          pending?.direction === 'up' &&
          window.scrollY < pending.fromY
        ) {
          const controls = homeControls();
          const index = controls.indexOf(current);
          const next = index >= 0 ? controls[index + step] : undefined;
          if (next && Math.round(next.getBoundingClientRect().bottom) > window.innerHeight) {
            event.preventDefault();
            focusQuietly(next);
          }
        }
        return;
      }
      const y = window.scrollY;
      if (!focusAtRoot() || (y <= 1 && !location.hash)) return stop();
      window.removeEventListener('focusin', onFocus);
      if (!event.shiftKey || location.hash) {
        const control = pending?.direction !== 'top' && y > 1 ? homeReadingControl() : null;
        focusQuietly(homeReadingStart(control) ?? document.body);
      }
      if (!pending || y <= 1) return stop();
      pending.tab = {
        offset: event.shiftKey ? -1 : 0,
        altKey: event.altKey,
      };
      window.addEventListener('focusin', onFocus, { signal });
    },
    { signal },
  );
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
      else if (active?.matches('a[href], button, summary')) {
        const leavingControl = location.hash ? !target.contains(active) : target.contains(active);
        if (leavingControl) tabStart = start;
      }
    }
    whenScrollSettles(() => reconcileFocus(target !== null), tabStart);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      whenScrollSettles(() => reconcileFocus(false));
      return;
    }
    if (settleRun !== 0 || !focusAtRoot() || !document.querySelector('main > .home-section'))
      return;
    const [navigation] = performance.getEntriesByType('navigation');
    if (navigation && 'type' in navigation && navigation.type === 'back_forward')
      trackHomeReading();
  });
}
