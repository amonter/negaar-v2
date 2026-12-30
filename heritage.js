/* NEGAAR Carpet AI — Afghan Heritage Treasury (گنجینه هنر افغانستان)
   Interactive exhibition logic: map, timeline, essay, motif decoder,
   filterable museum archive and Curator's Deep-Dive modal. No dependencies. */
(function () {
  'use strict';

  const DATA = window.HERITAGE_TREASURY_DATA;
  if (!DATA) return;
  const UI = DATA.ui;
  const $ = (id) => document.getElementById(id);
  const state = {
    lang: 'en',
    activeCenter: DATA.map.centers[0].id,
    activeEra: 0,
    activeMotif: DATA.motifs[0].id,
    filter: 'all',
    modalId: null,
    modalTrigger: null,
  };

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const faDigits = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[+d]);
  const num = (n) => (state.lang === 'fa' ? faDigits(n) : String(n));
  const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = () => UI[state.lang] || UI.en;
  const fmt = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ''));

  function motifIcon(kind) {
    const open = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
    const close = '</svg>';
    if (kind === 'gul') {
      return open +
        '<path d="M20 8h24l12 12v24L44 56H20L8 44V20z"/>' +
        '<path d="M20 16h24l8 8v16l-8 8H20l-8-8V24z" opacity=".65"/>' +
        '<path class="mf-fill" d="M32 22l10 10-10 10-10-10z" fill="currentColor" stroke="none"/>' +
        '<path d="M32 8v8M32 48v8M8 32h8M48 32h8"/>' +
        '<circle class="mf-fill" cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/><circle class="mf-fill" cx="48" cy="16" r="1.6" fill="currentColor" stroke="none"/><circle class="mf-fill" cx="16" cy="48" r="1.6" fill="currentColor" stroke="none"/><circle class="mf-fill" cx="48" cy="48" r="1.6" fill="currentColor" stroke="none"/>' +
        close;
    }
    if (kind === 'fish') {
      return open +
        '<path d="M32 6l13 13-13 13-13-13zM32 32l13 13-13 13-13-13zM6 32l13-13 13 13-13 13zM32 32l13-13 13 13-13 13z" opacity=".85"/>' +
        '<path d="M16 24c8 8 8 8 16 0M48 24c-8 8-8 8-16 0M16 40c8-8 8-8 16 0M48 40c-8-8-8-8-16 0"/>' +
        '<circle class="mf-fill" cx="32" cy="32" r="3.2" fill="currentColor" stroke="none"/>' +
        '<path d="M32 14v5M32 45v5M14 32h6M44 32h6"/>' +
        close;
    }
    if (kind === 'toranj') {
      return open +
        '<path d="M32 10l8 6 10 1 2 10 6 5-6 5-2 10-10 1-8 6-8-6-10-1-2-10-6-5 6-5 2-10 10-1z"/>' +
        '<path d="M32 19l9 13-9 13-9-13z"/>' +
        '<path d="M32 26l4.5 6-4.5 6-4.5-6z" class="mf-fill" fill="currentColor" stroke="none"/>' +
        '<path d="M8 8c8 0 12 3 13 10M56 8c-8 0-12 3-13 10M8 56c8 0 12-3 13-10M56 56c-8 0-12-3-13-10" opacity=".75"/>' +
        close;
    }
    if (kind === 'boteh') {
      return open +
        '<path d="M35 8c-11 4-18 12-18 23 0 9 5 14 12 14 8 0 13-6 13-13 0-6-4-10-9-10-6 0-9 5-8 10 1 6 6 10 11 12 4 2 8 4 11 8"/>' +
        '<path d="M35 8c5 1 8 4 9 8-4-2-8-2-12 0" />' +
        '<circle class="mf-fill" cx="36" cy="30" r="2.2" fill="currentColor" stroke="none"/>' +
        '<path d="M42 23c3-2 7-2 10 0M25 49c-4 2-7 6-8 10" opacity=".8"/>' +
        close;
    }
    if (kind === 'war') {
      return open +
        '<rect x="8" y="12" width="48" height="36" rx="3"/>' +
        '<path d="M14 22c5-4 10-4 14-1s8 3 13-1 8-3 11 0M14 32c6-3 10-2 14 0s9 2 14-1 7-2 10 0M16 42c5-3 11-2 16 1s9 1 14-2" opacity=".8"/>' +
        '<path d="M32 7v8M32 45v6M25 11l7-4 7 4" />' +
        '<circle cx="32" cy="30" r="8.5"/>' +
        '<path d="M32 24l2 4.5 4.5 1.5-4.5 1.5-2 4.5-2-4.5-4.5-1.5 4.5-1.5z" class="mf-fill" fill="currentColor" stroke="none"/>' +
        close;
    }
    return open + '<circle cx="32" cy="32" r="18"/><path d="M32 14v36M14 32h36"/></svg>';
  }

  /* ================= static UI & language ================= */
  function applyStaticUI() {
    const tf = t();
    const fa = state.lang === 'fa';
    document.documentElement.lang = fa ? 'fa' : 'en';
    document.documentElement.dir = fa ? 'rtl' : 'ltr';
    document.title = fa
      ? 'گنجینه هنر افغانستان — نگار قالی هوشمند'
      : 'Afghan Heritage Treasury — NEGAAR Carpet AI';
    $('hLangEn').classList.toggle('active', !fa);
    $('hLangFa').classList.toggle('active', fa);
    $('hLangEn').setAttribute('aria-pressed', String(!fa));
    $('hLangFa').setAttribute('aria-pressed', String(fa));
    $('skipLink').textContent = tf.skip;
    $('navHome').textContent = tf.navHome;
    $('navHeritage').textContent = tf.navHeritage;
    $('navStudio').textContent = tf.navStudio;
    $('navSamples').textContent = tf.navSamples;
    $('navOpenStudio').textContent = tf.navOpenStudio;
    document.querySelectorAll('[data-ht-i18n]').forEach((el) => {
      const k = el.getAttribute('data-ht-i18n');
      if (tf[k] != null) el.textContent = tf[k];
    });
    $('heroEyebrow').textContent = tf.heroEyebrow;
    $('heroTitle').innerHTML = tf.heroTitleHtml;
    $('heroLead').textContent = tf.heroLead;
    $('heroCtaMap').textContent = tf.heroCtaMap;
    $('heroCtaEssay').textContent = tf.heroCtaEssay;
    $('mapEyebrow').textContent = tf.mapEyebrow;
    $('mapTitle').textContent = tf.mapTitle;
    $('mapSub').textContent = tf.mapSub;
    $('mapHint').textContent = tf.mapHint;
    $('timelineEyebrow').textContent = tf.timelineEyebrow;
    $('timelineTitle').textContent = tf.timelineTitle;
    $('timelineSub').textContent = tf.timelineSub;
    $('essayEyebrow').textContent = tf.essayEyebrow;
    $('essayTitle').textContent = tf.essayTitle;
    $('essaySub').textContent = tf.essaySub;
    $('essayLangNote').textContent = tf.essayLangNote;
    $('motifEyebrow').textContent = tf.motifEyebrow;
    $('motifTitle').textContent = tf.motifTitle;
    $('motifSub').textContent = tf.motifSub;
    $('archiveEyebrow').textContent = tf.archiveEyebrow;
    $('archiveTitle').textContent = tf.archiveTitle;
    $('archiveSub').textContent = tf.archiveSub;
    $('dedicationEyebrow').textContent = tf.dedicationEyebrow;
    $('dedicationTitle').textContent = tf.dedicationTitle;
    $('dedicationText').textContent = tf.dedicationText;
    $('sourcesTitle').textContent = tf.sourcesTitle;
    $('sourcesText').textContent = tf.sourcesText;
    $('footerNote').textContent = tf.footerNote;
    $('footerHome').textContent = tf.footerHome;
    $('footerHeritage').textContent = tf.navHeritage;
    $('footerStudio').textContent = tf.footerStudio;
    $('footerData').textContent = tf.footerData;
    $('footerGuide').textContent = tf.footerGuide;
    $('footerTop').textContent = tf.backToTop;
    $('modalClose').setAttribute('aria-label', tf.modalClose);
    $('navHeritage').setAttribute('aria-current', 'page');
  }

  /* ================= Section A · interactive map ================= */
  function centerById(id) { return DATA.map.centers.find((c) => c.id === id) || DATA.map.centers[0]; }
  function dossierById(id) { return DATA.dossiers.find((d) => d.id === id) || DATA.dossiers[0]; }
  const cname = (c) => (state.lang === 'fa' ? c.name_fa : c.name_en);

  function renderMapSvg() {
    const map = DATA.map;
    const tf = t();
    const active = centerById(state.activeCenter);
    const provinces = map.provinces.map((p) =>
      `<path class="map-province" data-province="${esc(p.id)}" d="${p.d}"></path>`
    ).join('');
    const regions = map.centers.map((c) =>
      `<path class="map-region${c.id === state.activeCenter ? ' active' : ''}" data-center="${c.id}" d="${map.regions[c.id]}"></path>`
    ).join('');
    $('mapSvg').innerHTML =
      `<title id="mapSvgTitle">${esc(tf.mapSvgLabel)}</title>` +
      `<defs>` +
        `<radialGradient id="mapFill" cx="44%" cy="36%" r="78%">` +
          `<stop offset="0" stop-color="#19305B"/><stop offset="0.55" stop-color="#0F1A3A"/><stop offset="1" stop-color="#091226"/>` +
        `</radialGradient>` +
        `<radialGradient id="mapGlow" cx="50%" cy="50%" r="50%">` +
          `<stop offset="0" stop-color="#F4E3B2" stop-opacity=".58"/><stop offset="0.45" stop-color="#D4AF37" stop-opacity=".24"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/>` +
        `</radialGradient>` +
        `<linearGradient id="mapGold" x1="0" y1="0" x2="1" y2="1">` +
          `<stop offset="0" stop-color="#F3D98E"/><stop offset="0.5" stop-color="#D4AF37"/><stop offset="1" stop-color="#A17A1F"/>` +
        `</linearGradient>` +
        `<clipPath id="mapClip"><path d="${map.countryPath}"></path></clipPath>` +
      `</defs>` +
      `<path class="map-country" d="${map.countryPath}"></path>` +
      `<g class="map-graticule" clip-path="url(#mapClip)" aria-hidden="true"><path d="${map.graticulePath}"></path></g>` +
      `<g class="map-route-layer" clip-path="url(#mapClip)" aria-hidden="true"><path class="map-route" d="${map.routePath}"></path></g>` +
      `<g class="map-provinces" aria-hidden="true">${provinces}</g>` +
      `<circle class="map-region-glow" id="mapRegionGlow" cx="${active.x}" cy="${active.y}" r="112" fill="url(#mapGlow)" aria-hidden="true"></circle>` +
      `<g class="map-regions">${regions}</g>` +
      `<path class="map-country-border" d="${map.countryPath}"></path>` +
      `<g class="map-compass" transform="translate(812 478)" aria-hidden="true">` +
        `<circle r="22"/><circle r="14" opacity=".5"/>` +
        `<path d="M0 -20 L4 -4 L20 0 L4 4 L0 20 L-4 4 L-20 0 L-4 -4 Z" fill="url(#mapGold)" stroke="none"/>` +
        `<text x="0" y="-27" text-anchor="middle">N</text>` +
      `</g>` +
      `<text class="map-label" x="692" y="488" text-anchor="middle">${state.lang === 'fa' ? 'افغانستان' : 'AFGHANISTAN'}</text>`;
  }

  function renderPins() {
    const tf = t();
    $('pinLayer').innerHTML = DATA.map.centers.map((c) => {
      const active = c.id === state.activeCenter;
      const label = fmt(tf.pinAria, { name: cname(c) });
      return `<button type="button" class="ht-pin label-${esc(c.labelPos)}${active ? ' active' : ''}" style="left:${(c.x / 900 * 100).toFixed(2)}%;top:${(c.y / 560 * 100).toFixed(2)}%" data-center="${c.id}" aria-label="${esc(label)}" aria-pressed="${active}">` +
        `<span class="pin-num" aria-hidden="true">${num(c.num).replace(/^0+/, '') || c.num}</span>` +
        `<span class="ht-pin-label">${esc(cname(c))}</span>` +
      `</button>`;
    }).join('');
    renderChips();
  }

  function renderChips() {
    $('centerChips').innerHTML = DATA.map.centers.map((c) =>
      `<button type="button" class="ht-center-chip${c.id === state.activeCenter ? ' active' : ''}" data-center="${c.id}" aria-pressed="${c.id === state.activeCenter}"><b>${esc(c.num)}</b><span>${esc(cname(c))}</span></button>`
    ).join('');
  }

  function renderSpotlight(animate) {
    const tf = t();
    const c = centerById(state.activeCenter);
    const fa = state.lang === 'fa';
    const dyeChips = c.dyes.map((d) =>
      `<span class="ht-dye-chip" title="${esc(d.plant_en)} · ${esc(d.hex)}"><i style="background:${esc(d.hex)}"></i>${esc(fa ? d.color_fa : d.color_en)}</span>`
    ).join('');
    const el = $('regionSpotlight');
    el.dataset.num = c.num;
    el.innerHTML =
      `<div class="ht-spot-head"><span class="ht-spot-kicker">${esc(tf.spotlightKicker)}</span>` +
        `<span class="ht-spot-count">${esc(fmt(tf.spotlightCount, { n: num(c.num) }))}</span></div>` +
      `<div class="ht-spot-body">` +
        `<h3 class="ht-spot-title">${esc(cname(c))}</h3>` +
        `<p class="ht-spot-tradition">${esc(fa ? c.tradition_fa : c.tradition_en)}</p>` +
        `<p class="ht-spot-significance">${esc(fa ? c.significance_fa : c.significance_en)}</p>` +
        `<div class="ht-spot-block"><span class="ht-spot-label">${esc(tf.woolLabel)}</span><p class="ht-spot-wool">${esc(fa ? c.wool_fa : c.wool_en)}</p></div>` +
        `<div class="ht-spot-block"><span class="ht-spot-label">${esc(tf.dyesLabel)}</span><div class="ht-spot-dyes">${dyeChips}</div></div>` +
        `<button type="button" class="ht-btn ht-btn-gold ht-spot-jump" data-jump-dossier="${esc(c.dossierId)}">${esc(tf.jumpDossier)}</button>` +
      `</div>`;
    if (animate) {
      el.classList.remove('is-swapping');
      void el.offsetWidth;
      el.classList.add('is-swapping');
      window.setTimeout(() => el.classList.remove('is-swapping'), 450);
    }
  }

  function setActiveCenter(id, opts) {
    if (!DATA.map.centers.some((c) => c.id === id)) return;
    const changed = state.activeCenter !== id;
    state.activeCenter = id;
    $('pinLayer').querySelectorAll('.ht-pin').forEach((b) => {
      const on = b.dataset.center === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('mapSvg').querySelectorAll('.map-region').forEach((p) => p.classList.toggle('active', p.dataset.center === id));
    const active = centerById(id);
    const glow = $('mapRegionGlow');
    if (glow) { glow.setAttribute('cx', active.x); glow.setAttribute('cy', active.y); }
    $('centerChips').querySelectorAll('.ht-center-chip').forEach((b) => {
      const on = b.dataset.center === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
      if (on && opts && opts.scrollChip && b.scrollIntoView) {
        try { b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); } catch (_) {}
      }
    });
    renderSpotlight(changed || (opts && opts.animate));
  }

  /* ================= Section B · timeline ribbon ================= */
  function renderTimeline() {
    const tf = t();
    const fa = state.lang === 'fa';
    $('timelineTrack').innerHTML = DATA.timeline.map((era, i) => {
      const active = i === state.activeEra;
      return `<button type="button" class="ht-era${active ? ' active' : ''}" role="tab" aria-selected="${active}" data-era="${i}">` +
        `<span class="ht-era-node">${num(pad2(i + 1))}</span>` +
        `<span class="ht-era-card">` +
          `<span class="ht-era-year">${esc(fa ? era.year_fa : era.year_en)}</span>` +
          `<span class="ht-era-title">${esc(fa ? era.title_fa : era.title_en)}</span>` +
          `<span class="ht-era-tag">${esc(fa ? era.tag_fa : era.tag_en)}</span>` +
        `</span>` +
      `</button>`;
    }).join('');
    renderTimelineDetail();
  }

  function renderTimelineDetail() {
    const tf = t();
    const fa = state.lang === 'fa';
    const era = DATA.timeline[state.activeEra];
    const det = $('timelineDetail');
    det.dataset.num = pad2(state.activeEra + 1);
    det.innerHTML =
      `<span class="ht-tl-kicker">${esc(tf.timelineEyebrow.split('·').pop().trim())} · ${esc(num(pad2(state.activeEra + 1)))} / 04</span>` +
      `<h3 class="ht-tl-title">${esc(fa ? era.title_fa : era.title_en)}</h3>` +
      `<p class="ht-tl-body">${esc(fa ? era.body_fa : era.body_en)}</p>` +
      `<span class="ht-tl-tag">${esc(fa ? era.tag_fa : era.tag_en)}</span>`;
    det.classList.remove('is-swapping');
    void det.offsetWidth;
    det.classList.add('is-swapping');
    const prog = $('timelineProgress');
    if (prog) prog.style.width = (((state.activeEra + 1) / DATA.timeline.length) * 100) + '%';
  }

  function setActiveEra(i) {
    state.activeEra = Math.max(0, Math.min(DATA.timeline.length - 1, i));
    $('timelineTrack').querySelectorAll('.ht-era').forEach((b) => {
      const on = +b.dataset.era === state.activeEra;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    renderTimelineDetail();
  }

  /* ================= Section C · essay (verbatim) ================= */
  function renderEssay() {
    const blocks = DATA.essay[state.lang] || DATA.essay.en;
    const host = $('essayBody');
    host.innerHTML = '';
    host.setAttribute('lang', state.lang === 'fa' ? 'fa' : 'en');
    blocks.forEach((b) => {
      let el;
      if (b.type === 'title') { el = document.createElement('h3'); el.className = 'essay-title'; }
      else if (b.type === 'h') { el = document.createElement('h4'); el.className = 'essay-h'; }
      else if (b.type === 'bullet') { el = document.createElement('p'); el.className = 'essay-bullet'; }
      else { el = document.createElement('p'); el.className = 'essay-p'; }
      el.textContent = b.text;
      host.appendChild(el);
    });
  }

  /* ================= Section D · motif decoder ================= */
  function renderMotifBar() {
    $('motifBar').innerHTML = DATA.motifs.map((m) => {
      const active = m.id === state.activeMotif;
      return `<button type="button" class="ht-motif-pill${active ? ' active' : ''}" role="tab" aria-selected="${active}" data-motif="${m.id}" id="motifTab-${m.id}">` +
        motifIcon(m.icon) + `<span>${esc(state.lang === 'fa' ? m.name_fa : m.name_en)}</span></button>`;
    }).join('');
  }

  function renderMotifDetail(animate) {
    const tf = t();
    const fa = state.lang === 'fa';
    const m = DATA.motifs.find((x) => x.id === state.activeMotif) || DATA.motifs[0];
    const el = $('motifDetail');
    el.innerHTML =
      `<div class="ht-motif-icon">${motifIcon(m.icon)}</div>` +
      `<div class="ht-motif-info">` +
        `<span class="ht-motif-kicker">${esc(tf.motifEyebrow.split('·').pop().trim())} · ${esc(num(m.num))} / ${esc(num('05'))}</span>` +
        `<h3 class="ht-motif-name">${esc(fa ? m.name_fa : m.name_en)}</h3>` +
        `<span class="ht-motif-tag">${esc(fa ? m.tag_fa : m.tag_en)}</span>` +
        `<p class="ht-motif-meaning"><strong>${esc(tf.motifMeaningLabel)}:</strong> ${esc(fa ? m.meaning_fa : m.meaning_en)}</p>` +
        `<p class="ht-motif-detail-text">${esc(fa ? m.detail_fa : m.detail_en)}</p>` +
      `</div>`;
    el.setAttribute('aria-labelledby', 'motifTab-' + m.id);
    if (animate) {
      el.classList.remove('is-swapping');
      void el.offsetWidth;
      el.classList.add('is-swapping');
      window.setTimeout(() => el.classList.remove('is-swapping'), 450);
    }
  }

  function setActiveMotif(id) {
    if (!DATA.motifs.some((m) => m.id === id)) return;
    state.activeMotif = id;
    $('motifBar').querySelectorAll('.ht-motif-pill').forEach((b) => {
      const on = b.dataset.motif === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    renderMotifDetail(true);
  }

  /* ================= Section E · museum archive & modal ================= */
  const FILTERS = ['all', 'classical', 'tribal', 'kilim', 'narrative'];

  function filterDossiers(list) {
    return state.filter === 'all' ? list : list.filter((d) => d.category === state.filter);
  }

  function renderFilters() {
    const tf = t();
    const counts = { all: DATA.dossiers.length };
    FILTERS.forEach((f) => { if (f !== 'all') counts[f] = DATA.dossiers.filter((d) => d.category === f).length; });
    $('dossierFilters').innerHTML = FILTERS.map((f) =>
      `<button type="button" class="ht-filter${state.filter === f ? ' active' : ''}" data-filter="${f}" aria-pressed="${state.filter === f}">${esc(tf.filters[f])}</button>`
    ).join('');
    const visible = filterDossiers(DATA.dossiers).length;
    $('archiveCount').textContent = fmt(tf.archiveCount, { n: num(pad2(visible)) });
  }

  function renderDossiers() {
    const tf = t();
    const fa = state.lang === 'fa';
    const list = filterDossiers(DATA.dossiers);
    $('dossierGrid').innerHTML = list.map((d) =>
      `<article class="ht-dossier-card" data-dossier="${d.id}">` +
        `<div class="ht-dossier-top"><span class="ht-dossier-num">${esc(num(d.num))}</span><span class="ht-dossier-cat">${esc(tf.filters[d.category])}</span></div>` +
        `<p class="ht-dossier-era">${esc(fa ? d.era_fa : d.era_en)}</p>` +
        `<h3 class="ht-dossier-title">${esc(fa ? d.title_fa : d.title_en)}</h3>` +
        `<p class="ht-dossier-sub">${esc(fa ? d.subtitle_fa : d.subtitle_en)}</p>` +
        `<button type="button" class="ht-dossier-btn" data-open-dossier="${d.id}">${esc(tf.readDossier)}</button>` +
      `</article>`
    ).join('');
    renderFilters();
  }

  function setFilter(f) {
    if (!FILTERS.includes(f)) return;
    state.filter = f;
    renderFilters();
    renderDossiers();
  }

  function modalMarkup(d) {
    const tf = t();
    const fa = state.lang === 'fa';
    const idx = DATA.dossiers.findIndex((x) => x.id === d.id);
    const total = DATA.dossiers.length;
    const prevArrow = fa ? '→' : '←';
    const nextArrow = fa ? '←' : '→';
    const isWar = d.id === 'war_rugs';
    const exploreLabel = isWar ? tf.modalExploreWar : tf.modalExplore;
    const prose = (fa ? d.provenance_fa : d.provenance_en).map((p) => `<p>${esc(p)}</p>`).join('');
    const dyes = d.dyes.map((dy) =>
      `<div class="ht-dye-item">` +
        `<i style="background:${esc(dy.hex)}" aria-hidden="true"></i>` +
        `<div><div class="ht-dye-name">${esc(fa ? dy.color_fa : dy.color_en)}</div>` +
        `<div class="ht-dye-plant">${esc(fa ? dy.plant_fa : dy.plant_en)}</div>` +
        `<div class="ht-dye-hex">${esc(dy.hex)}</div></div>` +
      `</div>`
    ).join('');
    const sources = d.sources.map((s) => `<li>${esc(s)}</li>`).join('');
    return (
      `<p class="ht-modal-kicker"><span></span>${esc(tf.modalKicker)} · ${esc(num(d.num))} / ${esc(num(pad2(total)))}</p>` +
      `<h2 class="ht-modal-title" id="modalTitle">${esc(fa ? d.title_fa : d.title_en)}</h2>` +
      `<p class="ht-modal-sub" id="modalSub">${esc(fa ? d.subtitle_fa : d.subtitle_en)}</p>` +
      `<p class="ht-modal-era">${esc(fa ? d.era_fa : d.era_en)}</p>` +
      `<div class="ht-modal-sec"><h3 class="ht-modal-sec-title">${esc(tf.modalProvenance)}</h3><div class="ht-modal-prose">${prose}</div></div>` +
      `<div class="ht-modal-sec"><h3 class="ht-modal-sec-title">${esc(tf.modalWeave)}</h3><div class="ht-info-grid">` +
        `<div class="ht-info-box wide"><b>${esc(tf.modalWeave)}</b><span>${esc(fa ? d.weave_fa : d.weave_en)}</span></div>` +
        `<div class="ht-info-box"><b>${esc(tf.modalKnot)}</b><span>${esc(fa ? d.knot_fa : d.knot_en)}</span></div>` +
        `<div class="ht-info-box span2"><b>${esc(tf.modalMaterials)}</b><span>${esc(fa ? d.materials_fa : d.materials_en)}</span></div>` +
      `</div></div>` +
      `<div class="ht-modal-sec"><h3 class="ht-modal-sec-title">${esc(tf.modalDyes)}</h3><div class="ht-dye-grid">${dyes}</div></div>` +
      `<div class="ht-modal-sec"><h3 class="ht-modal-sec-title">${esc(tf.modalSources)}</h3><ul class="ht-modal-sources">${sources}</ul>` +
        `<p class="ht-modal-attribution">${esc(tf.modalAttribution)}</p></div>` +
      `<div class="ht-modal-footer">` +
        `<div class="ht-modal-nav"><button type="button" data-modal-prev aria-label="${esc(tf.modalPrev)}">${prevArrow} ${esc(tf.modalPrev)}</button>` +
        `<button type="button" data-modal-next aria-label="${esc(tf.modalNext)}">${esc(tf.modalNext)} ${nextArrow}</button></div>` +
        `<a class="ht-btn ht-btn-gold" href="${esc(d.studioHref)}">${esc(exploreLabel)} <span aria-hidden="true">↗</span></a>` +
      `</div>`
    );
  }

  function openDossier(id, trigger) {
    const d = dossierById(id);
    const modal = $('dossierModal');
    state.modalId = d.id;
    state.modalTrigger = trigger || document.activeElement;
    $('modalScroll').innerHTML = modalMarkup(d);
    $('modalClose').setAttribute('aria-label', t().modalClose);
    if (modal.hidden) {
      modal.hidden = false;
      document.body.classList.add('ht-modal-open');
      document.body.style.overflow = 'hidden';
    }
    const panel = modal.querySelector('.ht-modal-panel');
    try { panel.focus({ preventScroll: true }); } catch (_) {}
    $('modalScroll').scrollTop = 0;
  }

  function closeDossier() {
    const modal = $('dossierModal');
    if (modal.hidden) return;
    modal.hidden = true;
    state.modalId = null;
    document.body.classList.remove('ht-modal-open');
    document.body.style.overflow = '';
    const trig = state.modalTrigger;
    state.modalTrigger = null;
    if (trig && typeof trig.focus === 'function' && document.contains(trig)) {
      try { trig.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function stepDossier(dir) {
    if (!state.modalId) return;
    const idx = DATA.dossiers.findIndex((d) => d.id === state.modalId);
    const next = (idx + dir + DATA.dossiers.length) % DATA.dossiers.length;
    openDossier(DATA.dossiers[next].id, state.modalTrigger);
  }

  function trapModalFocus(e) {
    if (e.key !== 'Tab' || $('dossierModal').hidden) return;
    const panel = $('dossierModal').querySelector('.ht-modal-panel');
    const focusables = Array.from(panel.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])'))
      .filter((el) => !el.hidden && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  function jumpToDossier(id) {
    if (!DATA.dossiers.some((d) => d.id === id)) return;
    if (state.filter !== 'all') {
      state.filter = 'all';
      renderFilters();
      renderDossiers();
    }
    const card = $('dossierGrid').querySelector(`[data-dossier="${id}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.remove('flash');
    void card.offsetWidth;
    card.classList.add('flash');
    window.setTimeout(() => card.classList.remove('flash'), 1800);
    const btn = card.querySelector('.ht-dossier-btn');
    if (btn) try { btn.focus({ preventScroll: true }); } catch (_) {}
  }

  /* ================= events ================= */
  function bindEvents() {
    $('hLangEn').addEventListener('click', () => setLang('en'));
    $('hLangFa').addEventListener('click', () => setLang('fa'));

    // map pins / chips / region shapes
    document.addEventListener('click', (e) => {
      const pin = e.target.closest ? e.target.closest('.ht-pin, .ht-center-chip') : null;
      if (pin && pin.dataset.center) {
        setActiveCenter(pin.dataset.center, { scrollChip: true, animate: true });
        return;
      }
      if (e.target && e.target.matches && e.target.matches('.map-region') && e.target.dataset.center) {
        setActiveCenter(e.target.dataset.center, { scrollChip: true, animate: true });
        return;
      }
      const jump = e.target.closest ? e.target.closest('[data-jump-dossier]') : null;
      if (jump) {
        e.preventDefault();
        jumpToDossier(jump.dataset.jumpDossier);
        return;
      }
      const eraBtn = e.target.closest ? e.target.closest('[data-era]') : null;
      if (eraBtn) { setActiveEra(+eraBtn.dataset.era); return; }
      const motifBtn = e.target.closest ? e.target.closest('[data-motif]') : null;
      if (motifBtn) { setActiveMotif(motifBtn.dataset.motif); return; }
      const filterBtn = e.target.closest ? e.target.closest('[data-filter]') : null;
      if (filterBtn) { setFilter(filterBtn.dataset.filter); return; }
      const openBtn = e.target.closest ? e.target.closest('[data-open-dossier]') : null;
      if (openBtn) { openDossier(openBtn.dataset.openDossier, openBtn); return; }
      if (e.target.closest && e.target.closest('[data-modal-close]')) { closeDossier(); return; }
      const prev = e.target.closest ? e.target.closest('[data-modal-prev]') : null;
      if (prev) { stepDossier(-1); return; }
      const next = e.target.closest ? e.target.closest('[data-modal-next]') : null;
      if (next) { stepDossier(1); return; }
    });

    document.addEventListener('keydown', (e) => {
      const modal = $('dossierModal');
      if (!modal.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeDossier(); return; }
        if (e.key === 'Tab') { trapModalFocus(e); return; }
        if (state.modalId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          const rtl = document.documentElement.dir === 'rtl';
          const forward = rtl ? e.key === 'ArrowLeft' : e.key === 'ArrowRight';
          if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
          e.preventDefault();
          stepDossier(forward ? 1 : -1);
        }
        return;
      }
      // keyboard arrows on active map pin layer / timeline / motif bar
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const a = document.activeElement;
        if (!a || !a.dataset) return;
        if (a.classList && a.classList.contains('ht-pin')) {
          const cs = DATA.map.centers;
          const i = cs.findIndex((c) => c.id === state.activeCenter);
          const rtl = document.documentElement.dir === 'rtl';
          const dir = (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) ? 1 : -1;
          const next = cs[(i + dir + cs.length) % cs.length];
          setActiveCenter(next.id, { animate: true, scrollChip: true });
          const target = $('pinLayer').querySelector(`[data-center="${next.id}"]`);
          if (target) target.focus();
          e.preventDefault();
        } else if (a.dataset.era !== undefined) {
          const step = e.key === 'ArrowRight' ? 1 : -1;
          const rtl = document.documentElement.dir === 'rtl';
          const d = rtl ? -step : step;
          setActiveEra(state.activeEra + d);
          const tab = $('timelineTrack').querySelector(`[data-era="${state.activeEra}"]`);
          if (tab) tab.focus();
          e.preventDefault();
        } else if (a.dataset.motif !== undefined) {
          const ms = DATA.motifs;
          const i = ms.findIndex((m) => m.id === state.activeMotif);
          const rtl = document.documentElement.dir === 'rtl';
          const step = e.key === 'ArrowRight' ? 1 : -1;
          const d = rtl ? -step : step;
          const next = ms[(i + d + ms.length) % ms.length];
          setActiveMotif(next.id);
          const tab = $('motifBar').querySelector(`[data-motif="${next.id}"]`);
          if (tab) tab.focus();
          e.preventDefault();
        }
      }
    });

    // Escape closes modal on backdrop handled by data-modal-close; close button aria label updated on lang switch.
  }

  function setLang(lang) {
    if (lang !== 'en' && lang !== 'fa') return;
    if (state.lang === lang) return;
    state.lang = lang;
    try { localStorage.setItem('negaar-lang', lang); } catch (_) {}
    applyStaticUI();
    renderMapSvg();
    renderPins();
    renderSpotlight(false);
    renderTimeline();
    renderEssay();
    renderMotifBar();
    renderMotifDetail(false);
    renderDossiers();
    if (state.modalId) {
      $('modalScroll').innerHTML = modalMarkup(dossierById(state.modalId));
      $('modalClose').setAttribute('aria-label', t().modalClose);
      $('modalScroll').scrollTop = 0;
    }
  }

  function init() {
    try { state.lang = localStorage.getItem('negaar-lang') === 'fa' ? 'fa' : 'en'; } catch (_) { state.lang = 'en'; }
    state.activeCenter = DATA.map.centers[0].id;
    state.activeEra = 0;
    state.activeMotif = DATA.motifs[0].id;
    state.filter = 'all';
    applyStaticUI();
    renderMapSvg();
    renderPins();
    renderSpotlight(false);
    renderTimeline();
    renderEssay();
    renderMotifBar();
    renderMotifDetail(false);
    renderDossiers();
    // initial timeline progress after layout
    window.requestAnimationFrame(() => { const p = $('timelineProgress'); if (p) p.style.width = (1 / DATA.timeline.length * 100) + '%'; });
    bindEvents();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
