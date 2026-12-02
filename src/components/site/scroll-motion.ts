const revealSelector = '[data-scroll-reveal]';
const activeAttribute = 'data-scroll-revealing';
const nativeSupport =
  '(animation-timeline: view(block 0px)) and (animation-range: cover 8vh cover 28vh)';

function reveal(target: Element): void {
  const cleanup = new AbortController();
  const clear = (event: Event) => {
    if (!(event instanceof AnimationEvent)) return;
    if (event.target !== target || event.animationName !== 'scroll-reveal') return;
    target.removeAttribute(activeAttribute);
    cleanup.abort();
  };
  let held: Animation | undefined;
  const listeners = { signal: cleanup.signal };
  target.addEventListener(
    'pointerdown',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('a[href]')) return;
      held = target
        .getAnimations()
        .find((item) => item instanceof CSSAnimation && item.animationName === 'scroll-reveal');
      const pressedTime = held?.currentTime;
      if (!held || pressedTime == null) return;
      // pause() alone takes effect on the next frame. Seeking completes the pause
      // synchronously at the frame that received the press.
      held.pause();
      held.currentTime = pressedTime;
    },
    listeners,
  );
  const release = () => {
    held?.play();
    held = undefined;
  };
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'dragstart']) {
    target.addEventListener(type, release, listeners);
  }
  window.addEventListener('blur', release, listeners);
  target.addEventListener('animationend', clear, listeners);
  target.addEventListener('animationcancel', clear, listeners);
  target.setAttribute(activeAttribute, '');
}

export function initScrollReveal(): void {
  const targets = document.querySelectorAll(revealSelector);
  if (!targets.length || !window.IntersectionObserver || window.CSS?.supports(nativeSupport)) {
    return;
  }

  const motion = window.matchMedia('screen and (prefers-reduced-motion: no-preference)');
  if (!motion.matches) return;

  // Read the resting layout before applying any starting transforms. Content already
  // on screen (including a delayed script or a restored scroll position) stays put.
  const pending = Array.from(targets).filter(
    (target) => target.getBoundingClientRect().top >= document.documentElement.clientHeight,
  );
  const observer = new IntersectionObserver((entries) => {
    for (const { target: trigger, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(trigger);
      const target = trigger.parentElement!;
      trigger.remove();
      target.removeAttribute('data-scroll-reveal-pending');
      if (motion.matches) reveal(target);
    }
  });

  for (const target of pending) {
    const trigger = document.createElement('span');
    trigger.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('data-scroll-reveal-trigger', '');
    target.setAttribute('data-scroll-reveal-pending', '');
    target.append(trigger);
    observer.observe(trigger);
  }
}
