/* NEGAAR P1 — Production workflow: Undo/Redo, My Designs library,
   Production Cost & Material Estimator. Bilingual EN/Dari, no UI redesign.
   Uses the controlled surface exposed by app.js (window.NEGAAR_STUDIO).
*/
(function () {
  'use strict';
  const NS = window.NEGAAR_STUDIO;
  if (!NS) return;
  const { S, toast, T, buildSelects, renderCards, renderMapColors, drawMap,
          renderPreviewCard, openMap, generateDesign, showTab } = NS;
  const $ = (id) => document.getElementById(id);
  const fa = () => document.documentElement.lang === 'fa';
  const KEY = 'negaar-my-designs-v2';

  /* =================== UNDO / REDO =================== */
  const undoStack = [], redoStack = [];
  const LIMIT = 25;
  let capturing = false;

  function snapshot() {
    return {
      desc: $('inDesc').value,
      style: S.style,
      paletteKind: S.paletteKind,
      sizeVal: $('inSize').value,
      cw: $('inCw').value, ch: $('inCh').value,
      complexity: S.complexity,
      densityKpsi: S.densityKpsi,
      count: S.count,
      colors: S.colors.slice(),
      border: { ...S.border },
      mapColors: S.mapColors ? S.mapColors.slice() : null,
      // store only seeds/params (grids regenerate deterministically)
      designs: S.designs.map((d) => ({
        seed: d.seed, style: d.style, sizeCm: d.sizeCm.slice(),
        complexity: d.complexity, paletteKind: d.paletteKind,
        desc: d.desc, densityKpsi: d.densityKpsi, border: d.border,
        palette: d.palette.slice(), fromRefine: !!d.fromRefine,
      })),
      activeMapSeed: S.map ? S.map.seed : null,
    };
  }

  function restore(snap) {
    capturing = true;
    $('inDesc').value = snap.desc || '';
    S.style = snap.style || '';
    S.paletteKind = snap.paletteKind || 'traditional';
    S.sizeCm = snap.sizeVal === 'custom'
      ? [Math.max(20, Math.min(600, +snap.cw || 80)), Math.max(20, Math.min(600, +snap.ch || 120))]
      : snap.sizeVal.split('x').map(Number);
    S.complexity = snap.complexity;
    S.densityKpsi = snap.densityKpsi;
    S.count = snap.count;
    S.colors = snap.colors.slice();
    S.border = { ...snap.border };
    $('inComplexity').value = Math.round(S.complexity * 100);
    $('inCw').value = snap.cw; $('inCh').value = snap.ch;
    buildSelects();
    S.designs = (snap.designs || []).map((r) => {
      const d = generateDesign({
        seed: r.seed, sizeCm: r.sizeCm, complexity: r.complexity,
        paletteKind: r.paletteKind, desc: r.desc, style: r.style,
        densityKpsi: r.densityKpsi, border: r.border,
      });
      d.palette = r.palette.slice();
      d.fromRefine = !!r.fromRefine;
      return d;
    });
    renderCards();
    if (snap.activeMapSeed != null) {
      const active = S.designs.find((d) => d.seed === snap.activeMapSeed) || S.designs[0];
      if (active) {
        S.mapColors = snap.mapColors ? snap.mapColors.slice() : active.palette.slice();
        openMap(active, { keepView: true });
      }
    }
    capturing = false;
    updateUndoButtons();
  }

  function pushUndo() {
    if (capturing) return;
    undoStack.push(snapshot());
    if (undoStack.length > LIMIT) undoStack.shift();
    redoStack.length = 0;
    updateUndoButtons();
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    restore(undoStack.pop());
    toast(T().toastUndo);
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    restore(redoStack.pop());
    toast(T().toastRedo);
  }
  function updateUndoButtons() {
    if ($('btnUndo')) $('btnUndo').disabled = undoStack.length === 0;
    if ($('btnRedo')) $('btnRedo').disabled = redoStack.length === 0;
  }

  // Capture before a change (delegated on the form + map yarn controls)
  const form = $('design-form');
  form.addEventListener('change', (e) => {
    if (['inCw', 'inCh'].includes(e.target.id)) return; // input event handles these
    pushUndo();
  });
  let inputTimer = null;
  form.addEventListener('input', (e) => {
    if (['inCw', 'inCh', 'inComplexity', 'inBorderWidth'].includes(e.target.id)) {
      clearTimeout(inputTimer);
      inputTimer = setTimeout(pushUndo, 500);
    }
  });
  $('btnUndo').addEventListener('click', undo);
  $('btnRedo').addEventListener('click', redo);
  $('mapSwatches').addEventListener('change', () => pushUndo());
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault(); redo();
    }
  });
  updateUndoButtons();

  /* =================== MY DESIGNS LIBRARY =================== */
  function loadLibrary() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (_) { return []; }
  }
  function saveLibrary(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); return true; }
    catch (_) { toast(T().storageFull || 'Storage full — export your designs'); return false; }
  }
  function currentProject() {
    const active = S.map || S.designs[0] || null;
    return {
      version: 2,
      savedAt: new Date().toISOString(),
      params: {
        desc: $('inDesc').value, style: S.style, paletteKind: S.paletteKind,
        sizeCm: S.sizeCm.slice(), complexity: S.complexity,
        densityKpsi: S.densityKpsi, count: S.count,
        colors: S.colors.slice(), border: { ...S.border },
      },
      mapColors: S.mapColors ? S.mapColors.slice() : null,
      design: active ? {
        seed: active.seed, style: active.style, sizeCm: active.sizeCm.slice(),
        complexity: active.complexity, paletteKind: active.paletteKind,
        desc: active.desc, densityKpsi: active.densityKpsi,
        border: active.border, palette: active.palette.slice(),
      } : null,
    };
  }
  function applyProject(proj) {
    capturing = true;
    const p = proj.params || {};
    $('inDesc').value = p.desc || '';
    S.style = p.style || '';
    S.paletteKind = p.paletteKind || 'traditional';
    S.sizeCm = (p.sizeCm || [80, 120]).slice();
    S.complexity = p.complexity != null ? p.complexity : 0.55;
    S.densityKpsi = p.densityKpsi != null ? p.densityKpsi : null;
    S.count = p.count || 5;
    S.colors = (p.colors || S.colors).slice();
    S.border = { borderStyle: 'hashieh_rosette', borderWidthRatio: 0.14, cornerSolution: 'square_rosette', ...(p.border || {}) };
    $('inComplexity').value = Math.round(S.complexity * 100);
    $('inCw').value = S.sizeCm[0]; $('inCh').value = S.sizeCm[1];
    buildSelects();
    if (proj.design) {
      const d = proj.design;
      const built = generateDesign({
        seed: d.seed, sizeCm: d.sizeCm, complexity: d.complexity,
        paletteKind: d.paletteKind, desc: d.desc, style: d.style,
        densityKpsi: d.densityKpsi, border: d.border,
      });
      built.palette = (d.palette || built.palette).slice();
      S.designs = [built];
      renderCards();
      S.mapColors = (proj.mapColors || built.palette).slice();
      openMap(built);
    }
    capturing = false;
    updateUndoButtons();
  }

  function renderLibrary() {
    const box = $('myDesignsList');
    if (!box) return;
    const items = loadLibrary();
    box.innerHTML = '';
    if (!items.length) {
      box.innerHTML = `<span class="muted" style="font-size:12px">${T().noSavedDesigns}</span>`;
      return;
    }
    items.forEach((it) => {
      const chip = document.createElement('div');
      chip.className = 'cw-chip';
      chip.innerHTML = `<span class="cw-name">${escapeHtml(it.name)}</span>` +
        `<span style="font-size:11px;color:var(--text-dim)">${it.project.design ? '<span class="ltr-inline">' + it.project.design.sizeCm.join(' × ') + ' cm</span>' : ''}</span>`;
      const tools = document.createElement('div');
      tools.className = 'cw-tools';
      const actions = [
        ['open', T().open, () => { applyProject(it.project); showTab('design'); toast(T().toastOpened); }],
        ['rename', '✎', () => {
          const n = prompt(T().renameDesign, it.name);
          if (n == null || !n.trim()) return;
          it.name = n.trim().slice(0, 60);
          saveLibrary(items); renderLibrary();
        }],
        ['duplicate', '⧉', () => {
          items.unshift({ id: 'd' + Date.now(), name: it.name + ' ' + T().copySuffix, project: JSON.parse(JSON.stringify(it.project)) });
          saveLibrary(items); renderLibrary(); toast(T().toastDuplicated);
        }],
        ['delete', '✕', () => {
          if (!confirm(T().confirmDelete)) return;
          saveLibrary(items.filter((x) => x.id !== it.id)); renderLibrary(); toast(T().toastDeleted);
        }],
      ];
      actions.forEach(([cls, label, fn]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cw-tool' + (cls === 'delete' ? ' cw-del' : '');
        b.textContent = label; b.title = label;
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        tools.appendChild(b);
      });
      chip.appendChild(tools);
      box.appendChild(chip);
    });
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  $('btnSaveDesign').addEventListener('click', () => {
    const items = loadLibrary();
    const suggested = (S.map && S.map.style ? S.map.style.toUpperCase() : T().designOf) + ' ' + (items.length + 1);
    const name = (prompt(T().saveDesignName, suggested) || '').trim().slice(0, 60);
    if (!name) return;
    items.unshift({ id: 'd' + Date.now(), name, project: currentProject() });
    if (saveLibrary(items)) { renderLibrary(); toast(T().toastSaved); }
  });
  $('btnExportProject').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(currentProject(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'negaar-project.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(T().toastExported);
  });
  $('btnImportProject').addEventListener('click', () => $('inImportProject').click());
  $('inImportProject').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const proj = JSON.parse(reader.result);
        if (!proj.params && !proj.design) throw new Error('bad project');
        applyProject(proj);
        toast(T().toastImported);
      } catch (_) { toast(T().importError); }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  /* =================== PRODUCTION ESTIMATOR =================== */
  function updateEstimator() {
    const d = S.map;
    const out = $('estOutput');
    if (!d || !out) return;
    const W = d.W, H = d.H;
    const knots = W * H;
    const gPer1k = parseFloat($('estGramsPer1k').value);
    const perDay = Math.max(1, parseFloat($('estKnotsPerDay').value) || 3000);
    const yarnRate = parseFloat($('estYarnRate').value);
    const laborRate = parseFloat($('estLaborRate').value);
    const cur = $('estCurrency').value;
    const yarnType = { wool: T().estWool, silk: T().estSilk, wool_silk: T().estWoolSilk }[$('estYarn').value];

    const rows = [
      [T().estTotalKnots, `<span class="ltr-inline">${knots.toLocaleString()}</span>`],
      [T().estGrid, `<span class="ltr-inline">${W} × ${H}</span>`],
      [T().estYarnType, yarnType],
      [T().estDays, `<span class="ltr-inline">${(knots / perDay).toFixed(1)}</span> ${T().estWeaverDays} (<span class="ltr-inline">${(knots / perDay / 6).toFixed(1)}</span> ${T().estWeeks})`],
    ];
    if (isFinite(gPer1k) && gPer1k > 0) {
      const totalGrams = knots / 1000 * gPer1k;
      rows.push([T().estYarnWeight, `<span class="ltr-inline">${(totalGrams / 1000).toFixed(2)} kg</span>`]);
      // exact per-color distribution from the knot matrix
      const counts = new Array(8).fill(0);
      for (let i = 0; i < d.grid.length; i++) counts[d.grid[i]]++;
      const perColor = counts.map((n, i) => ({ i, n, hex: S.mapColors[i] }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .map((x) => `<span style="display:inline-block;margin:2px 6px 2px 0"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${x.hex};vertical-align:middle"></span> <span class="ltr-inline">${x.i + 1}: ${(x.n / 1000 * gPer1k / 1000).toFixed(2)} kg</span></span>`)
        .join('');
      rows.push([T().estYarnByColor, perColor]);
      if (isFinite(yarnRate) && yarnRate >= 0) {
        rows.push([T().estMaterialCost, `<span class="ltr-inline">${(totalGrams / 1000 * yarnRate).toFixed(2)} ${cur}</span>`]);
      }
    } else {
      rows.push([T().estYarnWeight, T().estEnterGrams]);
    }
    if (isFinite(laborRate) && laborRate >= 0) {
      rows.push([T().estLaborCost, `<span class="ltr-inline">${(knots / perDay * laborRate).toFixed(2)} ${cur}</span>`]);
    }
    const material = (isFinite(gPer1k) && gPer1k > 0 && isFinite(yarnRate) && yarnRate >= 0)
      ? (knots / 1000 * gPer1k / 1000 * yarnRate) : 0;
    const labor = (isFinite(laborRate) && laborRate >= 0) ? (knots / perDay * laborRate) : 0;
    if (material || labor) rows.push([T().estTotalCost, `<span class="ltr-inline">${(material + labor).toFixed(2)} ${cur}</span>`]);
    out.innerHTML = rows.map(([k, v]) =>
      `<div class="legend-item" style="flex-wrap:wrap"><span style="color:var(--text-dim)">${k}</span><small>${v}</small></div>`).join('');
  }
  ['estYarn', 'estCurrency', 'estGramsPer1k', 'estKnotsPerDay', 'estYarnRate', 'estLaborRate']
    .forEach((id) => { const el = $(id); if (el) el.addEventListener('input', updateEstimator); });

  // Refresh panels on language switch & map open
  ['langEn', 'langFa'].forEach((id) => $(id).addEventListener('click', () => {
    renderLibrary(); updateEstimator(); updateUndoButtons();
  }));
  window.addEventListener('negaar:mapopen', updateEstimator);
  renderLibrary();
  updateEstimator();
})();
