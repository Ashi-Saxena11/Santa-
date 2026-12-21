// One rAF loop for the whole page: Lenis advances first, then every scroll-driven
// section reads its own progress and writes styles straight onto its elements.
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** where v sits between a and b, clamped to 0–1 */
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const easeOutCubic = (t) => 1 - (1 - t) ** 3;

/** 0 when the section's top meets the viewport top, 1 when its pinned child is about to unpin */
export function pinProgress(el) {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return { p: clamp(-rect.top / Math.max(1, rect.height - vh)), rect, vh };
}

const subscribers = new Set();
let lenis = null;

export function startScroll() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // smoothing is the only change to how the page scrolls; reduced motion turns it off
  if (!reduced && window.Lenis) lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
  const loop = (time) => {
    lenis?.raf(time);
    subscribers.forEach((fn) => fn(time));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export function onFrame(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

/** run render(p) for one pinned section, only while it is on screen and only when p moved */
export function drive(section, render) {
  let last = -1;
  return onFrame(() => {
    const { p, rect, vh } = pinProgress(section);
    if (rect.bottom < 0 || rect.top > vh) return;
    if (Math.abs(p - last) < 0.00005) return;
    last = p;
    render(p, rect, vh);
  });
}

export function scrollToTarget(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (el == null) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.6 });
  else if (typeof el === 'number') window.scrollTo({ top: el });
  else el.scrollIntoView();
}

/** a single line sized to run exactly edge to edge of its container */
export function fitText(el) {
  const parent = el.parentElement;
  const fit = () => {
    el.style.fontSize = '100px';
    const cs = getComputedStyle(parent);
    const available = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const natural = el.offsetWidth;
    if (natural > 0) el.style.fontSize = `${(100 * available) / natural}px`;
  };
  fit();
  document.fonts?.ready.then(fit);
  new ResizeObserver(fit).observe(parent);
}

/** [data-reveal] elements get .is-in the first time they are seen */
export function watchReveals(root = document) {
  const all = () => root.querySelectorAll('[data-reveal]:not(.is-in)');
  if (!('IntersectionObserver' in window)) { all().forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -10% 0px' });
  all().forEach((el) => io.observe(el));
}
