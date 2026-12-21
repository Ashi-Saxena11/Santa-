// Small DOM animation helpers shared by the pages.
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => mq.matches;
export const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
export function tween(duration, onUpdate, easing = (x) => 1 - Math.pow(1 - x, 3)) {
  return new Promise((resolve) => {
    if (reduced()) { onUpdate(1); return resolve(); }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / (duration * 1000));
      onUpdate(easing(k));
      k < 1 ? requestAnimationFrame(step) : resolve();
    };
    requestAnimationFrame(step);
  });
}
