"""Tests for the upgraded Studio generation/rendering engine (patterns/render/engine/app).

Static assertions verify the renderer features; Node executes engine.js + patterns.js +
render.js in a minimal VM context to validate knot math, uniqueness, style rules and
dynamic bilingual pattern summaries without needing a browser.
"""
import json
import os
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def node_run(script: str, timeout: int = 60):
    return subprocess.run(
        ["node", "-e", script],
        capture_output=True, text=True, cwd=str(ROOT), timeout=timeout,
        env={**os.environ, "NODE_NO_WARNINGS": "1"},
    )


class StudioEngineStaticTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.render = (ROOT / "render.js").read_text(encoding="utf-8")
        cls.patterns = (ROOT / "patterns.js").read_text(encoding="utf-8")
        cls.engine = (ROOT / "engine.js").read_text(encoding="utf-8")
        cls.app = (ROOT / "app.js").read_text(encoding="utf-8")

    def test_renderer_has_museum_texture_features(self):
        for token in (
            "weaveKind", "styleWeaveKind", "styleFibre",
            "abrashTable", "rowWash", "colTension", "pileMicro", "flatMicro",
        ):
            self.assertIn(token, self.render)
        # Pile-specific micro shading, weft ridges and sheen
        for phrase in ("hand-knotted pile", "tufted dome", "weft grooves", "fiber sheen",
                       "flatweave: weft-faced ribs", "slit-tapestry joins", "silk"):
            self.assertIn(phrase.lower(), self.render.lower())
        # Physical textile presentation
        for token in ("overcast selvedge", "braided cotton warp fringes", "kilim end-webs",
                      "whip stitches", "drop shadow", "antique-wash edge vignette"):
            self.assertIn(token.lower(), self.render.lower())

    def test_weaving_map_guides_and_legend(self):
        for token in (
            "10×10 counting lines", "50-knot major guides", "labelStep",
            "Color Legend & Knot Counts", "Total knots", "pctTxt", "strokeRect",
            "state.grid", "counts",
        ):
            self.assertIn(token, self.render)

    def test_app_uses_dynamic_summaries_and_metadata(self):
        for token in (
            "usedSeeds", "generateDesignList", "patternSummary",
            "plannedKpsi", "patternSummary[S.lang]", "renderLegend",
            "style: d.style", "sizeCm: d.sizeCm", "kpsi: d.kpsi",
        ):
            self.assertIn(token, self.app)
        self.assertIn("S.designs.length && $('results') && !$('results').hidden", self.app)

    def test_pattern_library_features(self):
        for token in ("tagMeta", "quarterMedallion", "lachak corner spandrels",
                      "leafPetal", "rosette", "buildPatternSummary",
                      "STYLE_TITLES", "SUMMARY_PHRASES", "BORDER_FAMILY_PHRASES",
                      "weave: 'flat'"):
            self.assertIn(token, self.patterns)


