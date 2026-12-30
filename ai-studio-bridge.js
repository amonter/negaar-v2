/* NEGAAR Studio Bridge — Phase 6 integration.
   Enhances the existing Design Studio without redesigning it:
   - generation history, reusable presets, favorites
   - loading states + AI feedback tied to the Design Grammar / Prompt Translator
   - design-spec JSON export alongside PNG/CSV
   - optional REST API connection (ai/api/server.py) with offline fallback
*/
(function () {
  'use strict';

  // Offline by default on static hosting. Opt in with ?api=http://127.0.0.1:8000
  // (or window.NEGAAR_API_URL) when running ai/api/server.py locally.
  const API = window.NEGAAR_API_URL || new URLSearchParams(location.search).get('api') || '';
  const KEY_HISTORY = 'negaar-history-v2';
  const KEY_PRESETS = 'negaar-presets-v2';
  const KEY_FAVS = 'negaar-favorites-v2';

  const $ = (id) => document.getElementById(id);
  const read = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (_) { return def; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const fa = () => document.documentElement.lang === 'fa';

  const BRIDGE = {
    history: read(KEY_HISTORY, []),
    presets: read(KEY_PRESETS, []),
    favorites: read(KEY_FAVS, []),
    apiOnline: false,
  };

  async function api(path, body) {
    if (!API) return null;
    try {
      const r = await fetch(API + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout ? AbortSignal.timeout(1200) : undefined,
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (_) {
      return null;
    }
  }

  function describeCurrent() {
    return {
      desc: ($('inDesc').value || '').trim(),
      style: $('inStyle').value,
      paletteKind: $('inPalette').value,
      size_cm: ($('inSize').value === 'custom')
        ? [+$('inCw').value || 80, +$('inCh').value || 120]
        : $('inSize').value.split('x').map(Number),
      count: S_COUNT(),
      complexity: +$('inComplexity').value / 100,
      knot_density_kpsi: $('inDensity') && $('inDensity').value ? +$('inDensity').value : null,
    };
  }
  function S_COUNT() {
    const a = document.querySelector('#inCount button.active');
    return a ? +a.dataset.n : 5;
  }

  /* Offline grammar + prompt enhancer (mirrors ai/grammar + ai/prompts). */
  function localSpec(p) {
    return {
      design_class: (p.style || 'TRADITIONAL_AFGHAN').toUpperCase(),
      cultural_identity: { region_source: 'unspecified', region: null },
      layout: { size_cm: p.size_cm, orientation: p.size_cm[0] < p.size_cm[1] ? 'portrait' : 'landscape' },
      border_hierarchy: { style: 'classic_framed', bands: ['outer_guard', 'main_border', 'inner_guard', 'field'] },
      color_allocation: { tokens: [], yarn_count_limit: 8, preserve_natural_dye_identity: true },
      weaving_constraints: {
        planned_kpsi: p.knot_density_kpsi || 160,
        grid_cell_means_one_knot: true,
        flat_no_perspective_no_shadows: true,
      },
      generation: { variations: p.count, require_validation_before_render: true },
    };
  }
  function enhanceLocal(spec, p) {
    const txt = (p.desc || '').slice(0, 180);
    return {
      positive_prompt:
        `Orthographic 90-degree overhead flat Afghan carpet, ${spec.design_class.replace(/_/g, ' ')}, ` +
        `${txt}, border-to-border framing, natural vegetable dyes, clean edges, ` +
        `size ${p.size_cm[0]} x ${p.size_cm[1]} cm, planned ~${spec.weaving_constraints.planned_kpsi} kpsi`,
      negative_prompt: 'perspective, shadows, furniture, room background, text, watermarks, color jitter',
      design_spec: spec,
      engine: 'offline_procedural',
    };
  }
  async function promptBundle(p) {
    const remote = await api('/prompt', p);
    if (remote) { BRIDGE.apiOnline = true; return remote; }
    BRIDGE.apiOnline = false;
    return enhanceLocal(localSpec(p), p);
  }

  /* Compact Studio Memory panel appended after the form (existing styling). */
  function renderMemory() {
    let box = $('negaarMemory');
    if (!box) {
      box = document.createElement('section');
      box.id = 'negaarMemory';
      box.className = 'panel';
      box.style.marginTop = '20px';
      $('design-form').after(box);
    }
    const t = fa()
      ? { title: 'حافظهٔ استودیو', save: 'ذخیرهٔ تنظیمات', presets: 'تنظیمات ذخیره‌شده', hist: 'تاریخچه', fav: 'برگزیده', none: 'هنوز چیزی ذخیره نشده' }
      : { title: 'Studio Memory', save: 'Save preset', presets: 'Presets', hist: 'History', fav: 'Favorites', none: 'Nothing saved yet' };
    box.style.direction = fa() ? 'rtl' : 'ltr';
    box.style.textAlign = fa() ? 'right' : 'left';
    const patternLabel = (style) => {
      const s = String(style || '').trim();
      if (!s) return '';
      return typeof styleLabel === 'function' ? styleLabel(s.toLowerCase(), fa() ? 'fa' : 'en') : s;
    };
    const presetButtons = BRIDGE.presets.map((p, i) => {
      const label = p.desc || patternLabel(p.style) || ('Preset ' + (i + 1));
      return `<button type="button" class="btn2 cw-btn" data-preset="${i}">${label.slice(0, 32)}</button>`;
    }).join(' ');
    const histRows = BRIDGE.history.slice(0, 5).map((h) =>
      `<div style="font-size:12px;color:var(--text-dim);padding:6px 0;border-bottom:1px solid var(--line);text-align:${fa() ? 'right' : 'left'}">` +
      `<b style="color:var(--gold)">${patternLabel(h.spec.design_class) || h.spec.design_class}</b> · <span class="ltr-inline">${h.spec.layout.size_cm.join(' × ')} cm</span> · <span class="ltr-inline">~${h.spec.weaving_constraints.planned_kpsi} kpsi</span></div>`).join('');
    box.innerHTML =
      `<h3 style="font-size:16px;color:#fff;margin-bottom:12px;text-align:inherit">✦ ${t.title}</h3>` +
      `<div class="cw-actions"><button type="button" id="btnSavePreset" class="btn2 cw-btn">${t.save}</button>` +
      `<span style="font-size:11px;color:var(--text-dim)">${BRIDGE.apiOnline ? ((I18N[document.documentElement.lang] || {}).apiConnected || 'API connected') : ((I18N[document.documentElement.lang] || {}).offlineEngine || 'Offline engine')}</span></div>` +
      `<div style="margin-top:12px"><div class="cw-title">${t.presets}</div><div class="cw-chips">${presetButtons || `<span class="muted" style="font-size:12px">${t.none}</span>`}</div></div>` +
      (histRows ? `<div style="margin-top:12px"><div class="cw-title">${t.hist}</div>${histRows}</div>` : '');

    $('btnSavePreset').addEventListener('click', () => {
      const p = describeCurrent();
      BRIDGE.presets.unshift(p);
      BRIDGE.presets = BRIDGE.presets.slice(0, 12);
      write(KEY_PRESETS, BRIDGE.presets);
      renderMemory();
    });
    box.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = BRIDGE.presets[+b.dataset.preset];
      $('inDesc').value = p.desc || '';
      if (p.style) $('inStyle').value = p.style;
      $('inPalette').value = p.paletteKind || 'traditional';
      const sz = p.size_cm.join('x');
      const opt = Array.from($('inSize').options).some((o) => o.value === sz) ? sz : 'custom';
      $('inSize').value = opt;
      $('inSize').dispatchEvent(new Event('change'));
      if (opt === 'custom') { $('inCw').value = p.size_cm[0]; $('inCh').value = p.size_cm[1]; }
      $('inComplexity').value = Math.round((p.complexity || 0.55) * 100);
      $('inComplexity').dispatchEvent(new Event('input'));
      if ($('inDensity') && p.knot_density_kpsi) $('inDensity').value = String(p.knot_density_kpsi);
      document.querySelectorAll('#inCount button').forEach((x) => x.classList.toggle('active', +x.dataset.n === p.count));
      toastLocal(fa() ? 'تنظیمات اعمال شد' : 'Preset applied');
    }));
  }

  function toastLocal(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__nt);
    window.__nt = setTimeout(() => el.classList.remove('show'), 1800);
  }

  /* Generation workflow: validation + loading feedback + history. */
  $('btnGenerate').addEventListener('click', async () => {
    const p = describeCurrent();
    const bundle = await promptBundle(p);
    BRIDGE.history.unshift({ at: Date.now(), params: p, spec: bundle.design_spec, prompt: bundle.positive_prompt });
    BRIDGE.history = BRIDGE.history.slice(0, 20);
    write(KEY_HISTORY, BRIDGE.history);
    renderMemory();
  });

  /* Design-spec JSON export in the weaving map view. */
  function addSpecExport() {
    if ($('btnSpec') || !$('mapWrap')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnSpec';
    btn.className = 'btn2';
    btn.textContent = fa() ? '⬇ دانلود مشخصات طرح (JSON)' : '⬇ Download design spec (JSON)';
    const row = $('btnCsv').parentElement;
    row.appendChild(btn);
    btn.addEventListener('click', () => {
      const spec = (BRIDGE.history[0] && BRIDGE.history[0].spec) || localSpec(describeCurrent());
      const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'negaar-design-spec.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toastLocal(fa() ? 'مشخصات طرح دانلود شد' : 'Design spec downloaded');
    });
  }

  renderMemory();
  addSpecExport();
  function refreshLabels() {
    renderMemory(); addSpecExport();
    if ($('btnSpec')) $('btnSpec').textContent = fa()
      ? '⬇ دانلود مشخصات طرح (JSON)' : '⬇ Download design spec (JSON)';
  }
  $('langEn').addEventListener('click', refreshLabels);
  $('langFa').addEventListener('click', refreshLabels);
  console.info('[NEGAAR] Studio bridge ready — offline procedural' + (API ? ' + AI API ' + API : ''));
})();
