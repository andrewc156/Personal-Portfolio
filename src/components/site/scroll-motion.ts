const revealSelector = '[data-scroll-reveal]';
const activeAttribute = 'data-scroll-revealing';
const nativeSupport = '(animation-timeline: view()) and (animation-range: entry 0% entry 48px)';

function reveal(target: Element): void {
  const cleanup = new AbortController();
  const clear = (event: Event) => {
    if (!(event instanceof AnimationEvent)) return;
    if (event.target !== target || event.animationName !== 'scroll-reveal') return;
    target.removeAttribute(activeAttribute);
    cleanup.abort();
  };
  target.addEventListener('animationend', clear, { signal: cleanup.signal });
  target.addEventListener('animationcancel', clear, { signal: cleanup.signal });
  target.setAttribute(activeAttribute, '');
}

export function initScrollReveal(): void {
  const targets = document.querySelectorAll(revealSelector);
  if (!targets.length || !window.IntersectionObserver || window.CSS?.supports(nativeSupport)) {
    return;
  }

  const motion = window.matchMedia('screen and (prefers-reduced-motion: no-preference)');
  if (!motion.matches) return;

  const pending = new WeakSet<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const { target, isIntersecting, boundingClientRect, rootBounds } = entry;
      if (!isIntersecting && boundingClientRect.top >= (rootBounds?.bottom ?? window.innerHeight)) {
        pending.add(target);
        continue;
      }

      observer.unobserve(target);
      // A first report that is already visible or above the viewport stays static.
      if (isIntersecting && pending.has(target) && motion.matches) reveal(target);
    }
  });

  for (const target of targets) observer.observe(target);
}