@unittest.skipUnless(shutil.which("node"), "node not installed")
class StudioEngineRuntimeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        script = r"""
        global.window = global; global.fetch = undefined;
        const fs = require('fs'), vm = require('vm');
        for (const f of ['engine.js', 'patterns.js', 'render.js']) {
          vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
        }
        const out = {};
        out.styles = Object.keys(GENERATORS);
        const rng = makeRng(12345);
        out.p200x300_60 = weavePlan([200, 300], 0.55, rng, 60);
        out.p200x300_80 = weavePlan([200, 300], 0.55, rng, 80);
        out.p300x400_80 = weavePlan([300, 400], 0.55, rng, 80);
        out.p100x600_80 = weavePlan([100, 600], 0.55, rng, 80);
        out.p100x600_aspect = 100 / 600;
        out.auto = weavePlan([80, 120], 0.55, rng, null);
        out.preview = {
          port: previewGridDims([80, 120]),
          landscape: previewGridDims([300, 200]),
          square: previewGridDims([200, 200]),
        };
        // duplicate-seed stress: makeOpts returns the same seed for every card
        const dedupe = {};
        for (const st of ['lachak', 'chobi', 'kilim']) {
          const r = generateDesignList(() => ({
            seed: 42, sizeCm: [80, 120], complexity: 0.62,
            paletteKind: isHeritagePalette(st) ? st : 'traditional',
            desc: '', style: st, densityKpsi: null,
            border: { borderStyle: 'hashieh_rosette', borderWidthRatio: 0.14, cornerSolution: 'square_rosette' },
          }), 6);
          const sigs = r.designs.map(d => designSignature(d));
          dedupe[st] = {
            n: r.designs.length, errors: r.errors.length,
            seeds: new Set(r.designs.map(d => d.seed)).size,
            sigs: new Set(sigs).size,
            summaries: new Set(r.designs.map(d => d.patternSummary.en)).size,
            faSummaries: r.designs.every(d => !!d.patternSummary.fa),
          };
        }
        out.dedupe = dedupe;
        // every style: valid grid + bilingual summary + metadata
        const styleChecks = {};
        for (const st of out.styles) {
          const d = generateDesign({
            seed: 777, sizeCm: [80, 120], complexity: 0.62,
            paletteKind: isHeritagePalette(st) ? st : 'traditional',
            desc: '', style: st, densityKpsi: null,
            border: { borderStyle: 'hashieh_rosette', borderWidthRatio: 0.14, cornerSolution: 'square_rosette' },
          });
          styleChecks[st] = {
            gridOK: d.grid.length === d.W * d.H,
            style: d.style, weaveKind: d.weaveKind,
            meta: !!d.patternMeta,
            sumEn: d.patternSummary.en, sumFa: d.patternSummary.fa,
            corners: d.patternMeta.corners || '',
            borderFamily: d.patternMeta.borderFamily,
          };
        }
        out.styleChecks = styleChecks;
        // lachak saved parse roundtrip keeps metadata
        const l = generateDesign({
          seed: 99, sizeCm: [80, 120], complexity: 0.6, paletteKind: 'traditional',
          desc: '', style: 'lachak', densityKpsi: 60,
          border: { borderStyle: 'hashieh_rosette', borderWidthRatio: 0.14, cornerSolution: 'square_rosette' },
        });
        const saved = parseSavedDesign(JSON.parse(JSON.stringify({
          id: l.id, seed: l.seed, style: l.style, W: l.W, H: l.H, kpsi: l.kpsi,
          sizeCm: l.sizeCm, palette: l.palette, paletteKind: l.paletteKind,
          complexity: l.complexity, desc: l.desc, densityKpsi: l.densityKpsi,
          weaveKind: l.weaveKind, patternMeta: l.patternMeta, patternSummary: l.patternSummary,
          border: l.border, grid: l.grid,
        })));
        out.saved = {
          ok: !!saved, weaveKind: saved && saved.weaveKind,
          summaryEn: saved && saved.patternSummary && saved.patternSummary.en,
          corners: saved && saved.patternMeta && saved.patternMeta.corners,
        };
        console.log(JSON.stringify(out));
        """
        proc = node_run(script)
        if proc.returncode != 0:
            raise AssertionError(f"node engine tests failed:\n{proc.stderr}")
        cls.r = json.loads(proc.stdout)

    def test_all_21_styles_are_covered(self):
        self.assertEqual(len(self.r["styles"]), 21)
        for st in ("herati", "chobi", "baluchi", "lachak", "kilim", "maimana",
                   "geometric", "mazar_silk", "khal_mohammadi", "aqcha", "gul",
                   "filpai", "boteh", "hazaragi", "soumak", "badakhshan",
                   "mamluk", "kandahari", "modern", "bam", "floral"):
            self.assertIn(st, self.r["styles"])

    def test_knot_math_matches_kpsi(self):
        p = self.r["p200x300_60"]
        self.assertEqual((p["W"], p["H"], p["kpsi"]), (610, 915, 60))
        self.assertFalse(p["capped"])
        # 610 × 915 knots over 78.74 × 118.11 in = 60 KPSI
        self.assertAlmostEqual((p["W"] * p["H"]) / ((200 / 2.54) * (300 / 2.54)), 60, delta=0.6)
        p80 = self.r["p200x300_80"]
        self.assertEqual((p80["W"], p80["H"], p80["kpsi"]), (704, 1056, 80))
        p3 = self.r["p300x400_80"]
        self.assertEqual((p3["W"], p3["H"], p3["kpsi"]), (1056, 1409, 80))
        # extreme aspect+density caps proportionally (aspect preserved, no independent-axis warp)
        cap = self.r["p100x600_80"]
        self.assertTrue(cap["capped"])
        self.assertEqual(max(cap["W"], cap["H"]), 1600)
        self.assertAlmostEqual(cap["W"] / cap["H"], self.r["p100x600_aspect"], delta=0.004)
        self.assertLess(cap["kpsi"], 80)
        self.assertGreater(cap["kpsi"], 40)

    def test_preview_grid_scales_uniformly(self):
        self.assertEqual(self.r["preview"]["port"], [448, 672])
        self.assertEqual(self.r["preview"]["landscape"], [672, 448])
        self.assertEqual(self.r["preview"]["square"], [672, 672])

    def test_zero_duplicate_seeds_and_cards(self):
        for st, d in self.r["dedupe"].items():
            self.assertEqual(d["n"], 6, st)
            self.assertEqual(d["errors"], 0, st)
            self.assertEqual(d["seeds"], 6, st)
            self.assertEqual(d["sigs"], 6, st)
            self.assertGreaterEqual(d["summaries"], 2, st)
            self.assertTrue(d["faSummaries"], st)

    def test_lachak_always_has_medallion_and_four_corners(self):
        l = self.r["styleChecks"]["lachak"]
        self.assertTrue(l["gridOK"])
        self.assertEqual(l["corners"], "fourLachak")
        self.assertIn("layered scalloped Toranj medallion", l["sumEn"])
        self.assertIn("four lachak corner spandrels", l["sumEn"])
        self.assertIn("لچک", l["sumFa"])
        self.assertIn("ترنج", l["sumFa"])
        h = self.r["styleChecks"]["herati"]
        self.assertEqual(h["corners"], "fourLachak")
        m = self.r["styleChecks"]["mazar_silk"]
        self.assertEqual(m["corners"], "fourLachak")

    def test_weave_kinds_for_flatweaves(self):
        for st in ("kilim", "maimana", "soumak"):
            self.assertEqual(self.r["styleChecks"][st]["weaveKind"], "flat", st)
        for st in ("herati", "chobi", "baluchi", "lachak", "geometric", "mazar_silk"):
            self.assertEqual(self.r["styleChecks"][st]["weaveKind"], "pile", st)

    def test_all_styles_have_bilingual_summaries_and_metadata(self):
        for st, c in self.r["styleChecks"].items():
            self.assertTrue(c["gridOK"], st)
            self.assertTrue(c["meta"], st)
            self.assertGreater(len(c["sumEn"]), 30, st)
            self.assertGreater(len(c["sumFa"]), 20, st)
            self.assertNotEqual(c["sumEn"], c["sumFa"], st)
            self.assertTrue(c["borderFamily"], st)

    def test_saved_design_roundtrip_keeps_engine_metadata(self):
        s = self.r["saved"]
        self.assertTrue(s["ok"])
        self.assertEqual(s["weaveKind"], "pile")
        self.assertEqual(s["corners"], "fourLachak")
        self.assertIn("Lachak-Toranj", s["summaryEn"])


if __name__ == "__main__":
    unittest.main()
