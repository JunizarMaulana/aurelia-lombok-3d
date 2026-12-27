import { MathUtils } from 'three';

// Mode Kursor (menengok): hanya menghitung arah halus -1..1; penerapannya ke kamera ada di main.js.
const LERP = 0.05; // per bingkai pada 60 fps, disesuaikan dengan lama bingkai agar rasanya sama di semua layar
const RESUME = 900; // ms jeda setelah drag atau zoom selesai
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let on = !calm.matches, dragging = false, until = 0, tx = 0, ty = 0, x = 0, y = 0;
const usable = () => mouse.matches;

export const cursor = {
  step(dt) {
    const active = on && usable();
    // Selama jeda nilainya dibekukan supaya kamera tidak ikut hanyut saat diputar manual.
    if (active && (dragging || performance.now() < until)) return [x, y];
    const k = 1 - Math.pow(1 - LERP, Math.min(dt, 0.1) * 60);
    x = MathUtils.lerp(x, active ? tx : 0, k); y = MathUtils.lerp(y, active ? ty : 0, k);
    if (Math.abs(x - (active ? tx : 0)) < 4e-4) x = active ? tx : 0;
    if (Math.abs(y - (active ? ty : 0)) < 4e-4) y = active ? ty : 0;
    return [x, y];
  },
  get state() { return { on, dragging, paused: performance.now() < until, x, y, tx, ty }; },
};

export function setupCursor(controls, onGrab) {
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || document.querySelector('aside.buka')) return;
    tx = Math.max(-1, Math.min(1, e.clientX / innerWidth * 2 - 1)); ty = Math.max(-1, Math.min(1, 1 - e.clientY / innerHeight * 2));
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { tx = ty = 0; });
  controls.addEventListener('start', () => { dragging = true; onGrab(); });
  controls.addEventListener('end', () => { dragging = false; until = performance.now() + RESUME; });
}

const paint = () => {
  const b = document.getElementById('mode-kursor');
  b.hidden = !usable(); b.setAttribute('aria-pressed', String(on)); b.querySelector('b').textContent = on ? 'ON' : 'OFF';
};
window.toggleCursorFollow = () => { on = !on; paint(); };
mouse.addEventListener('change', paint);
paint();
