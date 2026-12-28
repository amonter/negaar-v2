/* NEGAAR AI V2 — visual theme toggle (presentation only; no logic changes).
   Homepage defaults to light, Design Studio defaults to dark; each page
   remembers its own preference. */
(function () {
  'use strict';
  const btn = document.getElementById('tTheme');
  if (!btn) return;
  const isStudio = !!document.getElementById('design-form');
  const key = isStudio ? 'negaar-theme-studio' : 'negaar-theme-home';
  const defaultTheme = isStudio ? 'dark' : 'light';
  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || defaultTheme;
    const next = current === 'dark' ? 'light' : 'dark';
    if (next === defaultTheme) document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(key, next); } catch (e) {}
  });

  /* Visual-only pointer-reactive spotlight + subtle 3D tilt on showcase cards */
  const gallery = document.querySelector('.gallery');
  if (gallery && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let raf = 0, active = null, px = 0, py = 0;
    const apply = () => {
      raf = 0;
      if (!active) return;
      const r = active.getBoundingClientRect();
      const x = Math.max(0, Math.min(r.width, px - r.left));
      const y = Math.max(0, Math.min(r.height, py - r.top));
      active.style.setProperty('--mouse-x', x + 'px');
      active.style.setProperty('--mouse-y', y + 'px');
      active.style.setProperty('--tilt-y', (((x / r.width) - 0.5) * 4).toFixed(2) + 'deg');
      active.style.setProperty('--tilt-x', (((0.5 - y / r.height)) * 4).toFixed(2) + 'deg');
    };
    gallery.addEventListener('pointermove', (e) => {
      active = e.target.closest('.gcard');
      if (!active) return;
      px = e.clientX; py = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    gallery.addEventListener('pointerleave', () => {
      active = null;
      gallery.querySelectorAll('.gcard').forEach((c) => {
        c.style.removeProperty('--tilt-x');
        c.style.removeProperty('--tilt-y');
      });
    }, { passive: true });
  }
})();
