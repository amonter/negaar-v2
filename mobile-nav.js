/* NEGAAR — small presentation-only mobile navigation drawer controller.
   Works with any [data-nav-toggle] button that points at an aria-controls
   target and an optional data-nav-backdrop element. No app logic touched. */
(function () {
  'use strict';

  var mq = window.matchMedia('(max-width: 767px)');

  function eachOpen() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-nav-toggle][aria-expanded="true"]'));
  }

  function setOpen(btn, open) {
    var target = document.getElementById(btn.getAttribute('aria-controls'));
    if (!target) return;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var backdrop = btn.dataset.navBackdrop ? document.getElementById(btn.dataset.navBackdrop) : null;
    var isSidebarNav = target.classList.contains('nav');
    if (isSidebarNav) {
      target.classList.toggle('open', open);
      document.body.classList.toggle('nav-drawer-open', open);
    } else if (open) {
      target.hidden = false;
      window.requestAnimationFrame(function () { target.classList.add('open'); });
    } else {
      target.classList.remove('open');
      window.setTimeout(function () {
        if (btn.getAttribute('aria-expanded') !== 'true') target.hidden = true;
      }, 240);
    }
    if (backdrop) backdrop.hidden = !open;
  }

  function closeAll() {
    eachOpen().forEach(function (btn) { setOpen(btn, false); });
    document.body.classList.remove('nav-drawer-open');
  }

  document.addEventListener('click', function (e) {
    var toggle = e.target.closest ? e.target.closest('[data-nav-toggle]') : null;
    if (toggle) {
      var isOpen = toggle.getAttribute('aria-expanded') === 'true';
      closeAll();
      if (!isOpen) setOpen(toggle, true);
      return;
    }
    var closer = e.target.closest ? e.target.closest('[data-nav-close]') : null;
    if (closer) { closeAll(); return; }
    var link = e.target.closest ? e.target.closest('.mobile-drawer a, #studioNav a') : null;
    if (link && mq.matches) closeAll();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.key === 'Esc') closeAll();
  });

  window.addEventListener('resize', function () {
    if (!mq.matches) closeAll();
  });
})();
