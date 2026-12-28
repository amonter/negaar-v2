/* NEGAAR — minimal, backward-compatible read-only adapter for verified datasets.
   Loads /data/afghan_carpet_styles.json, /data/natural_dyes_and_materials.json
   and /data/weaving_production_benchmarks.json with safe empty fallbacks.
   Does NOT alter any existing generation, export, estimation or UI logic.
*/
(function (global) {
  'use strict';
  const FILES = {
    styles: 'data/afghan_carpet_styles.json',
    materials: 'data/natural_dyes_and_materials.json',
    benchmarks: 'data/weaving_production_benchmarks.json',
  };
  const catalog = {
    loaded: false,
    styles: [], materials: [], benchmarks: [],
    counts: { styles: 0, materials: 0, benchmarks: 0 },
    getStyle: (id) => catalog.styles.find((r) => r.id === id) || null,
    getMaterial: (id) => catalog.materials.find((r) => r.id === id) || null,
    getBenchmark: (id) => catalog.benchmarks.find((r) => r.id === id) || null,
    load: async function () {
      if (catalog.loaded || typeof fetch !== 'function') return catalog;
      try {
        const entries = await Promise.all(
          Object.entries(FILES).map(async ([key, path]) => {
            const res = await fetch(path);
            if (!res.ok) return [key, []];
            const json = await res.json();
            return [key, Array.isArray(json.records) ? json.records : []];
          })
        );
        entries.forEach(([key, rows]) => {
          catalog[key] = rows;
          catalog.counts[key] = rows.length;
        });
        catalog.loaded = true;
      } catch (_) {
        // Safe fallback: empty arrays; existing app works unchanged.
      }
      return catalog;
    },
  };
  global.NEGAAR_VERIFIED_CATALOG = catalog;
})(window);
