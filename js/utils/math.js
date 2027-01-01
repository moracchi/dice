/* =========================================================
   数学・イージング・DOMヘルパー
   ========================================================= */

export const rnd = n => Math.floor(Math.random() * n);
export const some = arr => arr[rnd(arr.length)];
export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
export const span = (t, a, b) => clamp((t - a) / (b - a));
export const hump = u => 4 * u * (1 - u);
export const easeOut = t => 1 - Math.pow(1 - t, 3.2);
export const smooth = t => t * t * (3 - 2 * t);
export const spring = u => 1 - Math.pow(1 - u, 2) * Math.cos(u * Math.PI * 3);

export function jumpHeight(arcs, t) {
  for (const [s, e, peak] of arcs) {
    if (t >= s && t <= e) return peak * hump((t - s) / (e - s));
  }
  return 0;
}

export function reach(start, base, spins) {
  let target = base;
  while (target < start) target += 360;
  return target + spins * 360;
}

export function nearAngle(current, targetBase) {
  return targetBase + 360 * Math.round((current - targetBase) / 360);
}

export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function quakeScreen(hard = false) {
  const cls = hard ? 'shaking-hard' : 'shaking';
  document.body.classList.remove('shaking', 'shaking-hard');
  void document.body.offsetWidth;
  document.body.classList.add(cls);
  setTimeout(() => document.body.classList.remove(cls), hard ? 540 : 450);
}
