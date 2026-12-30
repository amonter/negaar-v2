/* NEGAAR Carpet AI — controller: UI, state, i18n, map view, downloads */
'use strict';

(function () {
  /* ================= state ================= */
  const S = {
    lang: localStorage.getItem('negaar-lang') || 'en',
    designs: [],
    count: 5,
    paletteKind: 'traditional',
    style: '',
    sizeCm: [80, 120],
    complexity: 0.55,
    colors: PALETTES.traditional.slice(),
    map: null,          // current design state shown in map view
    mapW: null, mapH: null,
    mapColors: null,    // recolored yarn palette (null = original)
    origin: [],
    roles: null,        // D2: semantic color groups for the current design
    colorways: [],      // D3: saved colorways of the CURRENT design (persisted per design)
    cwSeq: 0,           // D3: auto-name counter per design
    activeCw: 'origin', // D3: 'origin' | colorway id | null (unsaved edits)
    fromRefine: false,
    densityKpsi: null,  // TASK02: planned knot density (null = legacy detail-driven plan)
    textilePreview: true, // P0: woven textile preview vs flat weaving grid
    loupeOn: false,       // P0: 1:1 knot inspection mode
    loupeAt: [0, 0],
    mapZoom: 'fit',       // 'fit' | numeric multiplier (1 = 100%, 2 = 200%)
    mapCell: 2,
    border: { borderStyle: 'hashieh_rosette', borderWidthRatio: 0.14, cornerSolution: 'square_rosette' },
  };
  const BORDER_STYLES = [
    ['hashieh_rosette', 'borderHashieh'], ['zanjireh_chain', 'borderZanjireh'],
    ['hooked_diamonds', 'borderHooked'], ['plain', 'borderPlain'],
  ];
  const CORNER_SOLUTIONS = [
    ['square_rosette', 'cornerSquare'], ['stepped_l', 'cornerStepped'], ['plain', 'cornerPlain'],
  ];

  const $ = (id) => document.getElementById(id);
  const T = () => I18N[S.lang];

  /* ================= i18n ================= */
  function applyLang() {
    const fa = S.lang === 'fa';
    document.documentElement.lang = fa ? 'fa' : 'en';
    document.documentElement.dir = fa ? 'rtl' : 'ltr';
    $('langEn').classList.toggle('active', !fa);
    $('langFa').classList.toggle('active', fa);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (I18N[S.lang][k] && el.children.length === 0) el.textContent = I18N[S.lang][k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      const k = el.getAttribute('data-i18n-ph');
      if (I18N[S.lang][k]) el.placeholder = I18N[S.lang][k];
    });
    buildSelects();
    if ($('btnRestore')) $('btnRestore').textContent = T().restoreDesign;
    if (S.map) openMap(S.map, { keepView: true });
    renderTextileToggle();
    /* Re-render visible result cards so dynamic pattern subtitles follow the UI language. */
    if (S.designs.length && $('results') && !$('results').hidden) renderCards();
  }

  $('langEn').addEventListener('click', () => { S.lang = 'en'; localStorage.setItem('negaar-lang', 'en'); applyLang(); });
  $('langFa').addEventListener('click', () => { S.lang = 'fa'; localStorage.setItem('negaar-lang', 'fa'); applyLang(); });

  /* ================= selects ================= */
  const HERITAGE = (typeof HERITAGE_RECORDS !== 'undefined') ? HERITAGE_RECORDS : [];
  const TRAD_STYLES = HERITAGE.map((r) => [r.id, r.id]);
  const LEGACY_STYLES = [
    ['gul', 'gul'], ['filpai', 'filpai'], ['boteh', 'boteh'],
    ['lachak', 'lachak'], ['geometric', 'geometric'],
    ['modern', 'modern'], ['kilim', 'kilim'], ['bam', 'bam'], ['floral', 'floral'],
  ];
  const STYLES = [['', 'auto']].concat(TRAD_STYLES, LEGACY_STYLES);
  const TRAD_PALETTE_KEYS = HERITAGE.map((r) => r.id);
  const LEGACY_PALETTE_KEYS = ['traditional', 'gulred', 'sistani', 'modern', 'moderncool', 'pastel', 'custom'];
  const PAL_LABELS = {
    herati: 'paletteHerati', khal_mohammadi: 'paletteKhalMohammadi', aqcha: 'paletteAqcha',
    chobi: 'paletteChobi', maimana: 'paletteMaimana', baluchi: 'paletteBaluchi',
    hazaragi: 'paletteHazaragi', soumak: 'paletteSoumak', badakhshan: 'paletteBadakhshan',
    mamluk: 'paletteMamluk', kandahari: 'paletteKandahari', mazar_silk: 'paletteMazarSilk',
    traditional: 'paletteTraditional', gulred: 'paletteGulRed', sistani: 'paletteSistani',
    modern: 'paletteModern', moderncool: 'paletteModern2', pastel: 'palettePastel',
    custom: 'paletteCustom',
  };
  const SIZES = [[40, 60], [80, 120], [80, 300], [120, 180], [200, 300], [250, 350], [300, 400], ['custom']];
  let paletteTouched = false;

  function legacyStyleLabel(v, t) {
    const d = t['d_' + v] || v;
    return d.split('—')[0].split(':')[0];
  }
  /* Selecting a documented tradition (or typing its name) syncs the matching
     botanical dye palette until the user picks a palette manually. */
  function applyTraditionPalette(styleId) {
    if (paletteTouched || !styleId || !isHeritagePalette(styleId)) return false;
    if (S.paletteKind === styleId) return false;
    S.paletteKind = styleId;
    S.colors = (PALETTES[styleId] || PALETTES.traditional).slice();
    if ($('inPalette')) $('inPalette').value = styleId;
    renderSwatches();
    return true;
  }

  function buildSelects() {
    const t = T();
    const fa = S.lang === 'fa';
    const st = $('inStyle');
    const autoOpt = `<option value="">${t.autoStyle || 'Engine picks the best fit'}</option>`;
    const tradOpts = HERITAGE.map((r) =>
      `<option value="${r.id}">${fa ? r.name_fa : r.name_en}</option>`).join('');
    const legacyOpts = LEGACY_STYLES.map(([v]) =>
      `<option value="${v}">${legacyStyleLabel(v, t)}</option>`).join('');
    st.innerHTML = autoOpt +
      `<optgroup label="${t.styleGroupTraditions || 'Documented Afghan traditions'}">${tradOpts}</optgroup>` +
      `<optgroup label="${t.styleGroupLegacy || 'Classic studio motifs'}">${legacyOpts}</optgroup>`;
    st.value = S.style;

    const pa = $('inPalette');
    const palOpts = (keys) => keys.map((k) =>
      `<option value="${k}">${t[PAL_LABELS[k]] || k}</option>`).join('');
    pa.innerHTML =
      `<optgroup label="${t.paletteGroupTraditions || 'Botanical dye palettes'}">${palOpts(TRAD_PALETTE_KEYS)}</optgroup>` +
      `<optgroup label="${t.paletteGroupLegacy || 'Classic palettes'}">${palOpts(LEGACY_PALETTE_KEYS)}</optgroup>`;
    pa.value = S.paletteKind;

    const sz = $('inSize');
    sz.innerHTML = SIZES.map(([w, h]) =>
      h ? `<option value="${w}x${h}">${w} × ${h} ${t.cm}</option>`
        : `<option value="custom">${S.lang === 'fa' ? 'اندازهٔ دلخواه' : 'Custom size'}</option>`).join('');
    const cur = S.sizeCm.join('x');
    sz.value = SIZES.some(([w, h]) => h && `${w}x${h}` === cur) ? cur : 'custom';
    $('customSize').classList.toggle('hidden', sz.value !== 'custom');

    // count segment
    document.querySelectorAll('#inCount button').forEach((b) => {
      b.classList.toggle('active', +b.dataset.n === S.count);
    });
    $('complexityVal').textContent = Math.round(S.complexity * 100) + '%';
    // P1: border controls
    const bs = $('inBorderStyle');
    if (bs) {
      bs.innerHTML = BORDER_STYLES.map(([v, k]) => `<option value="${v}">${t[k] || v}</option>`).join('');
      bs.value = S.border.borderStyle;
    }
    const cs = $('inCorner');
    if (cs) {
      cs.innerHTML = CORNER_SOLUTIONS.map(([v, k]) => `<option value="${v}">${t[k] || v}</option>`).join('');
      cs.value = S.border.cornerSolution;
    }
    if ($('inBorderWidth')) {
      $('inBorderWidth').value = Math.round(S.border.borderWidthRatio * 100);
      $('borderWidthVal').textContent = Math.round(S.border.borderWidthRatio * 100) + '%';
    }
    buildDensitySelect();
    renderSwatches();
  }

  /* ================= palette swatches ================= */
  function renderSwatches() {
    const box = $('paletteSwatches');
    box.innerHTML = '';
    S.colors.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.style.background = c;
      b.dataset.name = c.toUpperCase();
      b.title = c.toUpperCase();
      b.addEventListener('click', () => colorPicker(c, (hex) => { paletteTouched = true; S.colors[i] = hex; renderSwatches(); toast(hex.toUpperCase()); }));
      box.appendChild(b);
    });
  }

  /* TASK02: knot-density select — independent of the detail level.
     Options map to planned kpsi; 'auto' keeps the legacy detail-driven
     behavior byte-for-byte. The hint labels density as a PLAN, not a
     verified weaving specification. */
  const DENSITY_OPTS = [[null, 'densityAuto'], [25, '25'], [40, '40'], [60, '60'], [80, '80']];
  function buildDensitySelect() {
    const sel = $('inDensity');
    if (!sel) return;
    sel.innerHTML = DENSITY_OPTS.map(([v, lbl]) => {
      const t = T();
      const name = lbl === 'densityAuto' ? t.densityAuto : lbl;
      return `<option value="${v === null ? '' : v}">${name}</option>`;
    }).join('');
    sel.value = S.densityKpsi == null ? '' : String(S.densityKpsi);
  }

  function colorPicker(current, cb) {
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.value = current;
    inp.style.cssText = 'position:fixed;left:-100px;top:-100px;width:1px;height:1px;';
    document.body.appendChild(inp);
    inp.addEventListener('change', () => { cb(inp.value); inp.remove(); });
    inp.addEventListener('blur', () => setTimeout(() => inp.remove(), 300));
    inp.click();
  }

  /* ================= form wiring ================= */
  $('inDesc').addEventListener('input', (e) => {
    const parsed = parseDescription(e.target.value);
    if (parsed.style && parsed.style !== S.style) {
      S.style = parsed.style;
      $('inStyle').value = parsed.style;
      applyTraditionPalette(parsed.style);
    }
    if (parsed.colors.length && !isHeritagePalette(S.paletteKind)) {
      const cols = S.colors.slice();
      parsed.colors.forEach((fam, i) => {
        const arr = SHADES[fam];
        cols[i] = arr[Math.floor(Math.random() * arr.length)];
      });
      S.colors = cols;
      renderSwatches();
    }
  });
  $('inStyle').addEventListener('change', (e) => {
    S.style = e.target.value;
    applyTraditionPalette(S.style);
  });
  $('inPalette').addEventListener('change', (e) => {
    paletteTouched = true;
    S.paletteKind = e.target.value;
    S.colors = (PALETTES[S.paletteKind] || PALETTES.traditional).slice();
    renderSwatches();
  });
  $('inSize').addEventListener('change', (e) => {
    if (e.target.value === 'custom') {
      $('customSize').classList.remove('hidden');
      const w = +$('inCw').value || 80, h = +$('inCh').value || 120;
      S.sizeCm = [clamp(w, 20, 600), clamp(h, 20, 600)];
    } else {
      $('customSize').classList.add('hidden');
      S.sizeCm = e.target.value.split('x').map(Number);
    }
  });
  $('inCw').addEventListener('input', () => { S.sizeCm = [clamp(+$('inCw').value || 80, 20, 600), S.sizeCm[1]]; });
  $('inCh').addEventListener('input', () => { S.sizeCm = [S.sizeCm[0], clamp(+$('inCh').value || 120, 20, 600)]; });
  $('inComplexity').addEventListener('input', (e) => {
    S.complexity = e.target.value / 100;
    $('complexityVal').textContent = e.target.value + '%';
  });
  /* TASK02: knot density is an independent knob — it changes how tightly
     the carpet is planned to be woven (real knot count), while the detail
     slider above only changes how much pattern appears per area.
     '' (auto / legacy behavior) -> null; '' never parses as 0. */
  const densitySel = $('inDensity');
  if (densitySel) {
    densitySel.addEventListener('change', (e) => {
      const v = parseInt(e.target.value, 10);
      S.densityKpsi = isNaN(v) ? null : v;
    });
  }
  document.querySelectorAll('#inCount button').forEach((b) => {
    b.addEventListener('click', () => { S.count = +b.dataset.n; buildSelects(); });
  });
  /* P1: border controls */
  $('inBorderStyle').addEventListener('change', (e) => { S.border.borderStyle = e.target.value; });
  $('inCorner').addEventListener('change', (e) => { S.border.cornerSolution = e.target.value; });
  $('inBorderWidth').addEventListener('input', (e) => {
    S.border.borderWidthRatio = +e.target.value / 100;
    $('borderWidthVal').textContent = e.target.value + '%';
  });

  /* ================= tabs ================= */
  function showTab(which) {
    const design = which === 'design';
    $('view-design').hidden = !design;
    $('view-map').hidden = design;
    $('tab-design').classList.toggle('active', design);
    $('tab-map').classList.toggle('active', !design);
    $('navStudio').classList.toggle('active', design);
    $('navMap').classList.toggle('active', !design);
    window.scrollTo({ top: 0 });
  }
  $('tab-design').addEventListener('click', () => showTab('design'));
  $('tab-map').addEventListener('click', () => {
    if (S.map) openMap(S.map, { keepView: true }); else showTab('map');
  });
  $('navStudio').addEventListener('click', (e) => { e.preventDefault(); showTab('design'); });
  $('navMap').addEventListener('click', (e) => {
    e.preventDefault();
    if (S.map) openMap(S.map, { keepView: true }); else showTab('map');
  });
  $('btnGoDesign').addEventListener('click', () => showTab('design'));
  $('btnBack').addEventListener('click', () => showTab('design'));

  /* ================= generate ================= */
  let busy = false;
  $('btnGenerate').addEventListener('click', () => {
    if (busy) return;
    busy = true;
    $('btnGenerate').disabled = true;
    $('resultsEmpty').hidden = true;
    const box = $('results');
    box.hidden = false;
    box.innerHTML = `<div class="gen-note" style="grid-column:1/-1"><div class="spinner"></div>${T().generating}</div>`;

    setTimeout(() => {
      const desc = $('inDesc').value.trim();
      const parsed = parseDescription(desc);
      /* TASK02: batch generation is error-safe — one failing design can
         neither crash the page nor wipe the designs already on screen.
         Previous results stay until at least one new design is ready. */
      const prevDesigns = S.designs;
      /* Distinct random seed for every card: enforce uniqueness inside the
         batch; generateDesignList additionally rejects duplicate knot matrices. */
      const batchBase = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
      const usedSeeds = new Set();
      const { designs, errors } = generateDesignList((i) => {
        let seed;
        do {
          seed = (batchBase + i * 104729 + Math.floor(Math.random() * 0x3fffffff)) >>> 0;
        } while (usedSeeds.has(seed));
        usedSeeds.add(seed);
        return {
          seed,
          sizeCm: S.sizeCm,
          complexity: S.complexity,
          paletteKind: S.paletteKind,
          desc,
          style: parsed.style || S.style || null,
          densityKpsi: S.densityKpsi,
          border: { ...S.border },
        };
      }, S.count);
      // user-edited colors override the generated palette (legacy behavior)
      designs.forEach((d) => {
        d.palette = S.colors.map((c, j) => (S.paletteKind === 'custom' ? c : (j < 3 && parsed.colors.length ? d.palette[j] : c)));
      });
      if (designs.length) {
        S.designs = designs;
        renderCards();
        if (errors.length) toast(errors.length + ' ' + T().genPartial);
      } else {
        S.designs = prevDesigns;        // preserve existing state on failure
        if (prevDesigns.length) renderCards();
        else { $('results').hidden = true; $('resultsEmpty').hidden = false; }
        toast(T().genError);
      }
      busy = false;
      $('btnGenerate').disabled = false;
    }, 380);
  });

  /* ================= result cards ================= */
  function nameFor(i) {
    const t = T();
    const names = [t.nameA, t.nameB, t.nameC, t.nameD, t.nameE, t.nameF];
    return `${t.designOf} ${names[i % names.length]}`;
  }

  function renderCards() {
    const box = $('results');
    box.innerHTML = '';
    S.designs.forEach((d, i) => {
      const card = document.createElement('div');
      card.className = 'card';
      const trad = ['gul', 'filpai', 'boteh', 'lachak', 'herati', 'baluchi', 'geometric'].includes(d.style) ||
        !!(typeof heritageStyle === 'function' && heritageStyle(d.style));
      const dynSummary = d.patternSummary && (d.patternSummary[S.lang] || d.patternSummary.en);
      const cardSummary = dynSummary || T()['d_' + d.style] || '';
      const badgeLabel = typeof styleLabel === 'function' ? styleLabel(d.style, S.lang) : d.style;
      const meterLine = `<span class="ltr-inline">${d.sizeCm[0]} × ${d.sizeCm[1]} cm</span>`
        + ` • <span class="ltr-inline">${d.W} × ${d.H}</span> ${T().phKnots}`
        + (d.densityKpsi != null ? ` • <span class="ltr-inline">~${d.kpsi}</span> ${T().plannedKpsi}` : '');
      card.innerHTML = `
        <canvas></canvas>
        <div class="card-body">
          <div class="card-name">${nameFor(i)}
            <span class="badge ${trad ? '' : 'mod'}">${badgeLabel}</span>
            ${d.fromRefine ? '<span class="badge fav">✦ ' + T().refineGo + '</span>' : ''}
          </div>
          <p class="card-desc"></p>
          <p class="card-desc"></p>
          <div class="card-actions">
            <button type="button" class="primary mkmap">${T().makeMap}</button>
            <button type="button" class="btn2 redraw" title="${T().redraw}">↻</button>
          </div>
          <div class="refine-box">
            <input type="text" placeholder="${T().refinePh}">
            <button type="button" class="btn2 refinego">${T().refineGo}</button>
          </div>
        </div>`;
      const descEls = card.querySelectorAll('.card-desc');
      if (descEls[0]) descEls[0].textContent = cardSummary;
      if (descEls[1]) descEls[1].innerHTML = meterLine;
      const cv = card.querySelector('canvas');
      /* P0/micro-weave: render the fine micro-knot preview twin (logical map grid stays exact) */
      try { renderCard(cv, getPreviewDesign(d), { textile: S.textilePreview }); } catch (_) { /* card shows without preview */ }
      cv.addEventListener('click', () => openMap(d));
      card.querySelector('.mkmap').addEventListener('click', () => openMap(d));
      card.querySelector('.redraw').addEventListener('click', () => {
        let seed = (d.seed + 104729 + Math.floor(Math.random() * 1e9)) >>> 0;
        for (let t = 0; t < 10 && S.designs.some((x, j) => j !== i && x.seed === seed); t++) {
          seed = (seed + 0x9E3779B1) >>> 0;
        }
        const r = safeGenerateDesign({ ...d, seed });
        if (!r.ok) { toast(T().genError); return; }   // current design stays
        const nd = r.design;
        nd.palette = d.palette.slice();
        nd.fromRefine = d.fromRefine;
        S.designs[i] = nd;
        renderCards();
      });
      const inp = card.querySelector('.refine-box input');
      card.querySelector('.refinego').addEventListener('click', () => {
        const note = inp.value.trim();
        /* TASK02: refinement failures keep the current design on screen */
        try {
          let nd = refineDesign(d, note, 1 + Math.floor(Math.random() * 3));
          for (let t = 0; t < 8 && S.designs.some((x, j) => j !== i && x.seed === nd.seed); t++) {
            nd = refineDesign(d, note, 1 + Math.floor(Math.random() * 5));
          }
          nd.fromRefine = true;
          S.designs[i] = nd;
          renderCards();
        } catch (_) {
          toast(T().genError);
        }
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') card.querySelector('.refinego').click();
      });
      box.appendChild(card);
    });
  }

  /* ---- D4: lightweight local persistence (localStorage only, optional) ----
     Stores the last-opened design + its saved colorways so they survive a
     page refresh. Silently does nothing when storage is unavailable. */
  const cwKey = (id) => 'negaar-cw-' + id;

  function saveLastDesign() {
    try {
      const d = S.map;
      if (!d) return;
      localStorage.setItem('negaar-last-design', JSON.stringify({
        id: d.id, seed: d.seed, style: d.style, W: d.W, H: d.H, kpsi: d.kpsi,
        sizeCm: d.sizeCm, palette: d.palette, paletteKind: d.paletteKind,
        complexity: d.complexity, desc: d.desc, fromRefine: !!d.fromRefine,
        /* TASK02: additive fields — legacy records load unchanged without them */
        densityKpsi: d.densityKpsi != null ? d.densityKpsi : null,
        border: d.border || null,
        grid: Array.from(d.grid).join(''),   /* values 0-7 -> one digit each */
      }));
    } catch (_) { /* quota/private mode: persistence stays off */ }
  }

  function loadLastDesign() {
    try {
      const raw = localStorage.getItem('negaar-last-design');
      if (!raw) return null;
      /* TASK02: pure parser — v1.0.3 records load unchanged; corrupt
         records return null (no restore button, no crash). */
      return parseSavedDesign(raw);
    } catch (_) { return null; }
  }

  function persistCw() {
    try {
      if (!S.map) return;
      localStorage.setItem(cwKey(S.map.id),
        JSON.stringify({ colorways: S.colorways, cwSeq: S.cwSeq }));
    } catch (_) { /* optional */ }
  }

  function restoreCw(id) {
    try {
      const o = JSON.parse(localStorage.getItem(cwKey(id)) || 'null');
      if (o && Array.isArray(o.colorways)) {
        S.colorways = o.colorways;
        S.cwSeq = o.cwSeq || o.colorways.length;
      }
    } catch (_) { /* optional */ }
  }

  function offerRestore() {
    const last = loadLastDesign();
    if (!last || $('btnRestore')) return;
    const rb = document.createElement('button');
    rb.type = 'button';
    rb.id = 'btnRestore';
    rb.className = 'primary';
    rb.style.marginTop = '16px';
    rb.textContent = T().restoreDesign;
    rb.addEventListener('click', () => openMap(last));
    /* visible on the default Design tab, not hidden inside the map view */
    $('design-form').after(rb);
  }

  /* ================= weaving map ================= */
  function openMap(d, opts = {}) {
    const prev = S.map;
    S.map = d;
    // reset yarn colors when a different design is opened
    if (!S.mapColors || !prev || prev.id !== d.id || S.origin.length !== d.palette.length) {
      S.mapColors = d.palette.slice();
    }
    // saved colorways belong to ONE design — clear them when it changes,
    // then re-attach any colorways persisted earlier for THIS design
    if (!prev || prev.id !== d.id) {
      S.colorways = [];
      S.cwSeq = 0;
      S.activeCw = 'origin';
      restoreCw(d.id);
    }
    S.origin = d.palette.slice();
    /* TASK02: classify border yarns by the ACTUAL painted frame when the
       design carries its border metrics; legacy saved designs fall back
       to the original size heuristic inside classifyRoles. */
    S.roles = classifyRoles(d.grid, d.W, d.H, d.border);
    if (!opts.keepView || !S.mapW) {
      // P0: exact full-resolution knot matrix — 1 matrix cell = 1 physical knot
      S.mapW = d.W;
      S.mapH = d.H;
    }
    showTab('map');
    $('mapEmpty').hidden = true;
    $('mapWrap').hidden = false;
    const t = T();
    $('mapTitle').innerHTML = `${t.mapReady} — <span class="ltr-inline">${d.sizeCm[0]} × ${d.sizeCm[1]} cm</span>`;
    /* TASK02: be honest about what is shown — the master knot grid is the
       technical data; a smaller view is a PREVIEW of it, never a replacement.
       A configured density is labeled as a PLAN (~), never a verified spec. */
    const smaller = S.mapW < d.W || S.mapH < d.H;
    const subParts = [
      `${t.gridLbl}: <span class="ltr-inline">${S.mapW} × ${S.mapH}</span> ${t.phKnots}`,
      `${t.patternLab}: ${d.style}`,
    ];
    if (smaller) subParts.push(`${t.previewOf} <span class="ltr-inline">${d.W} × ${d.H}</span>`);
    if (d.densityKpsi != null) subParts.push(`<span class="ltr-inline">~${d.kpsi}</span> ${t.plannedKpsi}`);
    $('mapSub').innerHTML = subParts.join(' • ');
    $('inMapW').value = S.mapW;
    $('inMapH').value = S.mapH;
    renderMapColors();
    drawMap();
    renderPreviewCard();
    saveLastDesign();       /* D4: remember this design for optional restore */
    window.dispatchEvent(new Event('negaar:mapopen'));
  }

  function renderPreviewCard() {
    const cv = $('previewCardCanvas');
    if (!cv || !S.map) return;
    /* Micro-weave preview twin, recoloured with the map's current yarn palette */
    const p = getPreviewDesign(S.map);
    const d = Object.assign({}, p, { palette: S.mapColors });
    renderCard(cv, d, { textile: S.textilePreview });
  }

  /* Full-resolution interactive weaving map: true 1 cell = 1 logical knot.
     Zoom changes only the integer pixel size of each knot, never the matrix. */
  function mapCellFor(d) {
    const wrap = $('mapScroll');
    const avail = (wrap && wrap.clientWidth ? wrap.clientWidth : 720) - 56;
    if (S.mapZoom === 'fit') return clamp(Math.floor(avail / d.W), 1, 22);
    return clamp(Math.round(4 * S.mapZoom), 1, 20);
  }
  function drawMap() {
    const d = S.map;
    if (!d) return;
    const cell = mapCellFor(d);
    S.mapCell = cell;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderWeavingMap($('mapCanvas'), {
      W: d.W, H: d.H, palette: S.mapColors, grid: d.grid,
      style: d.style, sizeCm: d.sizeCm, kpsi: d.kpsi, densityKpsi: d.densityKpsi,
    }, cell, { dpr });
    renderLegend(d.grid);
    const lbl = $('zoomLbl');
    if (lbl) lbl.innerHTML = (S.mapZoom === 'fit' ? `<span class="ltr-inline">${T().zoomFit}</span> · ` : '')
      + `<span class="ltr-inline">${cell}px</span>/${T().knotLbl.toLowerCase()} · `
      + `<span class="ltr-inline">${d.W} × ${d.H}</span>`;
    if (S.loupeOn) drawLoupe();
  }

  /* 1:1 Loupe: inspect exact individual knots at full resolution. */
  function drawLoupe() {
    const d = S.map;
    const cv = $('loupeCanvas');
    if (!d || !cv) return;
    const N = 16, cell = 20;
    cv.width = N * cell + 26;
    cv.height = N * cell + 26;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    const [kx, ky] = S.loupeAt;
    const x0 = clamp(Math.round(kx - N / 2), 0, Math.max(0, d.W - N));
    const y0 = clamp(Math.round(ky - N / 2), 0, Math.max(0, d.H - N));
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const gx = x0 + x, gy = y0 + y;
        if (gx >= d.W || gy >= d.H) continue;
        const code = d.grid[gy * d.W + gx];
        g.fillStyle = S.mapColors[code] || '#eee';
        g.fillRect(26 + x * cell, 26 + y * cell, cell, cell);
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.strokeRect(26 + x * cell + 0.5, 26 + y * cell + 0.5, cell, cell);
        if (gx === kx && gy === ky) {
          g.strokeStyle = '#7A1F2B'; g.lineWidth = 2;
          g.strokeRect(26 + x * cell + 1, 26 + y * cell + 1, cell - 2, cell - 2);
          g.lineWidth = 1;
        }
      }
    }
    g.fillStyle = '#1b1b1e'; g.font = '10px Inter, sans-serif';
    g.textAlign = 'right';
    for (let y = 0; y < N; y += 4) g.fillText(String(y0 + y), 22, 26 + y * cell + 13);
    g.textAlign = 'center';
    for (let x = 0; x < N; x += 4) g.fillText(String(x0 + x), 26 + x * cell + 10, 18);
    const lbl = $('loupeInfo');
    if (lbl) {
      const code = ky * d.W + kx < d.grid.length ? d.grid[ky * d.W + kx] : 0;
      lbl.innerHTML = `${T().knotLbl} (<span class="ltr-inline">${kx + 1}, ${ky + 1}</span>)`
        + ` · ${T().colorCode} <span class="ltr-inline">${code + 1}</span>`
        + ` · <span class="ltr-inline">${(S.mapColors[code] || '').toUpperCase()}</span>`;
    }
  }

  /* downsample the master knot grid to the chosen map resolution.
     Uses a center sample: a knot map must keep thin motif lines that a
     majority-vote blur would erase (a 1-knot outline vanishes when blurred). */
  function buildViewGrid(d, W, H) {
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      const sy = Math.min(d.H - 1, Math.floor((y + 0.5) * d.H / H));
      for (let x = 0; x < W; x++) {
        const sx = Math.min(d.W - 1, Math.floor((x + 0.5) * d.W / W));
        out[y * W + x] = d.grid[sy * d.W + sx];
      }
    }
    return out;
  }

  let mapDrawScheduled = false;
  function drawMapSoon() {
    /* coalesce live color-picker events into one redraw per frame */
    if (mapDrawScheduled) return;
    mapDrawScheduled = true;
    requestAnimationFrame(() => { mapDrawScheduled = false; drawMap(); });
  }

  /* ---- D2/D3: yarn dots (native-picker pattern, Android-safe) ---- */
  function makeYarnDot(i) {
    const c = S.mapColors[i];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = c;
    b.dataset.name = (i + 1) + '';
    b.title = `${i + 1} — ${c.toUpperCase()} (${T().original}: ${S.origin[i] ? S.origin[i].toUpperCase() : ''})`;
    /* direct native <input type=color> overlay on EVERY yarn: a real tap
       always opens the system picker preloaded with the yarn's CURRENT
       color, so a saved colorway can be adjusted further. Restoring the
       original is one tap away: the Original chip or the Reset button.
       (A real tap on the overlay opens the picker on desktop AND Android —
       programmatic clicks on hidden inputs silently fail on mobile.) */
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.value = c;
    inp.setAttribute('aria-label', (i + 1) + ' — ' + c.toUpperCase());
    inp.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;'
      + 'opacity:0;border:none;padding:0;margin:0;cursor:pointer;';
    inp.addEventListener('input', () => {       // live preview while choosing
      S.mapColors[i] = inp.value;
      S.activeCw = null;                        // unsaved edit (D3)
      b.style.background = inp.value;
      drawMapSoon();
    });
    inp.addEventListener('change', () => {      // final selection
      S.mapColors[i] = inp.value;
      S.activeCw = null;                        // unsaved edit (D3)
      drawMapSoon();
      renderMapColors();                        // rebuild: labels + chips
      toast(T().toastColor);
    });
    b.appendChild(inp);
    return b;
  }

  function renderMapColors() {
    const box = $('mapSwatches');
    box.innerHTML = '';
    if (!S.roles) {                    /* safety fallback: flat row */
      for (let i = 0; i < S.mapColors.length; i++) box.appendChild(makeYarnDot(i));
      return;
    }
    const groups = [
      ['background', S.roles.background],
      ['central', S.roles.central],
      ['secondary', S.roles.secondary],
      ['border', S.roles.border],
      ['accent', S.roles.accent],
    ];
    groups.forEach(([gk, codes]) => {
      const list = (codes || []).filter((c) => c >= 0 && c < 8);
      if (!list.length) return;
      const row = document.createElement('div');
      row.className = 'cg-row';
      row.dataset.group = gk;
      const lbl = document.createElement('div');
      lbl.className = 'cg-label';
      const name = T()['group' + gk[0].toUpperCase() + gk.slice(1)] || gk;
      lbl.textContent = `${name} · ${list.map((c) => c + 1).join(', ')}`;
      row.appendChild(lbl);
      const dots = document.createElement('div');
      dots.className = 'cg-dots';
      list.forEach((c) => dots.appendChild(makeYarnDot(c)));
      row.appendChild(dots);
      box.appendChild(row);
    });
    /* reset-to-original: restores every yarn of THIS design in one tap */
    const anyEdited = S.mapColors.some((c, i) => c !== S.origin[i]);
    const rb = document.createElement('button');
    rb.type = 'button';
    rb.id = 'btnResetColors';
    rb.className = 'btn2 cg-reset';
    rb.textContent = T().resetColors;
    rb.disabled = !anyEdited;
    rb.addEventListener('click', () => {
      S.mapColors = S.origin.slice();
      S.activeCw = 'origin';
      drawMap();
      renderMapColors();
      toast(T().toastReset);
    });
    box.appendChild(rb);
    renderCwRow();          /* D3: keep the colorway chips in sync */
  }

  /* ---- D3: saved colorways of the current design (session-only) ---- */
  function renderCwRow() {
    const row = $('cwRow');
    if (!row) return;
    row.innerHTML = '';
    if (!S.roles) { row.hidden = true; return; }
    row.hidden = false;
    const t = T();
    const title = document.createElement('div');
    title.className = 'cw-title';
    title.textContent = t.cwTitle;
    row.appendChild(title);
    const chips = document.createElement('div');
    chips.className = 'cw-chips';
    chips.appendChild(cwChip({ id: 'origin', name: t.cwOriginalName, colors: S.origin, isOrigin: true }));
    S.colorways.forEach((cw) => chips.appendChild(cwChip(cw)));
    row.appendChild(chips);
    const actions = document.createElement('div');
    actions.className = 'cw-actions';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn2 cw-btn';
    save.textContent = t.cwSave;
    save.addEventListener('click', saveColorway);
    actions.appendChild(save);
    const cmp = document.createElement('button');
    cmp.type = 'button';
    cmp.className = 'btn2 cw-btn';
    cmp.textContent = t.cwCompare;
    cmp.disabled = S.colorways.length === 0;
    cmp.addEventListener('click', openCompare);
    actions.appendChild(cmp);
    if (S.activeCw === null) {
      const uns = document.createElement('span');
      uns.className = 'cw-unsaved';
      uns.textContent = '✎ ' + t.cwUnsaved;
      actions.appendChild(uns);
    }
    row.appendChild(actions);
  }

  function cwChip(cw) {
    const t = T();
    const chip = document.createElement('div');
    chip.className = 'cw-chip' + (S.activeCw === cw.id ? ' active' : '');
    const dots = document.createElement('div');
    dots.className = 'cw-dots';
    cw.colors.slice(0, 6).forEach((c) => {
      const d = document.createElement('span');
      d.className = 'cw-dot';
      d.style.background = c;
      dots.appendChild(d);
    });
    chip.appendChild(dots);
    const nm = document.createElement('span');
    nm.className = 'cw-name';
    nm.textContent = cw.name;
    chip.appendChild(nm);
    chip.addEventListener('click', () => applyColorway(cw.id));
    if (cw.isOrigin) {
      chip.title = t.cwProtected;             /* protected: no rename/delete */
    } else {
      const tools = document.createElement('div');
      tools.className = 'cw-tools';
      const ren = document.createElement('button');
      ren.type = 'button';
      ren.className = 'cw-tool';
      ren.textContent = '✎';
      ren.title = t.cwRename;
      ren.setAttribute('aria-label', t.cwRename);
      ren.addEventListener('click', (e) => { e.stopPropagation(); renameColorway(cw.id); });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'cw-tool cw-del';
      del.textContent = '✕';
      del.title = t.cwDelete;
      del.setAttribute('aria-label', t.cwDelete);
      del.addEventListener('click', (e) => { e.stopPropagation(); deleteColorway(cw.id); });
      tools.appendChild(ren);
      tools.appendChild(del);
      chip.appendChild(tools);
    }
    return chip;
  }

  function saveColorway() {
    const t = T();
    S.cwSeq += 1;
    const cw = {
      id: 'cw' + Date.now().toString(36) + '_' + S.cwSeq,
      name: t.cwDefault + ' ' + S.cwSeq,
      colors: S.mapColors.slice(),
    };
    S.colorways.push(cw);
    S.activeCw = cw.id;
    persistCw();            /* D4 */
    renderMapColors();      /* re-arm picker overlays at saved colors */
    toast(t.toastCwSaved);
  }

  function applyColorway(id) {
    if (id === 'origin') {
      S.mapColors = S.origin.slice();
    } else {
      const cw = S.colorways.find((c) => c.id === id);
      if (!cw) return;
      S.mapColors = cw.colors.slice();
    }
    S.activeCw = id;
    drawMap();
    renderMapColors();
    toast(T().toastCwApplied);
  }

  function renameColorway(id) {
    const cw = S.colorways.find((c) => c.id === id);
    if (!cw) return;
    const name = prompt(T().cwRename, cw.name);
    if (name === null) return;               /* cancelled */
    const v = name.trim();
    if (v) {
      cw.name = v;
      persistCw();            /* D4 */
    }
    renderCwRow();
  }

  function deleteColorway(id) {
    S.colorways = S.colorways.filter((c) => c.id !== id);
    if (S.activeCw === id) S.activeCw = null;   /* colors stay, marked unsaved */
    persistCw();            /* D4 */
    renderCwRow();
    toast(T().toastCwDeleted);
  }

  /* side-by-side comparison: same view grid, different palettes */
  function openCompare() {
    if (!S.colorways.length) return;
    let ov = $('cwCompare');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'cwCompare';
      ov.className = 'cw-compare hidden';
      document.body.appendChild(ov);
    }
    const t = T();
    const view = buildViewGrid(S.map, S.mapW, S.mapH);
    const twoCol = window.innerWidth >= 720;
    const cols = twoCol ? Math.min(2, S.colorways.length + 1) : 1;
    const cell = clamp(Math.floor((twoCol ? 380 : 300) / S.mapW), 1, 8);
    const variants = [{ id: 'origin', name: t.cwOriginalName, colors: S.origin }]
      .concat(S.colorways);
    ov.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'cw-compare-card';
    const head = document.createElement('div');
    head.className = 'cw-compare-head';
    const h = document.createElement('h3');
    h.textContent = t.compareTitle;
    head.appendChild(h);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn2';
    close.textContent = '✕';
    close.setAttribute('aria-label', t.close || 'Close');
    close.addEventListener('click', () => ov.classList.add('hidden'));
    head.appendChild(close);
    card.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'cw-compare-grid cols' + cols;
    variants.forEach((v) => {
      const item = document.createElement('div');
      item.className = 'cw-compare-item' + (S.activeCw === v.id ? ' current' : '');
      const cv = document.createElement('canvas');
      renderWeavingMap(cv, { W: S.mapW, H: S.mapH, palette: v.colors, grid: view }, cell);
      cv.addEventListener('click', () => { applyColorway(v.id); ov.classList.add('hidden'); });
      item.appendChild(cv);
      const nm = document.createElement('div');
      nm.className = 'cw-compare-name';
      nm.textContent = v.name;
      item.appendChild(nm);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn2 cw-compare-select';
      btn.textContent = S.activeCw === v.id ? t.cwCurrent : t.cwSelect;
      btn.disabled = S.activeCw === v.id;
      btn.addEventListener('click', () => { applyColorway(v.id); ov.classList.add('hidden'); });
      item.appendChild(btn);
      grid.appendChild(item);
    });
    card.appendChild(grid);
    ov.appendChild(card);
    ov.classList.remove('hidden');
  }

  function renderLegend(view) {
    const counts = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < view.length; i++) counts[view[i]]++;
    const total = view.length;
    const box = $('legend');
    const fmtN = (n) => n.toLocaleString(S.lang === 'fa' ? 'fa-AF' : 'en-US');
    box.innerHTML = counts.map((n, i) => n
      ? `<div class="legend-item"><span class="legend-dot" style="background:${S.mapColors[i]}"></span>
         <span><span class="ltr-inline">${i + 1} — ${S.mapColors[i].toUpperCase()}</span></span><small><span class="ltr-inline">${fmtN(n)} · ${Math.round(n / total * 100)}%</span></small></div>`
      : '').join('');
  }

  $('btnMapSize').addEventListener('click', () => {
    const d2 = S.map;
    $('inMapW').max = d2.W; $('inMapH').max = d2.H;
    S.mapW = d2.W; S.mapH = d2.H;
    $('inMapW').value = d2.W; $('inMapH').value = d2.H;
    setZoom('fit');
    const t = T();
    const parts = [
      `${t.gridLbl}: <span class="ltr-inline">${d2.W} × ${d2.H}</span> ${t.phKnots} (${t.exactMaster})`,
      `${t.patternLab}: ${d2.style}`,
    ];
    if (d2.densityKpsi != null) parts.push(`<span class="ltr-inline">~${d2.kpsi}</span> ${t.plannedKpsi}`);
    $('mapSub').innerHTML = parts.join(' • ');
    toast(t.toastApplied);
  });

  /* Full-resolution PNG export at 1×, 2×, or 4× — never downsamples the
     knot matrix; every knot and every 10-knot guide number is preserved. */
  function exportExactPng(scale) {
    const d = S.map;
    if (!d) return;
    const fail = () => toast(S.lang === 'fa' ? 'دانلود ناموفق بود — دوباره کوشش کنید'
                                             : 'Download failed — please try again');
    const mul = scale || 1;
    let cell = clamp(Math.floor(Math.sqrt(36e6 / (d.W * d.H))), 1, 12) * mul;
    // Safe browser canvas bounds (never drop a knot: only cap pixel scale).
    const maxCellW = Math.floor(15000 / d.W), maxCellH = Math.floor(15000 / d.H);
    cell = clamp(cell, 1, Math.max(1, Math.min(24, maxCellW, maxCellH)));
    const st = { W: d.W, H: d.H, palette: S.mapColors, grid: d.grid, style: d.style,
                 sizeCm: d.sizeCm, kpsi: d.kpsi, densityKpsi: d.densityKpsi };
    const cv = document.createElement('canvas');
    renderWeavingMap(cv, st, cell, { legend: true });
    cv.toBlob((blob) => {
      if (!blob) { fail(); return; }
      downloadBlob(`negaar-map-exact-${d.W}x${d.H}${mul > 1 ? '-' + mul + 'x' : ''}.png`, blob,
        () => toast(T().toastPng), fail);
    }, 'image/png');
  }

  /* P0: chunked exact CSV export — yields every 256 rows to stay responsive. */
  function exportExactCsv() {
    const d = S.map;
    if (!d) return;
    const fail = () => toast(S.lang === 'fa' ? 'دانلود ناموفق بود — دوباره کوشش کنید'
                                             : 'Download failed — please try again');
    const cols = Array.from({ length: d.W }, (_, i) => i + 1).join(',');
    const parts = ['\uFEFF' + (S.lang === 'fa' ? 'NEGAAR Carpet AI — نقشهٔ بافت کامل' : 'NEGAAR Carpet AI — exact weaving map') + '\n'];
    parts.push((S.lang === 'fa' ? 'ردیف' : 'row') + ',' + cols + '\n');
    let y = 0;
    function chunk() {
      const until = Math.min(d.H, y + 256);
      for (; y < until; y++) {
        let line = (y + 1) + ',';
        for (let x = 0; x < d.W; x++) line += (d.grid[y * d.W + x] + 1) + (x + 1 < d.W ? ',' : '');
        parts.push(line + '\n');
      }
      if (y < d.H) { setTimeout(chunk, 0); return; }
      parts.push('\n' + (S.lang === 'fa' ? 'رنگ,کد' : 'color,code') + '\n');
      S.mapColors.forEach((hex, i) => parts.push(`${i + 1},${hex}\n`));
      downloadBlob(`negaar-chart-exact-${d.W}x${d.H}.csv`,
        new Blob(parts, { type: 'text/csv;charset=utf-8' }),
        () => toast(T().toastCsv), fail);
    }
    chunk();
  }

  $('btnPng').addEventListener('click', () => exportExactPng(1));
  $('btnPng2x').addEventListener('click', () => exportExactPng(2));
  $('btnPng4x').addEventListener('click', () => exportExactPng(4));
  $('btnCsv').addEventListener('click', exportExactCsv);

  /* P0: textile preview toggle + 1:1 knot loupe */
  function renderTextileToggle() {
    const b = $('btnTextile');
    if (b) b.textContent = S.textilePreview ? T().textileOn : T().flatGrid;
    const l = $('btnLoupe');
    if (l) l.classList.toggle('active', S.loupeOn);
  }
  $('btnTextile').addEventListener('click', () => {
    S.textilePreview = !S.textilePreview;
    renderPreviewCard();
    renderCards();
    renderTextileToggle();
    toast(S.textilePreview ? T().textileOn : T().flatGrid);
  });
  $('btnLoupe').addEventListener('click', () => {
    S.loupeOn = !S.loupeOn;
    $('loupeWrap').hidden = !S.loupeOn;
    renderTextileToggle();
    if (S.loupeOn) drawLoupe();
  });
  function pointToKnot(e) {
    const d = S.map;
    if (!d) return;
    const cv = $('mapCanvas');
    const r = cv.getBoundingClientRect();
    const nx = (e.clientX - r.left) * cv.width / r.width;
    const ny = (e.clientY - r.top) * cv.height / r.height;
    const cell = S.mapCell || 2;
    const kx = Math.floor((nx - 28) / cell), ky = Math.floor((ny - 28) / cell);
    if (kx < 0 || ky < 0 || kx >= d.W || ky >= d.H) return;
    S.loupeAt = [kx, ky];
    if (S.loupeOn) drawLoupe();
  }
  $('mapCanvas').addEventListener('mousemove', pointToKnot);
  $('mapCanvas').addEventListener('click', pointToKnot);

  /* Zoom / pan: Fit, 100%, 200%, wheel/pinch zoom, scroll & drag panning. */
  function setZoom(z) {
    S.mapZoom = z;
    ['btnFit', 'btnZoom100', 'btnZoom200'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      const on = (id === 'btnFit' && z === 'fit') ||
                 (id === 'btnZoom100' && z === 1) ||
                 (id === 'btnZoom200' && z === 2);
      el.classList.toggle('active', on);
    });
    drawMap();
  }
  $('btnFit').addEventListener('click', () => setZoom('fit'));
  $('btnZoom100').addEventListener('click', () => setZoom(1));
  $('btnZoom200').addEventListener('click', () => setZoom(2));
  const scrollBox = $('mapScroll'), mapCv = $('mapCanvas');
  scrollBox.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return; // plain wheel = natural pan
    e.preventDefault();
    const cur = S.mapZoom === 'fit' ? 1 : S.mapZoom;
    setZoom(Math.round(clamp(cur * (e.deltaY < 0 ? 1.25 : 0.8), 0.25, 6) * 100) / 100);
  }, { passive: false });
  let panning = false, panX = 0, panY = 0;
  const activePointers = new Map();
  let pinchStart = 0, pinchZoom = 1;
  mapCv.addEventListener('pointerdown', (e) => {
    activePointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (activePointers.size === 1) { panning = true; panX = e.clientX; panY = e.clientY; mapCv.style.cursor = 'grabbing'; }
    if (activePointers.size === 2) {
      panning = false;
      const pts = Array.from(activePointers.values());
      pinchStart = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
      pinchZoom = S.mapZoom === 'fit' ? 1 : S.mapZoom;
    }
    if (mapCv.setPointerCapture) { try { mapCv.setPointerCapture(e.pointerId); } catch (_) {} }
  });
  mapCv.addEventListener('pointermove', (e) => {
    if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (activePointers.size === 2 && pinchStart > 0) {
      const pts = Array.from(activePointers.values());
      const d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
      setZoom(Math.round(clamp(pinchZoom * (d / pinchStart), 0.25, 6) * 100) / 100);
      return;
    }
    if (!panning) return;
    scrollBox.scrollLeft -= (e.clientX - panX);
    scrollBox.scrollTop -= (e.clientY - panY);
    panX = e.clientX; panY = e.clientY;
  });
  const endPointer = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinchStart = 0;
    if (!activePointers.size) { panning = false; mapCv.style.cursor = 'grab'; }
  };
  mapCv.addEventListener('pointerup', endPointer);
  mapCv.addEventListener('pointercancel', endPointer);
  mapCv.addEventListener('pointerleave', (e) => { if (!panning) endPointer(e); });
  window.addEventListener('resize', () => { if (S.map) drawMap(); });

  /* ================= toast ================= */
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  /* ================= init ================= */
  /* Landing quick-start / pattern cards pass ?desc= and/or ?style= */
  const qs = new URLSearchParams(window.location.search);
  const qDesc = (qs.get('desc') || '').slice(0, 400);
  if (qDesc) {
    $('inDesc').value = qDesc;
    $('inDesc').dispatchEvent(new Event('input'));
  }
  const qStyle = qs.get('style') || '';
  if (qStyle && STYLES.some(([v]) => v === qStyle)) {
    S.style = qStyle;
    $('inStyle').value = qStyle;
  }
  /* P2: exact gallery recipe -> reproducible design in Studio */
  let recipeDesign = null;
  const qRecipe = qs.get('recipe');
  if (qRecipe) {
    try {
      const r = JSON.parse(decodeURIComponent(qRecipe));
      S.sizeCm = (r.sizeCm || [120, 180]).slice();
      S.complexity = r.complexity != null ? r.complexity : 0.72;
      S.densityKpsi = r.densityKpsi != null ? r.densityKpsi : null;
      S.style = r.style || '';
      S.paletteKind = r.paletteKind || 'traditional';
      paletteTouched = true;
      if (r.border) S.border = { ...S.border, ...r.border };
      $('inDesc').value = r.desc || '';
      recipeDesign = generateDesign({
        seed: r.seed, sizeCm: S.sizeCm, complexity: S.complexity,
        paletteKind: S.paletteKind, desc: r.desc || '', style: r.style,
        densityKpsi: S.densityKpsi, border: S.border,
      });
      if (r.palette) recipeDesign.palette = r.palette.slice();
      S.designs = [recipeDesign];
    } catch (_) { recipeDesign = null; }
  }
  buildSelects();
  applyLang();
  showTab('design');
  if (recipeDesign) { renderCards(); openMap(recipeDesign); }
  offerRestore();           /* D4: restore CTA visible on the Design tab */

  /* Controlled integration surface for P1 workflow modules */
  window.NEGAAR_STUDIO = {
    S, toast, T, buildSelects, renderCards, renderMapColors, drawMap,
    renderPreviewCard, openMap, showTab, saveLastDesign,
    generateDesign: (overrides) => generateDesign({ ...overrides }),
  };
})();
