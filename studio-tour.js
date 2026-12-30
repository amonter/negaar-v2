/* NEGAAR AI V2 — International-grade interactive Studio walkthrough & guided
   auto-demo. Additive UX layer: no generation logic, data, exports, or
   cost formulas are modified. Works fully offline in EN + Dari (RTL).
*/
(function () {
  'use strict';

  const NS = window.NEGAAR_STUDIO;
  if (!NS) return;
  const { S, toast, showTab } = NS;
  const $ = (id) => document.getElementById(id);
  const SEEN_KEY = 'negaar_masterclass_seen';
  const EASE_MS = 700;
  /* Auto-demo pacing: 4.0–4.5s of comfortable reading time AFTER each scene
     has finished rendering. Total guided run lands around 24–28 seconds. */
  const AUTO_STEP_MS = 4100;
  const AUTO_FINALE_MS = 4200;
  const AUTO_SETTLE_MS = 150;
  const AUTO_MAX_GEN_MS = 8000;
  const GUIDE_GEN_MAX_MS = 3200;

  /* ================= bilingual copy ================= */
  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const faNum = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[+d]);

  const STR = {
    en: {
      pill: '✨ Interactive Tour',
      eyebrow: 'NEGAAR MASTERCLASS',
      headlineHtml: 'From Creative Idea to <em>Loom-Ready Masterpiece</em>',
      lead: 'Six guided steps take you from describing a carpet to a loom-ready 1:1 knot map — in about a minute. Or sit back and watch the guided auto-demo, which finishes with a tour of the Afghan Heritage Treasury.',
      autoCta: 'Watch Guided Auto-Demo',
      guideCta: 'Start Interactive Guide (6 Steps)',
      dismiss: 'Enter Studio Directly',
      meta: 'English & Dari · Works offline · No account needed',
      autoPill: 'Guided Auto-Demo Playing • Click outside the card to take control',
      autoPaused: 'Auto-Demo Paused • Press Resume or Skip Tour',
      pause: '⏸ Pause',
      resume: '▶️ Resume',
      nextStep: '⏭ Next',
      finishArrow: '⏭ Finish',
      back: 'Back',
      next: 'Next',
      skip: 'Skip Tour',
      close: 'Close',
      finish: 'Finish',
      stepOf: (i, n) => `Step ${i} of ${n}`,
      loupeOn: '🔍 Hide 1:1 Loupe',
      loupeOff: '🔍 Toggle 1:1 Loupe',
      samplePrompt: 'Royal Herati (Mahi) rosette with fish-leaf vine, natural madder crimson, indigo navy, and saffron dyes',
      toastDemoDone: 'Guided auto-demo complete — your Herati carpet, weaving map and Heritage Treasury await.',
      toastGuideDone: 'Your canvas is ready — describe your own carpet.',
      heritage: {
        eyebrow: 'AFGHAN HERITAGE TREASURY',
        badge: 'Grand Finale',
        title: 'Explore the Afghan Heritage Treasury',
        body: 'The Treasury is an interactive museum of Afghan weaving memory: 12 documented regional traditions, an interactive map of Afghanistan’s historic weaving centres, and botanical dye dossiers with scholarly sources.',
        bullets: ['12 documented regional traditions', 'Interactive map of Afghanistan', 'Botanical dye dossiers'],
        cta: 'Explore Heritage Treasury →',
        note: 'Opens in the Heritage Treasury page · English & Dari'
      },
      steps: [
        {
          title: 'The Vision',
          body: 'Welcome to the NEGAAR Studio — where human imagination meets traditional Afghan weaving mathematics. Every idea you shape here flows straight into a countable, loom-ready knot map.'
        },
        {
          title: 'Describe Your Carpet & Inject a Sample Idea',
          body: 'Tell NEGAAR what you dream of in English or Dari, then choose a regional tradition such as Herati, Maimana, Baluchi or Hazaragi. Try the authentic Herati recipe to see how a short brief becomes real design parameters.',
          action: '✨ Try Authentic Herati Idea', act: 'sample'
        },
        {
          title: 'Craft & Loom Specifications',
          body: 'Set dimensions, vegetable-dye palette and planned knot density (KPSI) — with border style and detail level close by. Every choice maps directly to real yarn, loom width and knot count.',
          action: null
        },
        {
          title: 'Synthesize Symmetric Pattern',
          body: 'Press Generate and NEGAAR composes symmetric motifs, borders and natural-dye harmonies in seconds. Each design is stored as an exact knot matrix — one cell for every physical knot — ready for inspection.',
          action: '↻ Regenerate Variation', act: 'regen'
        },
        {
          title: 'Knot-Level Loupe Inspection',
          body: 'This framed preview shows the woven carpet with selvedges, fringes and wool abrash. Open the 1:1 Loupe to inspect individual knots and border symmetry exactly as a master weaver would.',
          action: '🔍 Toggle 1:1 Loupe', act: 'loupe'
        },
        {
          title: 'Weaving Map & Production Estimator',
          body: 'Your 1-cell-per-knot weaver chart exports as PNG, CSV or JSON, while the estimator turns knot count and density into yarn weight, weaving time and cost. Adjust workshop rates freely — every figure is clearly an estimate.',
          action: '🎨 Create My Own Carpet', act: 'finish'
        }
      ]
    },
    fa: {
      pill: '✨ راهنمای تعاملی',
      eyebrow: 'مسترکلاس نیگار',
      headlineHtml: 'از ایده خلاقانه تا <em>نقشه بافت اصیل</em>',
      lead: 'شش گام راهنما شما را از توصیف قالی تا نقشهٔ بافت ۱:۱ آمادهٔ دار بافندگی می‌برد — در حدود یک دقیقه. یا بنشینید و دموی خودکار را تماشا کنید که با معرفی گنجینه هنر افغانستان پایان می‌یابد.',
      autoCta: 'تماشای دموی خودکار',
      guideCta: 'شروع راهنمای تعاملی (۶ مرحله)',
      dismiss: 'ورود مستقیم به استودیو',
      meta: 'انگلیسی و دری · آفلاین · بی‌نیاز از حساب',
      autoPill: 'دموی خودکار در حال اجرا • برای کنترل بیرون کارت کلیک کنید',
      autoPaused: 'دموی خودکار متوقف شد • ادامه یا رد کردن تور',
      pause: '⏸ توقف',
      resume: '▶️ ادامه',
      nextStep: '⏭ بعدی',
      finishArrow: '⏭ پایان',
      back: 'قبلی',
      next: 'بعدی',
      skip: 'رد کردن تور',
      close: 'بستن',
      finish: 'پایان',
      stepOf: (i, n) => `مرحله ${faNum(i)} از ${faNum(n)}`,
      loupeOn: '🔍 پنهان کردن ذره‌بین ۱:۱',
      loupeOff: '🔍 نمایش ذره‌بین ۱:۱',
      samplePrompt: 'گل‌آرایی سلطنتی هراتی (ماهی) با برگ‌های ماهی‌وار، روناس سرخ، نیلی سیر و زعفران',
      toastDemoDone: 'دموی خودکار کامل شد — قالی هراتی، نقشهٔ بافت و گنجینه هنر افغانستان در انتظار شماست.',
      toastGuideDone: 'بوم شما آماده است — قالی خود را توصیف کنید.',
      heritage: {
        eyebrow: 'گنجینه هنر افغانستان',
        badge: 'بخش پایانی',
        title: 'کاوش گنجینه هنر افغانستان',
        body: 'گنجینه هنر افغانستان یک موزهٔ تعاملی از حافظهٔ بافندگی است: ۱۲ سنت مستند منطقه‌ای، نقشهٔ تعاملی مراکز تاریخی بافندگی افغانستان و پرونده‌های رنگ‌های گیاهی با منابع علمی را کاوش کنید.',
        bullets: ['۱۲ سنت مستند منطقه‌ای', 'نقشهٔ تعاملی افغانستان', 'پرونده‌های رنگ‌های گیاهی'],
        cta: 'مشاهده گنجینه هنر افغانستان ←',
        note: 'در صفحهٔ گنجینه هنر باز می‌شود · انگلیسی و دری'
      },
      steps: [
        {
          title: 'چشم‌انداز',
          body: 'به استودیوی نیگار خوش آمدید — جایی که تخیل انسانی با ریاضیات سنتی بافندگی افغانستان پیوند می‌خورد. هر ایده‌ای که اینجا شکل دهید مستقیم به نقشهٔ گره‌ای قابل‌شمارش و آمادهٔ دار بافندگی تبدیل می‌شود.'
        },
        {
          title: 'قالی خود را توصیف کنید و یک ایدهٔ اصیل بیازمایید',
          body: 'رؤیای قالی خود را به انگلیسی یا دری بنویسید و یک سنت منطقه‌ای مانند هراتی، میمنه، بلوچی یا هزارگی را انتخاب کنید. دستورالعمل اصیل هراتی را امتحان کنید تا ببینید چگونه یک توصیف کوتاه به مشخصات واقعی طراحی تبدیل می‌شود.',
          action: '✨ امتحان ایده اصیل هراتی', act: 'sample'
        },
        {
          title: 'مشخصات بافت و دار',
          body: 'اندازه، پالت رنگ گیاهی و تراکم گره (KPSI) را تنظیم کنید — سبک حاشیه و سطح جزئیات نیز در همین بخش است. هر انتخاب مستقیماً به نخ واقعی، عرض دار و شمار گره‌ها نگاشت می‌شود.',
          action: null
        },
        {
          title: 'ساختن نقش متقارن',
          body: 'دکمهٔ ساختن را بزنید تا نیگار در چند ثانیه نقوش متقارن، حاشیه‌ها و هماهنگی رنگ‌های گیاهی را بسازد. هر طرح به صورت ماتریس دقیق گره ذخیره می‌شود — یک خانه برای هر گرهٔ فیزیکی — آمادهٔ بازرسی.',
          action: '↻ ساختن دوباره', act: 'regen'
        },
        {
          title: 'بازرسی گره با ذره‌بین ۱:۱',
          body: 'این پیش‌نمای قاب‌شده قالی بافته‌شده را با حاشیه‌های کناری، ریشه‌ها و ابرش پشمی نشان می‌دهد. ذره‌بین ۱:۱ را روشن کنید تا گره‌های تک‌تک و تقارن حاشیه را دقیقاً مثل یک بافندهٔ استاد ببینید.',
          action: '🔍 نمایش ذره‌بین ۱:۱', act: 'loupe'
        },
        {
          title: 'نقشهٔ بافت و برآورد تولید',
          body: 'نقشهٔ بافت یک خانه به ازای هر گره به صورت PNG، CSV یا JSON صادر می‌شود و برآوردگر شمار گره و تراکم را به وزن نخ، زمان بافت و هزینه تبدیل می‌کند. نرخ‌های کارگاه را آزادانه تنظیم کنید — همهٔ اعداد برآورد هستند.',
          action: '🎨 شروع طراحی فرش من', act: 'finish'
        }
      ]
    }
  };

  const lang = () => (document.documentElement.lang === 'fa' ? 'fa' : 'en');
  const isRTL = () => document.documentElement.dir === 'rtl' || lang() === 'fa';
  const T = () => STR[lang()];

  /* ================= state ================= */
  const state = {
    active: false,
    autoPlaying: false,
    paused: false,
    step: 0,
    renderedStep: 0,
    seq: 0,
    autoRun: 0,
    autoBeat: 0,
    autoBeatToken: 0,
    modalOpen: false,
  };
  let activeBeatCtrl = null;

  /* ================= DOM scaffolding ================= */
  const overlay = document.createElement('div');
  overlay.id = 'tourOverlay';
  overlay.className = 'tour-overlay';
  overlay.hidden = true;
  overlay.innerHTML =
    '<div class="tour-dim" data-part="top"></div>' +
    '<div class="tour-dim" data-part="bottom"></div>' +
    '<div class="tour-dim" data-part="left"></div>' +
    '<div class="tour-dim" data-part="right"></div>' +
    '<div class="tour-ring" id="tourRing"></div>';
  document.body.appendChild(overlay);

  const card = document.createElement('div');
  card.id = 'tourCard';
  card.className = 'tour-card';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-live', 'polite');
  card.setAttribute('aria-label', 'NEGAAR Interactive Tour');
  document.body.appendChild(card);

  const autoPill = document.createElement('div');
  autoPill.id = 'tourAutoPill';
  autoPill.className = 'tour-auto-pill';
  autoPill.hidden = true;
  autoPill.innerHTML = '<span class="tour-auto-dot" aria-hidden="true"></span><span id="tourAutoPillText"></span>';
  autoPill.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (state.autoPlaying) stopAuto(); });
  document.body.appendChild(autoPill);

  const modal = document.createElement('div');
  modal.id = 'tourModal';
  modal.className = 'tour-modal';
  modal.hidden = true;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'NEGAAR Masterclass');
  document.body.appendChild(modal);

  /* ================= helpers ================= */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function hasSeen() {
    try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (_) { return false; }
  }
  function markSeen() {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (_) {}
  }
  function wait(ms, shouldContinue) {
    return new Promise((resolve) => {
      const start = Date.now();
      (function tick() {
        if (shouldContinue && !shouldContinue()) return resolve(false);
        const left = ms - (Date.now() - start);
        if (left <= 0) return resolve(true);
        setTimeout(tick, Math.min(90, left));
      })();
    });
  }
  function waitFor(cond, timeout, shouldContinue) {
    return new Promise((resolve) => {
      const start = Date.now();
      (function tick() {
        if (shouldContinue && !shouldContinue()) return resolve(false);
        let ok = false;
        try { ok = !!cond(); } catch (_) { ok = false; }
        if (ok) return resolve(true);
        if (Date.now() - start > timeout) return resolve(false);
        setTimeout(tick, 80);
      })();
    });
  }
  /* Yield to the browser so the current frame paints before heavier work
     starts — keeps the coach card/ring visually responsive. */
  function nextFrame(shouldContinue) {
    return new Promise((resolve) => {
      const run = () => {
        if (shouldContinue && !shouldContinue()) return resolve(false);
        resolve(true);
      };
      if (typeof requestAnimationFrame !== 'function') return setTimeout(run, 16);
      requestAnimationFrame(() => {
        if (shouldContinue && !shouldContinue()) return resolve(false);
        setTimeout(run, 0);
      });
    });
  }

  /* ================= guided auto-demo timer & beat controller ================= */
  function updateTimerBar(fraction) {
    const fill = card.querySelector('#tourTimerFill');
    const wrap = card.querySelector('#tourTimer');
    const f = clamp(fraction, 0, 1);
    if (fill) fill.style.transform = 'scaleX(' + f.toFixed(4) + ')';
    if (wrap) wrap.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  }

  function refreshAutoControls() {
    const btn = card.querySelector('#tourPause');
    if (!btn) return;
    const t = T();
    btn.textContent = state.paused ? t.resume : t.pause;
    btn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    card.classList.toggle('tour-paused', !!state.paused);
  }

  /* One controller owns every timer / frame handle for a single demo beat.
     cancel() clears every interval, timeout and animation frame immediately,
     so skipping, pausing, restarting or closing can never leak timers. */
  function createBeatController(runId, token) {
    let cancelled = false;
    let cancelReason = '';
    const timeouts = new Set();
    const intervals = new Set();
    const waiters = new Set();
    const frames = new Set();

    const ctrl = {
      _countdown: null,
      get cancelled() { return cancelled || runId !== state.autoRun || token !== state.autoBeatToken; },
      get reason() { return cancelReason; },
      ok(alive) { return !this.cancelled && (!alive || alive()); },
      wait(ms) {
        return new Promise((resolve) => {
          if (ctrl.cancelled) return resolve(false);
          const entry = { id: 0, finish: null };
          const done = (value) => {
            if (entry.done) return;
            entry.done = true;
            if (entry.id) { clearTimeout(entry.id); timeouts.delete(entry.id); entry.id = 0; }
            waiters.delete(entry);
            resolve(value);
          };
          entry.finish = done;
          waiters.add(entry);
          entry.id = setTimeout(() => {
            timeouts.delete(entry.id);
            entry.id = 0;
            done(true);
          }, Math.max(1, ms));
          timeouts.add(entry.id);
        });
      },
      async waitFor(cond, timeout, interval) {
        const start = Date.now();
        const step = interval || 80;
        while (!ctrl.cancelled) {
          let ok = false;
          try { ok = !!cond(); } catch (_) { ok = false; }
          if (ok) return true;
          const elapsed = Date.now() - start;
          if (elapsed >= timeout) return false;
          const cont = await ctrl.wait(Math.min(step, timeout - elapsed));
          if (!cont) return false;
        }
        return false;
      },
      raf() {
        return new Promise((resolve) => {
          if (ctrl.cancelled) return resolve(false);
          const entry = { id: 0, resolve };
          entry.id = requestAnimationFrame(() => {
            frames.delete(entry);
            resolve(!ctrl.cancelled);
          });
          frames.add(entry);
        });
      },
      async raf2() {
        const a = await ctrl.raf();
        if (!a) return false;
        return await ctrl.raf();
      },
      pause() { if (ctrl._countdown) ctrl._countdown.pause(); },
      resume() { if (ctrl._countdown) ctrl._countdown.resume(); },
      cancel(reason) {
        if (cancelled) return;
        cancelled = true;
        cancelReason = reason || 'cancelled';
        if (ctrl._countdown) ctrl._countdown.stop(cancelReason);
        Array.from(timeouts).forEach((id) => clearTimeout(id));
        timeouts.clear();
        Array.from(intervals).forEach((id) => clearInterval(id));
        intervals.clear();
        Array.from(frames).forEach((entry) => {
          cancelAnimationFrame(entry.id);
          frames.delete(entry);
          entry.resolve(false);
        });
        Array.from(waiters).forEach((entry) => { if (entry.finish) entry.finish(false); });
        waiters.clear();
      },
      countdown(total) {
        return new Promise((resolve) => {
          if (ctrl.cancelled) return resolve('cancelled');
          const cd = {
            total: Math.max(1, total),
            remaining: Math.max(1, total),
            intervalId: 0,
            last: 0,
            finished: false,
            resolve,
          };
          const finish = (reason) => {
            if (cd.finished) return;
            cd.finished = true;
            if (cd.intervalId) {
              clearInterval(cd.intervalId);
              intervals.delete(cd.intervalId);
              cd.intervalId = 0;
            }
            if (ctrl._countdown === cd) ctrl._countdown = null;
            updateTimerBar(reason === 'done' ? 0 : Math.max(0, cd.remaining / cd.total));
            cd.resolve(reason);
          };
          cd.tick = () => {
            if (cd.finished) return;
            if (ctrl.cancelled) return finish(ctrl.reason || 'cancelled');
            if (state.paused) return;
            const now = performance.now();
            cd.remaining -= Math.max(0, now - cd.last);
            cd.last = now;
            if (cd.remaining <= 0) return finish('done');
            updateTimerBar(cd.remaining / cd.total);
          };
          cd.start = () => {
            if (cd.finished || cd.intervalId) return;
            cd.last = performance.now();
            cd.intervalId = setInterval(cd.tick, 50);
            intervals.add(cd.intervalId);
          };
          cd.pause = () => {
            if (cd.finished || !cd.intervalId) return;
            const now = performance.now();
            cd.remaining = Math.max(0, cd.remaining - (now - cd.last));
            cd.last = now;
            clearInterval(cd.intervalId);
            intervals.delete(cd.intervalId);
            cd.intervalId = 0;
            updateTimerBar(cd.remaining / cd.total);
          };
          cd.resume = () => {
            if (cd.finished || state.paused) return;
            cd.start();
          };
          cd.stop = (reason) => {
            if (cd.intervalId) {
              clearInterval(cd.intervalId);
              intervals.delete(cd.intervalId);
              cd.intervalId = 0;
            }
            finish(reason || 'cancelled');
          };
          ctrl._countdown = cd;
          updateTimerBar(1);
          if (!state.paused) cd.start();
        });
      }
    };
    return ctrl;
  }

  async function waitScrollSettle(ctrl, maxMs) {
    const start = performance.now();
    let lastY = window.scrollY;
    let stableFrom = performance.now();
    while (performance.now() - start < maxMs) {
      const cont = await ctrl.wait(45);
      if (!cont) return false;
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 1) {
        if (performance.now() - stableFrom >= 90) return true;
      } else {
        lastY = y;
        stableFrom = performance.now();
      }
    }
    return true;
  }

  /* Finish all heavy generation / canvas work, let two full paint frames pass,
     smooth-scroll the scene to centre, then allow a short settle buffer before
     the reading countdown even starts. */
  async function autoSyncPaint(ctrl, target, alive) {
    const painted = await ctrl.raf2();
    if (!painted || !ctrl.ok(alive)) return false;
    if (target && typeof target.scrollIntoView === 'function') {
      try {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (_) {}
      const settledScroll = await waitScrollSettle(ctrl, 380);
      if (!settledScroll || !ctrl.ok(alive)) return false;
    }
    const settled = await ctrl.wait(AUTO_SETTLE_MS);
    if (!settled || !ctrl.ok(alive)) return false;
    positionAll();
    startTracking(260);
    return true;
  }

  function autoBeatTarget(beat) {
    if (beat.kind === 'sample') {
      const e = $('inDesc');
      return e && e.closest ? (e.closest('.field') || e) : e;
    }
    if (beat.kind === 'generate') return document.querySelector('#results .card') || $('btnGenerate');
    if (beat.kind === 'map') return $('previewCardCanvas') || $('mapCanvas');
    if (beat.kind === 'estimator') return $('estimatorTitle') || document.querySelector('.map-side');
    return null;
  }

  /* ================= welcome modal ================= */
  function renderModal() {
    const t = T();
    const cur = lang();
    modal.innerHTML =
      '<div class="tour-modal-card">' +
        '<div class="tour-modal-lang" role="group" aria-label="Language">' +
          '<button type="button" data-tlang="en" class="' + (cur === 'en' ? 'active' : '') + '">EN</button>' +
          '<button type="button" data-tlang="fa" class="' + (cur === 'fa' ? 'active' : '') + '" lang="fa">دری</button>' +
        '</div>' +
        '<img class="tour-medallion" src="/assets/negaar-medallion.svg" alt="" aria-hidden="true">' +
        '<div class="tour-eyebrow">' + esc(t.eyebrow) + '</div>' +
        '<h2 class="tour-modal-title">' + t.headlineHtml + '</h2>' +
        '<p class="tour-modal-lead">' + esc(t.lead) + '</p>' +
        '<div class="tour-modal-ctas">' +
          '<button type="button" class="tour-modal-primary" id="tourAutoBtn">' + esc(t.autoCta) + '</button>' +
          '<button type="button" class="tour-modal-secondary" id="tourGuideBtn">' + esc(t.guideCta) + '</button>' +
        '</div>' +
        '<button type="button" class="tour-modal-dismiss" id="tourDismissBtn">' + esc(t.dismiss) + '</button>' +
        '<div class="tour-modal-meta">' + esc(t.meta) + '</div>' +
      '</div>';
  }

  function openWelcome() {
    renderModal();
    modal.hidden = false;
    state.modalOpen = true;
    document.body.classList.add('tour-modal-open');
    setTimeout(() => {
      const p = $('tourAutoBtn');
      if (p && state.modalOpen) { try { p.focus(); } catch (_) {} }
    }, 60);
  }
  function closeWelcome() {
    modal.hidden = true;
    state.modalOpen = false;
    document.body.classList.remove('tour-modal-open');
  }

  modal.addEventListener('click', (e) => {
    const langBtn = e.target && e.target.closest ? e.target.closest('[data-tlang]') : null;
    if (langBtn) {
      const want = langBtn.getAttribute('data-tlang');
      const targetBtn = want === 'fa' ? $('langFa') : $('langEn');
      if (targetBtn) targetBtn.click();
      setTimeout(() => { if (state.modalOpen) renderModal(); }, 30);
      return;
    }
    const id = e.target && e.target.id;
    if (id === 'tourAutoBtn') {
      markSeen(); closeWelcome(); startAutoDemo();
    } else if (id === 'tourGuideBtn') {
      markSeen(); closeWelcome(); startGuide();
    } else if (id === 'tourDismissBtn') {
      markSeen(); closeWelcome();
    }
  });

  /* ================= header pill ================= */
  function refreshHeaderPill() {
    const b = $('btnTour');
    if (!b) return;
    const t = T();
    b.textContent = t.pill;
    b.setAttribute('aria-label', t.pill);
  }
  const btnTour = $('btnTour');
  if (btnTour) {
    btnTour.addEventListener('click', () => {
      if (state.active) closeTour();
      openWelcome();
    });
  }

  /* ================= step definitions ================= */
  const STEPS = [
    { id: 1, targets: ['.main'], pad: 10, centerCard: true, noScroll: true },
    {
      id: 2, pad: 8,
      targets: [() => { const e = $('inDesc'); return e && e.closest('.field'); },
                () => { const e = $('inStyle'); return e && e.closest('.field'); }]
    },
    {
      id: 3, pad: 8,
      targets: [() => { const e = $('inSize'); return e && e.closest('.field'); },
                () => { const e = $('paletteSwatches'); return e && e.closest('.field'); },
                () => { const e = $('inDensity'); return e && e.closest('.field'); }]
    },
    { id: 4, pad: 10, targets: [() => document.querySelector('#results .card') || $('btnGenerate')] },
    { id: 5, targets: ['#previewCardCanvas'], pad: 10 },
    { id: 6, targets: ['.map-side'], pad: 8 },
    { id: 7, pad: 8, centerCard: true, noScroll: true,
      targets: [() => document.querySelector('#studioNav a[href="/heritage.html"]')] }
  ];

  function visible(el) {
    if (!el) return false;
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }
  function resolveTargets(def) {
    const out = [];
    for (const sel of def.targets) {
      let el = null;
      try {
        el = typeof sel === 'string' ? document.querySelector(sel) : sel();
      } catch (_) { el = null; }
      if (visible(el)) out.push(el);
    }
    return out;
  }
  function unionRect(els) {
    if (!els.length) return null;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const el of els) {
      const q = el.getBoundingClientRect();
      if (q.width <= 0 || q.height <= 0) continue;
      l = Math.min(l, q.left); t = Math.min(t, q.top);
      r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    }
    if (!isFinite(l)) return null;
    return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t };
  }

  /* ================= card rendering ================= */
  function renderCard() {
    if (!state.active) return;
    const t = T();
    const idx = clamp(state.step, 1, 7);
    const finale = idx === 7;
    const auto = !!state.autoPlaying;
    state.renderedStep = idx;
    const d = finale ? t.heritage : t.steps[idx - 1];
    card.classList.toggle('tour-auto-active', auto);
    card.classList.toggle('tour-paused', auto && !!state.paused);

    let actionHtml = '';
    if (finale) {
      actionHtml =
        '<div class="tour-actions tour-heritage-actions">' +
          '<a class="tour-action tour-heritage-cta" id="tourHeritageCta" href="/heritage.html">' + esc(t.heritage.cta) + '</a>' +
        '</div>' +
        '<p class="tour-heritage-note">' + esc(t.heritage.note) + '</p>';
    } else if (d.act && !auto) {
      const label = d.act === 'loupe' ? (S.loupeOn ? t.loupeOn : t.loupeOff) : d.action;
      const ghost = d.act === 'regen' || d.act === 'loupe' ? ' tour-action-ghost' : '';
      actionHtml = '<div class="tour-actions"><button type="button" class="tour-action' + ghost +
        '" data-act="' + d.act + '">' + esc(label) + '</button></div>';
    }

    const segTotal = finale ? 7 : 6;
    let segs = '';
    for (let i = 1; i <= segTotal; i++) {
      const cls = finale ? (i === 7 ? 'active' : 'done') : (i < idx ? 'done' : (i === idx ? 'active' : ''));
      segs += '<span class="tour-seg ' + cls + '"></span>';
    }
    const backArrow = isRTL() ? '→' : '←';
    const nextArrow = isRTL() ? '←' : '→';
    const nextLabel = idx === 6 ? t.finish : t.next;

    let contentHtml;
    if (finale) {
      contentHtml =
        '<div class="tour-heritage-media"><img src="/assets/sidebar-heritage.jpg" alt="" loading="lazy"></div>' +
        '<div class="tour-heritage-eyebrow">' + esc(t.heritage.eyebrow) + '</div>' +
        '<h3 class="tour-title">' + esc(d.title) + '</h3>' +
        '<p class="tour-body">' + esc(d.body) + '</p>' +
        '<ul class="tour-heritage-list">' +
          d.bullets.map((b) => '<li>' + esc(b) + '</li>').join('') +
        '</ul>' +
        actionHtml;
    } else {
      contentHtml =
        '<h3 class="tour-title">' + esc(d.title) + '</h3>' +
        '<p class="tour-body">' + esc(d.body) + '</p>' +
        actionHtml;
    }

    let footerHtml;
    if (auto) {
      const autoNextLabel = finale ? t.finishArrow : t.nextStep;
      const pauseLabel = state.paused ? t.resume : t.pause;
      footerHtml =
        '<div class="tour-footer tour-footer-auto">' +
          '<button type="button" class="tour-link" id="tourSkip">' + esc(t.skip) + '</button>' +
          '<div class="tour-nav tour-auto-nav">' +
            '<button type="button" class="tour-btn tour-btn-pause" id="tourPause" aria-pressed="' + (state.paused ? 'true' : 'false') + '">' + esc(pauseLabel) + '</button>' +
            '<button type="button" class="tour-btn tour-btn-next" id="tourNext">' + esc(autoNextLabel) + '</button>' +
          '</div>' +
        '</div>';
    } else if (finale) {
      footerHtml =
        '<div class="tour-footer">' +
          '<button type="button" class="tour-link" id="tourSkip">' + esc(t.close) + '</button>' +
          '<div class="tour-nav">' +
            '<button type="button" class="tour-btn tour-btn-next" id="tourNext">' + esc(t.finishArrow) + '</button>' +
          '</div>' +
        '</div>';
    } else {
      footerHtml =
        '<div class="tour-footer">' +
          '<button type="button" class="tour-link" id="tourSkip">' + esc(t.skip) + '</button>' +
          '<div class="tour-nav">' +
            '<button type="button" class="tour-btn" id="tourBack"' + (idx === 1 ? ' disabled' : '') + '>' + backArrow + ' ' + esc(t.back) + '</button>' +
            '<button type="button" class="tour-btn tour-btn-next" id="tourNext">' + esc(nextLabel) + ' ' + nextArrow + '</button>' +
          '</div>' +
        '</div>';
    }

    card.innerHTML =
      '<div class="tour-timer" id="tourTimer" role="progressbar" aria-label="Step time remaining" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="tour-timer-fill" id="tourTimerFill"></div></div>' +
      '<div class="tour-card-top">' +
        '<div class="tour-progress" role="progressbar" aria-valuemin="1" aria-valuemax="' + segTotal + '" aria-valuenow="' + idx + '">' + segs + '</div>' +
        '<span class="tour-badge">' + esc(finale ? t.heritage.badge : t.stepOf(idx, 6)) + '</span>' +
      '</div>' +
      contentHtml +
      footerHtml;

    const back = card.querySelector('#tourBack');
    const next = card.querySelector('#tourNext');
    const skip = card.querySelector('#tourSkip');
    const pause = card.querySelector('#tourPause');
    if (back) back.addEventListener('click', () => { if (state.step > 1) goStep(state.step - 1); });
    if (next) next.addEventListener('click', () => {
      if (state.autoPlaying) { advanceAutoBeat(); return; }
      if (finale) { closeTour(true); return; }
      if (state.step >= 6) finishGuide();
      else goStep(state.step + 1);
    });
    if (skip) skip.addEventListener('click', () => {
      if (state.autoPlaying) markSeen();
      closeTour(true);
    });
    if (pause) pause.addEventListener('click', () => toggleAutoPause());

    const cta = card.querySelector('#tourHeritageCta');
    if (cta) cta.addEventListener('click', () => {
      markSeen();
      closeTour(true);
    });

    card.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const act = btn.getAttribute('data-act');
        if (act === 'sample') {
          btn.disabled = true;
          await fillHeratiSample(1300);
          if (!state.active) return;
          renderCard();
          startTracking();
          const nx = card.querySelector('#tourNext');
          if (nx) { try { nx.focus({ preventScroll: true }); } catch (_) {} }
        } else if (act === 'regen') {
          triggerGenerate();
        } else if (act === 'loupe') {
          const l = $('btnLoupe');
          if (l) l.click();
          renderCard();
          positionAll();
        } else if (act === 'finish') {
          finishGuide();
        }
      });
    });

    if (auto) {
      refreshAutoControls();
      const cd = activeBeatCtrl && activeBeatCtrl._countdown;
      updateTimerBar(cd && !cd.finished ? cd.remaining / cd.total : 1);
    }
  }

  function renderAutoPill() {
    const el = $('tourAutoPillText');
    if (el) el.textContent = state.paused ? T().autoPaused : T().autoPill;
    autoPill.classList.toggle('paused', !!state.paused);
  }
  function showAutoPill(show) {
    autoPill.hidden = !show;
    if (show) renderAutoPill();
  }

  /* ================= positioning engine ================= */
  const dims = {
    top: overlay.querySelector('[data-part="top"]'),
    bottom: overlay.querySelector('[data-part="bottom"]'),
    left: overlay.querySelector('[data-part="left"]'),
    right: overlay.querySelector('[data-part="right"]')
  };
  const ring = $('tourRing');

  function setBox(el, x, y, w, h) {
    if (!el) return;
    el.style.left = Math.round(x) + 'px';
    el.style.top = Math.round(y) + 'px';
    el.style.width = Math.max(0, Math.round(w)) + 'px';
    el.style.height = Math.max(0, Math.round(h)) + 'px';
  }

  function positionAll() {
    if (!state.active) return;
    const def = STEPS[clamp(state.step, 1, 6) - 1];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw <= 720;
    const els = resolveTargets(def);
    const raw = unionRect(els);

    let spot = null;
    let frameSpot = null;
    if (raw) {
      const x = clamp(raw.left - def.pad, 8, vw - 8);
      const y = clamp(raw.top - def.pad, 8, vh - 8);
      const w = Math.max(0, Math.min(raw.right + def.pad, vw - 8) - x);
      const h = Math.max(0, Math.min(raw.bottom + def.pad, vh - 8) - y);
      if (w > 6 && h > 6) frameSpot = { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h };
    }
    if (!def.centerCard) spot = frameSpot;

    if (!spot) {
      // Full atmospheric dim; for "The Vision" a gold frame still outlines the Studio workspace.
      setBox(dims.top, 0, 0, vw, vh);
      setBox(dims.bottom, 0, 0, 0, 0);
      setBox(dims.left, 0, 0, 0, 0);
      setBox(dims.right, 0, 0, 0, 0);
      if (frameSpot) {
        ring.style.display = 'block';
        ring.classList.toggle('tour-ring-centered', true);
        setBox(ring, frameSpot.left, frameSpot.top, frameSpot.width, frameSpot.height);
      } else {
        ring.style.display = 'none';
      }
    } else {
      setBox(dims.top, 0, 0, vw, spot.top);
      setBox(dims.bottom, 0, spot.bottom, vw, Math.max(0, vh - spot.bottom));
      setBox(dims.left, 0, spot.top, spot.left, spot.height);
      setBox(dims.right, spot.right, spot.top, Math.max(0, vw - spot.right), spot.height);
      ring.style.display = 'block';
      ring.classList.toggle('tour-ring-centered', false);
      setBox(ring, spot.left, spot.top, spot.width, spot.height);
    }

    // card placement
    card.classList.toggle('tour-card-mobile', mobile);
    if (mobile) {
      card.style.left = '';
      card.style.top = '';
      return;
    }
    const cw = card.offsetWidth || 392;
    const ch = card.offsetHeight || 320;
    const pad = 12;
    if (def.centerCard || !spot) {
      const left = Math.round((vw - cw) / 2);
      const top = Math.round(Math.max(pad + 8, (vh - ch) / 2 - 24));
      card.style.left = left + 'px';
      card.style.top = top + 'px';
      return;
    }
    const spaceBelow = vh - spot.bottom - pad;
    const spaceAbove = spot.top - pad;
    const spaceRight = vw - spot.right - pad;
    const spaceLeft = spot.left - pad;
    let left = 0, top = 0, placed = false;
    if (spaceBelow >= ch + 10) {
      left = clamp(spot.left + spot.width / 2 - cw / 2, pad, vw - cw - pad);
      top = spot.bottom + 14;
      placed = true;
    } else if (spaceAbove >= ch + 10) {
      left = clamp(spot.left + spot.width / 2 - cw / 2, pad, vw - cw - pad);
      top = spot.top - ch - 14;
      placed = true;
    } else if (Math.max(spaceRight, spaceLeft) >= cw + 8) {
      // Use the roomier side; respects RTL naturally because it is geometry-based.
      if (spaceRight >= spaceLeft) {
        left = spot.right + 16;
        top = clamp(spot.top + spot.height / 2 - ch / 2, pad, vh - ch - pad);
      } else {
        left = spot.left - cw - 16;
        top = clamp(spot.top + spot.height / 2 - ch / 2, pad, vh - ch - pad);
      }
      placed = true;
    }
    if (!placed) {
      left = clamp(spot.left + spot.width / 2 - cw / 2, pad, vw - cw - pad);
      top = clamp(vh - ch - pad, pad, vh - ch - pad);
    }
    card.style.left = Math.round(left) + 'px';
    card.style.top = Math.round(top) + 'px';
  }

  /* smooth-scroll the target into a comfortable zone, then track its position */
  let trackUntil = 0;
  let trackFrame = 0;
  let trackingActive = false;

  function scrollToTarget() {
    const def = STEPS[clamp(state.step, 1, 6) - 1];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw <= 720;
    card.classList.toggle('tour-card-mobile', mobile);
    if (def.noScroll) {
      if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: mobile ? 'auto' : 'smooth' });
      return !mobile && window.scrollY > 2;
    }
    const els = resolveTargets(def);
    const raw = unionRect(els);
    if (!raw) return false;
    let desiredY;
    if (mobile) {
      /* Keep the whole spotlight above the bottom-sheet coach card when it fits,
         so controls are never hidden behind the card on a phone. */
      const ch = card.offsetHeight || 0;
      const avail = Math.max(160, vh - ch - 20);
      desiredY = raw.height <= avail - 16 ? Math.max(12, (avail - raw.height) / 2) : 12;
    } else {
      desiredY = vh * 0.40;
    }
    const targetTop = window.scrollY + raw.top - desiredY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const top = clamp(targetTop, 0, maxScroll);
    if (Math.abs(top - window.scrollY) <= 2) return false;
    if (mobile) {
      /* Immediate jump on mobile: no long smooth-scroll animation or scroll
         observer work while the spotlight is being positioned. */
      window.scrollTo(0, top);
      return false;
    }
    window.scrollTo({ top, behavior: 'smooth' });
    return true;
  }

  function startTracking(duration) {
    trackUntil = performance.now() + (duration || EASE_MS + 350);
    if (!trackingActive) {
      trackingActive = true;
      overlay.classList.add('tour-tracking');
      trackFrame = requestAnimationFrame(trackLoop);
    }
  }
  function trackLoop(now) {
    positionAll();
    if (now < trackUntil) {
      trackFrame = requestAnimationFrame(trackLoop);
    } else {
      trackingActive = false;
      overlay.classList.remove('tour-tracking');
      positionAll();
    }
  }
  function stopTracking() {
    trackingActive = false;
    trackUntil = 0;
    if (trackFrame) { cancelAnimationFrame(trackFrame); trackFrame = 0; }
    overlay.classList.remove('tour-tracking');
  }

  /* rAF-throttled repositioning: scroll/resize bursts never stack up layout reads */
  let posRaf = 0;
  function schedulePosition() {
    if (posRaf) return;
    posRaf = requestAnimationFrame(() => {
      posRaf = 0;
      if (state.active && !trackingActive) positionAll();
    });
  }
  window.addEventListener('scroll', schedulePosition, { passive: true });
  window.addEventListener('resize', schedulePosition);

  /* ================= sample injection + generation helpers ================= */
  function setSelect(id, value) {
    const el = $(id);
    if (!el) return;
    el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function setRange(id, value) {
    const el = $(id);
    if (!el) return;
    el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function typeInto(el, text, ms, shouldContinue) {
    return new Promise((resolve) => {
      const start = performance.now();
      let lastLen = -1;
      el.focus({ preventScroll: true });
      (function tick(now) {
        if (shouldContinue && !shouldContinue()) {
          el.value = text;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          return resolve(false);
        }
        const p = clamp((now - start) / ms, 0, 1);
        const n = Math.round(text.length * p);
        if (n !== lastLen) { el.value = text.slice(0, n); lastLen = n; }
        if (p < 1) return requestAnimationFrame(tick);
        el.value = text;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        resolve(true);
      })(start);
    });
  }

  async function fillHeratiSample(animateMs, shouldContinue) {
    if ($('view-design').hidden) showTab('design');
    const desc = $('inDesc');
    if (!desc) return;
    // palette first so colour families parsed from the brief are not overwritten
    setSelect('inPalette', 'traditional');
    const prompt = T().samplePrompt;
    if (animateMs > 0) {
      await typeInto(desc, prompt, animateMs, shouldContinue);
    } else {
      desc.value = prompt;
      desc.dispatchEvent(new Event('input', { bubbles: true }));
    }
    setSelect('inStyle', 'herati');
    setSelect('inSize', '120x180');
    setSelect('inDensity', '80');
    setRange('inComplexity', 72);
    setSelect('inBorderStyle', 'hashieh_rosette');
    setSelect('inCorner', 'square_rosette');
    setRange('inBorderWidth', 14);
    // release focus so keyboard shortcuts (→/←/Esc) work again immediately
    if (document.activeElement === desc) { try { desc.blur(); } catch (_) {} }
  }

  function triggerGenerate() {
    const btn = $('btnGenerate');
    if (!btn || btn.disabled) return;
    btn.click();
  }

  function cardsReady() {
    const cards = document.querySelectorAll('#results .card');
    const btn = $('btnGenerate');
    return cards.length > 0 && btn && !btn.disabled;
  }

  async function ensureGenerated(opts) {
    const force = opts && opts.force;
    if (!force && S.designs && S.designs.length) return true;
    if ($('view-design').hidden) showTab('design');
    const btn = $('btnGenerate');
    if (!btn) return false;
    if (!btn.disabled) btn.click();
    return waitFor(cardsReady, (opts && opts.timeout) || 8000, opts && opts.continueWhen);
  }

  async function ensureWeavingMap(opts) {
    if (!S.designs || !S.designs.length) {
      const still = opts && opts.continueWhen;
      let ok;
      if (state.autoPlaying) {
        // Auto-demo never triggers a second synthesis here — just briefly await the one already running.
        ok = await waitFor(() => S.designs && S.designs.length, AUTO_MAX_GEN_MS, still);
      } else {
        ok = await ensureGenerated(opts);
      }
      if (!ok) return false;
    }
    const viewMap = $('view-map');
    if (!viewMap || viewMap.hidden || $('mapWrap').hidden || !S.map) {
      const firstMap = document.querySelector('#results .card .mkmap');
      if (firstMap) firstMap.click();
    }
    return waitFor(() => {
      const w = $('mapWrap');
      return w && !w.hidden && W_isVisible();
    }, state.autoPlaying ? AUTO_MAX_GEN_MS : 5000, opts && opts.continueWhen);
  }
  function W_isVisible() {
    const c = $('previewCardCanvas');
    return !!(c && visible(c));
  }

  function fillEstimatorDemo() {
    const setIfEmpty = (id, val) => {
      const el = $(id);
      if (!el || el.value !== '') return;
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setIfEmpty('estGramsPer1k', '200');
    setIfEmpty('estKnotsPerDay', '3000');
    setIfEmpty('estYarnRate', '100');
    setIfEmpty('estLaborRate', '300');
  }

  /* ================= tour flow ================= */
  async function goStep(n, opts) {
    opts = opts || {};
    n = clamp(n, 1, 7);
    const seq = ++state.seq;
    state.step = n;
    const isAuto = state.autoPlaying;
    const still = () => seq === state.seq;

    if (n <= 4) {
      if ($('view-design').hidden) showTab('design');
    }

    // Paint the step card immediately for every step — never wait on map drawing,
    // scroll animation or generation before updating the UI.
    renderCard();
    card.hidden = false;
    overlay.hidden = false;
    if (!opts.deferScroll) {
      const smooth = scrollToTarget();
      positionAll();
      startTracking(smooth ? EASE_MS + 350 : 320);
    } else {
      positionAll();
    }

    if (n === 5 || n === 6) {
      await ensureWeavingMap({ continueWhen: still, force: false });
      if (!still()) return;
      if (n === 6) {
        // finale: reveal the exports + Production Estimator inside the map side panel
        const side = document.querySelector('.map-side');
        if (side) side.scrollTop = side.scrollHeight;
      }
      if (!opts.deferScroll) {
        const smooth2 = scrollToTarget();
        positionAll();
        startTracking(smooth2 ? EASE_MS + 350 : 320);
      }
    }

    if (n === 4 && !isAuto && (!S.designs || !S.designs.length)) {
      // Interactive guide: paint the step + spinner first, then synthesize with a hard cap
      // so the card never appears frozen on slower phones.
      await nextFrame(still);
      if (!still()) return;
      triggerGenerate();
      await waitFor(cardsReady, GUIDE_GEN_MAX_MS, still);
      if (!still()) return;
      positionAll();
    }
  }

  function cleanupAuto() {
    state.paused = false;
    state.autoBeatToken = (state.autoBeatToken || 0) + 1;
    if (activeBeatCtrl) {
      activeBeatCtrl.cancel('stop');
      activeBeatCtrl = null;
    }
  }

  function toggleAutoPause() {
    if (!state.autoPlaying) return;
    state.paused = !state.paused;
    if (activeBeatCtrl) {
      if (state.paused) activeBeatCtrl.pause();
      else activeBeatCtrl.resume();
    }
    refreshAutoControls();
    renderAutoPill();
  }

  function advanceAutoBeat() {
    if (!state.autoPlaying) return;
    state.paused = false;
    state.seq++;
    if (activeBeatCtrl) activeBeatCtrl.cancel('next');
    refreshAutoControls();
    renderAutoPill();
  }

  async function startGuide() {
    state.autoPlaying = false;
    state.autoRun++;
    cleanupAuto();
    state.active = true;
    showAutoPill(false);
    card.hidden = false;
    overlay.hidden = false;
    await goStep(1);
  }

  function stopAuto() {
    if (!state.autoPlaying) return;
    state.autoPlaying = false;
    state.autoRun++;
    state.seq++;
    cleanupAuto();
    // keep state aligned with whatever card content is actually on screen
    if (state.renderedStep) state.step = state.renderedStep;
    showAutoPill(false);
    stopTracking();
    renderCard();
    positionAll();
  }

  const AUTO_BEATS = [
    { step: 2, kind: 'sample' },
    { step: 4, kind: 'generate' },
    { step: 5, kind: 'map' },
    { step: 6, kind: 'estimator' },
    { step: 7, kind: 'heritage' }
  ];

  async function runAutoBeat(beat, ctrl, alive) {
    await goStep(beat.step, { auto: true, deferScroll: true });
    if (!ctrl.ok(alive)) return false;

    if (beat.kind === 'sample') {
      await fillHeratiSample(1200, () => !ctrl.cancelled && alive());
      if (!ctrl.ok(alive)) return false;
    } else if (beat.kind === 'generate') {
      // Let the step card paint first, then run the heavy synthesis and wait
      // until every result canvas is generated before the reading timer starts.
      const pre = await ctrl.raf();
      if (!pre || !ctrl.ok(alive)) return false;
      triggerGenerate();
      await ctrl.waitFor(cardsReady, AUTO_MAX_GEN_MS);
      if (!ctrl.ok(alive)) return false;
    } else if (beat.kind === 'map') {
      const loupe = $('btnLoupe');
      if (loupe && !S.loupeOn) loupe.click();
      renderCard();
      if (!ctrl.ok(alive)) return false;
      positionAll();
    } else if (beat.kind === 'estimator') {
      fillEstimatorDemo();
      renderCard();
      if (!ctrl.ok(alive)) return false;
      positionAll();
    }

    const target = beat.kind === 'heritage' ? null : autoBeatTarget(beat);
    if (!await autoSyncPaint(ctrl, target, alive)) return false;
    if (!ctrl.ok(alive)) return false;
    const duration = beat.kind === 'heritage' ? AUTO_FINALE_MS : AUTO_STEP_MS;
    const result = await ctrl.countdown(duration);
    return result === 'done';
  }

  async function startAutoDemo() {
    if (state.active) closeTour();
    state.active = true;
    state.autoPlaying = true;
    state.paused = false;
    state.autoBeat = 0;
    state.autoBeatToken = (state.autoBeatToken || 0) + 1;
    const run = ++state.autoRun;
    const alive = () => run === state.autoRun && state.active && state.autoPlaying;
    overlay.hidden = false;
    card.hidden = false;
    showAutoPill(true);
    if (state.modalOpen) closeWelcome();

    for (let i = 0; i < AUTO_BEATS.length; i++) {
      if (!alive()) return;
      state.autoBeat = i;
      const ctrl = createBeatController(run, ++state.autoBeatToken);
      activeBeatCtrl = ctrl;
      try {
        await runAutoBeat(AUTO_BEATS[i], ctrl, alive);
      } catch (_) {
        // Keep the guided demo resilient: move to the next beat instead of
        // surfacing an unhandled rejection to international guests.
      }
      if (activeBeatCtrl === ctrl) activeBeatCtrl = null;
      ctrl.cancel('dispose');
      if (!alive()) return;
    }
    if (alive()) finishAutoDemo();
  }

  function finishAutoDemo() {
    if (!state.autoPlaying) return;
    state.autoPlaying = false;
    state.autoRun++;
    cleanupAuto();
    markSeen();
    closeTour(true);
    toast(T().toastDemoDone);
  }

  function finishGuide() {
    markSeen();
    closeTour(true);
    showTab('design');
    const desc = $('inDesc');
    if (desc) {
      desc.value = '';
      desc.dispatchEvent(new Event('input', { bubbles: true }));
      try { desc.focus({ preventScroll: true }); } catch (_) {}
    }
    toast(T().toastGuideDone);
  }

  function closeTour(silent) {
    state.active = false;
    state.autoPlaying = false;
    state.paused = false;
    state.seq++;
    state.autoRun++;
    cleanupAuto();
    overlay.hidden = true;
    card.hidden = true;
    card.classList.remove('tour-auto-active', 'tour-paused');
    showAutoPill(false);
    stopTracking();
    document.body.classList.remove('tour-modal-open');
  }

  /* click outside the tour card during auto-demo → take manual control */
  document.addEventListener('pointerdown', (e) => {
    if (!state.autoPlaying) return;
    const target = e.target;
    if (target && target.closest && target.closest('.tour-card, #tourAutoPill')) return;
    stopAuto();
  }, true);

  /* ================= keyboard shortcuts ================= */
  document.addEventListener('keydown', (e) => {
    if (state.modalOpen) {
      if (e.key === 'Escape') { markSeen(); closeWelcome(); }
      return;
    }
    if (!state.active) return;
    if (e.key === 'Escape') { closeTour(true); return; }
    const tag = (e.target && e.target.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    const forwardKey = isRTL() ? 'ArrowLeft' : 'ArrowRight';
    const backKey = isRTL() ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === forwardKey) {
      e.preventDefault();
      if (state.autoPlaying) return;
      if (state.step >= 6) finishGuide(); else goStep(state.step + 1);
    } else if (e.key === backKey) {
      e.preventDefault();
      if (state.autoPlaying) return;
      if (state.step > 1) goStep(state.step - 1);
    }
  });

  /* ================= localization observer ================= */
  function refreshLanguage() {
    refreshHeaderPill();
    if (state.modalOpen) renderModal();
    if (state.active) {
      renderCard();
      positionAll();
    }
    if (state.autoPlaying) {
      refreshAutoControls();
      renderAutoPill();
    }
  }
  try {
    const obs = new MutationObserver(() => refreshLanguage());
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
  } catch (_) {}
  $('langEn') && $('langEn').addEventListener('click', () => setTimeout(refreshLanguage, 0));
  $('langFa') && $('langFa').addEventListener('click', () => setTimeout(refreshLanguage, 0));

  /* ================= init ================= */
  refreshHeaderPill();
  if (!hasSeen()) {
    setTimeout(() => {
      if (!hasSeen() && !state.active) openWelcome();
    }, 320);
  }

  /* small demo-day integration surface */
  window.NEGAAR_TOUR = {
    startGuide,
    startAutoDemo,
    openWelcome,
    closeTour,
    reset() {
      try { localStorage.removeItem(SEEN_KEY); } catch (_) {}
      closeTour(true);
      openWelcome();
    },
    isActive() { return state.active; },
    isAutoPlaying() { return state.autoPlaying; },
    isPaused() { return state.paused; },
    getStep() { return state.step; }
  };
})();
