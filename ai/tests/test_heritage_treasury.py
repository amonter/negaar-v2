"""Structural and content tests for the Afghan Heritage Treasury (heritage.html).

These tests are intentionally static/pure-Python so they run in any environment.
When Node.js is available they also execute `heritage-data.js` to validate the
data model (8 map centres, 1:1 dossier mapping, 4 eras, 5 motifs, 8 dossiers).
"""
import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class HeritageTreasuryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "heritage.html").read_text(encoding="utf-8")
        cls.css = (ROOT / "heritage.css").read_text(encoding="utf-8")
        cls.js = (ROOT / "heritage.js").read_text(encoding="utf-8")
        cls.data = (ROOT / "heritage-data.js").read_text(encoding="utf-8")
        cls.index = (ROOT / "index.html").read_text(encoding="utf-8")
        cls.studio = (ROOT / "studio.html").read_text(encoding="utf-8")
        cls.i18n = (ROOT / "i18n.js").read_text(encoding="utf-8")
        cls.readme = (ROOT / "README.md").read_text(encoding="utf-8")

    # ---------- files & wiring ----------
    def test_required_files_exist(self):
        for name in ("heritage.html", "heritage.css", "heritage.js", "heritage-data.js"):
            path = ROOT / name
            self.assertTrue(path.is_file(), f"missing {name}")
            self.assertGreater(path.stat().st_size, 1000, f"{name} unexpectedly small")

    def test_page_head_and_assets(self):
        self.assertIn('<link rel="stylesheet" href="heritage.css">', self.html)
        self.assertIn('<script src="heritage-data.js"></script>', self.html)
        self.assertIn('<script src="heritage.js"></script>', self.html)
        self.assertIn('localStorage.getItem(\'negaar-lang\')', self.html)
        self.assertIn('name="viewport"', self.html)
        self.assertIn('id="dossierModal"', self.html)
        self.assertIn('aria-modal="true"', self.html)

    def test_main_navigation_links(self):
        self.assertIn('href="/heritage.html"', self.index)
        self.assertIn("navHeritage", self.index)
        self.assertIn('href="/heritage.html"', self.studio)
        self.assertIn('data-i18n="navHeritage"', self.studio)
        self.assertIn('navHeritage: "Heritage Treasury"', self.i18n)
        self.assertIn('navHeritage: "گنجینه هنر"', self.i18n)
        self.assertIn("216 keys per language", self.readme)

    def test_i18n_key_parity(self):
        en = self.i18n.split("fa: {", 1)[0]
        fa = self.i18n.split("fa: {", 1)[1]
        key_re = re.compile(r"^\s{4}([A-Za-z0-9_]+):", re.M)
        en_keys = set(key_re.findall(en))
        fa_keys = set(key_re.findall(fa))
        self.assertEqual(en_keys, fa_keys, "EN/FA i18n key mismatch")
        self.assertIn("navHeritage", en_keys)
        self.assertEqual(len(en_keys), 216)

    # ---------- palette & design tokens ----------
    def test_luxury_palette_tokens(self):
        for token in ("#0B132B", "#D4AF37", "#F7F3EB"):
            self.assertIn(token.lower(), self.css.lower())
        self.assertIn("Playfair Display", self.css)
        self.assertIn("Vazirmatn", self.css)
        self.assertIn("backdrop-filter", self.css)

    def test_responsive_and_accessibility_css(self):
        self.assertIn("@media(max-width:680px)", self.css)
        self.assertIn("prefers-reduced-motion", self.css)
        self.assertIn(":focus-visible", self.css)
        self.assertIn('html[dir="rtl"]', self.css)
        self.assertIn(".ht-skip", self.css)

    # ---------- map ----------
    def test_eight_map_centres_and_regions(self):
        expected = ["herat", "faryab", "jowzjan", "balkh", "kunduz", "bamiyan", "kandahar", "nimroz"]
        for cid in expected:
            self.assertIn(f"id: '{cid}'", self.data, f"centre {cid}")
            self.assertIn(f"{cid}: 'M", self.data, f"region polygon {cid}")
            self.assertIn("data-center=", self.js)
        for phrase in (
            "Faryab / Maimana & Andkhoy",
            "Jowzjan / Aqcha & Qarqin",
            "Balkh / Mazar-i-Sharif",
            "Bamiyan & Central Highlands",
            "Kandahar & Ghazni",
            "Nimroz, Farah & Adraskan",
        ):
            self.assertIn(phrase, self.data)
        self.assertIn("map-country-border", self.js)
        self.assertIn("map-province", self.js)
        self.assertIn("map-region-glow", self.js)
        self.assertIn("map-route", self.js)

    def test_authentic_geographic_map(self):
        # GADM 4.1 admin-0/admin-1 geometry, projected with Albers Equal-Area Conic.
        self.assertIn("GADM 4.1", self.data)
        self.assertIn("Albers Equal-Area Conic", self.data)
        self.assertIn("graticulePath", self.data)
        self.assertIn("provinces: [", self.data)
        for province in ("Badakhshan", "Bamyan", "Daykundi", "Panjshir", "Kandahar", "Hirat", "Nimroz"):
            self.assertIn(f"name: '{province}'", self.data)
        # Provincial fills/strokes and crisp national border in CSS.
        self.assertIn(".map-province", self.css)
        self.assertIn("stroke-width:0.6", self.css)
        self.assertIn("vector-effect:non-scaling-stroke", self.css)
        self.assertIn("stroke:#D4AF37", self.css)
        # Real lat/lon-anchored pins plus clamped graticule/viewport rendering.
        for token in ("mapClip", 'clip-path="url(#mapClip)"', "mapRegionGlow", "state.activeCenter"):
            self.assertIn(token, self.js)
        # Collision-safe label slots (dense northern cluster uses bottom-right for Balkh).
        self.assertIn("labelPos: 'bottom-right'", self.data)
        self.assertIn(".ht-pin.label-bottom-right .ht-pin-label", self.css)

    def test_spotlight_and_jump(self):
        for field in ("significance_en", "significance_fa", "wool_en", "wool_fa", "dossierId"):
            self.assertIn(field, self.data)
        self.assertIn("data-jump-dossier", self.js)
        self.assertIn("spotlightKicker", self.data)

    # ---------- timeline ----------
    def test_four_era_timeline(self):
        self.assertIn("const TIMELINE = [", self.data)
        for phrase in (
            "Timurid & Safavid Court Era",
            "Tribal & Nomadic Golden Age",
            "The Khal Mohammadi & Natural Dye Renaissance",
            "Living Heritage Meets NEGAAR AI",
            "سدهٔ ۱۵ تا ۱۷ میلادی",
            "سدهٔ ۱۹ میلادی",
            "دههٔ ۱۹۷۰ میلادی",
            "سدهٔ ۲۱ میلادی",
        ):
            self.assertIn(phrase, self.data)
        self.assertIn("timelineProgress", self.js)

    # ---------- essay ----------
    def test_verbatim_essay_bilingual(self):
        self.assertIn("const ESSAY_FA = [", self.data)
        self.assertIn("const ESSAY_EN = [", self.data)
        fa = self.data.split("const ESSAY_FA = [", 1)[1].split("const ESSAY_EN = [", 1)[0]
        en = self.data.split("const ESSAY_EN = [", 1)[1].split("const DYES = {", 1)[0]
        self.assertEqual(len(re.findall(r"type:\s*'title'", fa)), 1)
        self.assertEqual(len(re.findall(r"type:\s*'title'", en)), 1)
        for phrase in (
            "قالین افغانستان؛ روایتگر تاریخ، روح و اصالت یک سرزمین",
            "قالین دست‌باف افغانستان تنها یک زیرانداز یا کالای هنری نیست",
            "گُل‌های ترکمنی",
            "ماهی درهم",
            "لچک و ترنج",
            "بوته جقه",
            "قالین‌های جنگی (War Rugs)",
            "چرا «نگار» متولد شد و آینده آن چیست؟",
        ):
            self.assertIn(phrase, fa)
        for phrase in (
            "The Afghan Carpet: Storyteller of History, Soul, and the Authenticity of a Land",
            "The hand-knotted Afghan carpet is far more than a floor covering",
            "Afghan War Rugs",
            'Why "NEGAAR" Was Born and What Lies Ahead',
        ):
            self.assertIn(phrase, en)
        self.assertIn("renderEssay", self.js)
        self.assertIn("el.textContent = b.text", self.js)

    # ---------- motifs ----------
    def test_five_motif_decoder(self):
        for phrase in (
            "Turkmen Guls",
            "Herati Fish / Mahi-dar-Ham",
            "Lachak & Toranj",
            "Boteh-Jeqeh & Pa-Fili",
            "War & Peace Narrative Motifs",
            "گُل‌های ترکمنی",
            "ماهی درهم هراتی",
            "لچک و ترنج",
            "بوته جقه و پا-فیلی",
            "نقوش روایی و صلح",
            "Tap a motif to decode its ancestral meaning.",
            "برای رمزگشایی معنای نیاکانی، روی یک نقش بزنید.",
        ):
            self.assertIn(phrase, self.data)
        self.assertIn("function motifIcon", self.js)
        for kind in ("gul", "fish", "toranj", "boteh", "war"):
            self.assertIn(f"kind === '{kind}'", self.js)

    # ---------- dossiers ----------
    def test_eight_dossiers_and_filters(self):
        for title in (
            "Herati Lachak-Toranj & Mahi-dar-Ham",
            "Turkmen Ersari & Tekke Main Carpets",
            "Khal Mohammadi Master Weaves",
            "Maimana Slit-Tapestry Kilims",
            "Baluchi Prayer & Tree-of-Life Rugs",
            "Hazaragi & Bamiyan Highland Weaves",
            "Mazar-i-Sharif Pure Silk & Mauri Carpets",
            "Afghan Historical & War Rugs",
        ):
            self.assertIn(title, self.data)
        for label in (
            "All Traditions",
            "Classical & Court",
            "Tribal & Nomadic",
            "Flatweave Kilims",
            "Historical Narrative",
            "همهٔ سنت‌ها",
            "کلاسیک و درباری",
            "قبیله‌ای و عشایری",
            "گلیم‌های تخت",
            "روایت تاریخی",
        ):
            self.assertIn(label, self.data)

    def test_exact_dossier_button_labels(self):
        self.assertIn("readDossier: 'Read Full Museum Dossier'", self.data)
        self.assertIn("readDossier: 'مطالعه پرونده کامل موزه‌ای'", self.data)
        self.assertNotIn("readDossier: 'مطالعهٔ", self.data)

    def test_modal_content_fields(self):
        for field in (
            "provenance_en",
            "provenance_fa",
            "weave_en",
            "weave_fa",
            "knot_en",
            "knot_fa",
            "materials_en",
            "materials_fa",
            "dyes:",
            "sources:",
            "studioHref:",
            "modalAttribution",
            "modalExplore",
        ):
            self.assertIn(field, self.data)
        # Each dye must carry plant name + hex; each dossier links to studio.
        self.assertGreaterEqual(len(re.findall(r"hex:\s*'#[0-9A-Fa-f]{6}'", self.data)), 32)
        for style in ("herati", "aqcha", "khal_mohammadi", "maimana", "baluchi", "hazaragi", "mazar_silk", "geometric"):
            self.assertIn(f"/studio.html?style={style}", self.data)
        # Modal interaction: Escape, backdrop, focus trap, prev/next, arrows.
        for token in ("Escape", "trapModalFocus", "data-modal-prev", "data-modal-next", "ArrowRight", "openDossier", "closeDossier"):
            self.assertIn(token, self.js)
        # No comparison against studio generator previews.
        low = (self.data + self.js).lower()
        self.assertNotIn("generator preview", low)
        self.assertNotIn("preview comparison", low)

    def test_scholarly_sources_and_dedication(self):
        for phrase in (
            "The Carpets of Afghanistan",
            "The Turkoman Carpet",
            "UNESCO",
            "NEGAAR documented heritage corpus",
            "The Metropolitan Museum of Art",
            "The Metropolitan Museum of Art — Baluch carpet collection",
            "MAK Vienna",
            "Victoria and Albert Museum",
            "For the Women and Girl Weavers of Afghanistan",
            "تقدیم به زنان و دختران بافندهٔ افغانستان",
        ):
            self.assertIn(phrase, self.data)

    # ---------- runtime data model (Node) ----------
    @unittest.skipUnless(shutil.which("node"), "node not installed")
    def test_runtime_data_model_with_node(self):
        script = r"""
        global.window = {};
        require(process.argv[1]);
        const d = window.HERITAGE_TREASURY_DATA;
        const out = {
          centers: d.map.centers.length,
          regions: Object.keys(d.map.regions).length,
          provinces: d.map.provinces.length,
          provinceIds: d.map.provinces.map(p => p.id),
          countryLen: d.map.countryPath.length,
          graticuleLen: d.map.graticulePath.length,
          pinsGeo: d.map.centers.every(c => Number.isFinite(c.lat) && Number.isFinite(c.lon) && Number.isFinite(c.x) && Number.isFinite(c.y)),
          pinsInView: d.map.centers.every(c => c.x > 110 && c.x < 790 && c.y > 80 && c.y < 440),
          badakhshanBBox: (() => {
            const p = d.map.provinces.find(x => x.id === 'badakhshan');
            const nums = (p.d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
            const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
            return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
          })(),
          timeline: d.timeline.length,
          motifs: d.motifs.length,
          dossiers: d.dossiers.length,
          essayEn: d.essay.en.length,
          essayFa: d.essay.fa.length,
          cats: d.dossiers.reduce((a, x) => (a[x.category] = (a[x.category] || 0) + 1, a), {}),
          pinsMatchDossiers: d.map.centers.every(c => d.map.regions[c.id] && d.dossiers.some(x => x.id === c.dossierId)),
          dossierIds: d.dossiers.map(x => x.id),
          allDossiersHaveDyes: d.dossiers.every(x => x.dyes.length === 4 && x.dyes.every(y => /^#[0-9A-Fa-f]{6}$/.test(y.hex) && y.plant_en && y.plant_fa)),
          allDossiersBilingual: d.dossiers.every(x => x.title_fa && x.provenance_en.length === 2 && x.provenance_fa.length === 2 && x.sources.length >= 4 && x.studioHref.startsWith('/studio.html?style=')),
          motifIcons: d.motifs.map(m => m.icon),
          filtersEn: Object.values(d.ui.en.filters),
          filtersFa: Object.values(d.ui.fa.filters),
          readEn: d.ui.en.readDossier,
          readFa: d.ui.fa.readDossier,
        };
        console.log(JSON.stringify(out));
        """
        proc = subprocess.run(
            ["node", "-e", script, str(ROOT / "heritage-data.js")],
            capture_output=True, text=True, cwd=str(ROOT), timeout=30,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        r = json.loads(proc.stdout)
        self.assertEqual(r["centers"], 8)
        self.assertEqual(r["regions"], 8)
        self.assertEqual(r["provinces"], 34)
        self.assertEqual(len(set(r["provinceIds"])), 34)
        self.assertIn("badakhshan", r["provinceIds"])
        self.assertIn("panjshir", r["provinceIds"])
        self.assertIn("daykundi", r["provinceIds"])
        self.assertGreater(r["countryLen"], 5000)
        self.assertGreater(r["graticuleLen"], 1000)
        self.assertTrue(r["pinsGeo"])
        self.assertTrue(r["pinsInView"])
        # Wakhan Corridor: Badakhshan reaches the far north-east of the 900x560 viewbox.
        self.assertGreater(r["badakhshanBBox"]["maxX"], 760)
        self.assertLess(r["badakhshanBBox"]["minY"], 80)
        self.assertEqual(r["timeline"], 4)
        self.assertEqual(r["motifs"], 5)
        self.assertEqual(r["dossiers"], 8)
        self.assertEqual(r["essayEn"], 20)
        self.assertEqual(r["essayFa"], 20)
        self.assertEqual(r["cats"], {"classical": 3, "tribal": 3, "kilim": 1, "narrative": 1})
        self.assertTrue(r["pinsMatchDossiers"])
        self.assertTrue(r["allDossiersHaveDyes"])
        self.assertTrue(r["allDossiersBilingual"])
        self.assertEqual(r["motifIcons"], ["gul", "fish", "toranj", "boteh", "war"])
        self.assertEqual(r["filtersEn"], ["All Traditions", "Classical & Court", "Tribal & Nomadic", "Flatweave Kilims", "Historical Narrative"])
        self.assertEqual(r["filtersFa"], ["همهٔ سنت‌ها", "کلاسیک و درباری", "قبیله‌ای و عشایری", "گلیم‌های تخت", "روایت تاریخی"])
        self.assertEqual(r["readEn"], "Read Full Museum Dossier")
        self.assertEqual(r["readFa"], "مطالعه پرونده کامل موزه‌ای")


if __name__ == "__main__":
    unittest.main()
