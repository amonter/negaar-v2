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
})();
