"""Tests for the 12-tradition documented Afghan heritage dataset and runtime mirror."""
from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERITAGE = ROOT / "data" / "heritage-dataset.json"
ENGINE = ROOT / "engine.js"

EXPECTED_IDS = [
    "herati", "khal_mohammadi", "aqcha", "chobi", "maimana", "baluchi",
    "hazaragi", "soumak", "badakhshan", "mamluk", "kandahari", "mazar_silk",
]
# Exact dye hexes named in the design brief, per tradition.
REQUIRED_HEXES = {
    "herati": ["#8B1E24", "#16264C", "#2B6E7D", "#F3EAD8"],
    "khal_mohammadi": ["#5E1219", "#121A33", "#1E1E24"],
    "aqcha": ["#9A2B26", "#5C2A1D"],
    "chobi": ["#C59B5F", "#5F735B", "#DFCDAE", "#B56552"],
    "maimana": ["#A62C2B", "#1F3A68", "#D99B26"],
    "baluchi": ["#10182E", "#4F1922", "#8C6239"],
    "hazaragi": ["#D8C8B4", "#5A4636", "#963628", "#2D425E"],
    "soumak": ["#C28430", "#7D1D23", "#2C4C3B"],
    "badakhshan": ["#1B3664", "#4A3525"],
    "mamluk": ["#8E1B28", "#1E5641", "#1A3566", "#C99E48"],
    "kandahari": ["#9E3328", "#192847", "#C88E36"],
    "mazar_silk": ["#D9A441", "#1C3F75", "#8C1D2B", "#F7F1E3"],
}
FA_RE = re.compile(r"[\u0600-\u06FF]")


class HeritageDatasetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = json.loads(HERITAGE.read_text(encoding="utf-8"))
        cls.records = cls.doc["records"]
        cls.by_id = {r["id"]: r for r in cls.records}

    def test_twelve_traditions_in_documented_order(self):
        self.assertEqual([r["id"] for r in self.records], EXPECTED_IDS)
        self.assertEqual(len(self.doc["scholarly_references"]), 19)

    def test_required_schema_fields_and_bilingual_metadata(self):
        for r in self.records:
            with self.subTest(tradition=r["id"]):
                for k in ("id", "name_en", "name_fa", "provinces_en", "provinces_fa",
                          "weave_structure", "typical_kpsi_range", "primary_materials",
                          "botanical_dyes", "motif_grammar", "historical_notes_en",
                          "historical_notes_fa", "documented_references",
                          "prompt_keywords_en", "prompt_keywords_fa"):
                    self.assertIn(k, r)
                self.assertTrue(r["provinces_en"] and r["provinces_fa"])
                self.assertEqual(len(r["provinces_en"]), len(r["provinces_fa"]))
                self.assertRegex(r["name_fa"], FA_RE)
                self.assertRegex(r["historical_notes_fa"], FA_RE)
                self.assertRegex(r["historical_notes_en"], r"[A-Za-z]")
                ws = r["weave_structure"]
                for k in ("type", "knot", "en", "fa"):
                    self.assertTrue(ws.get(k), k)
                self.assertRegex(ws["fa"], FA_RE)
                kpsi = r["typical_kpsi_range"]
                for k in ("unit", "note_en", "note_fa"):
                    self.assertTrue(kpsi.get(k), k)
                self.assertIn("min", kpsi)
                self.assertIn("max", kpsi)
                if kpsi["min"] is not None:
                    self.assertLessEqual(kpsi["min"], kpsi["max"])
                    self.assertGreater(kpsi["min"], 0)
                for m in r["primary_materials"]:
                    self.assertTrue(m["en"] and m["fa"])
                    self.assertRegex(m["fa"], FA_RE)
                mg = r["motif_grammar"]
                for k in ("field_layout_en", "field_layout_fa", "primary_medallion_en",
                          "primary_medallion_fa", "border_guards_en", "border_guards_fa",
                          "corner_solution_en", "corner_solution_fa"):
                    self.assertTrue(mg.get(k), k)
                for k in ("field_layout_fa", "primary_medallion_fa", "border_guards_fa", "corner_solution_fa"):
                    self.assertRegex(mg[k], FA_RE)
                self.assertTrue(r["documented_references"])
                for ref in r["documented_references"]:
                    for k in ("ref_id", "author", "title", "publisher", "evidence_type"):
                        self.assertTrue(ref.get(k), (r["id"], k))
                    self.assertTrue(ref.get("year"))
                self.assertTrue(r["prompt_keywords_en"] and r["prompt_keywords_fa"])

    def test_botanical_dyes_and_palettes(self):
        for r in self.records:
            with self.subTest(tradition=r["id"]):
                self.assertGreaterEqual(len(r["botanical_dyes"]), 4)
                for d in r["botanical_dyes"]:
                    for k in ("name_en", "name_fa", "botanical_source_en",
                              "botanical_source_fa", "hex", "role_en", "role_fa"):
                        self.assertTrue(d.get(k), (r["id"], k))
                    self.assertRegex(d["hex"], r"^#[0-9A-F]{6}$")
                    self.assertRegex(d["name_fa"], FA_RE)
                dye_hexes = {d["hex"] for d in r["botanical_dyes"]}
                for hx in REQUIRED_HEXES[r["id"]]:
                    self.assertIn(hx, dye_hexes, (r["id"], hx))
                pal = r["palette_8"]
                self.assertEqual(len(pal), 8)
                self.assertEqual(len(set(pal)), 8, "engine palette must have 8 distinct colors")
                for hx in dye_hexes:
                    self.assertIn(hx, pal, (r["id"], hx))
                for hx in pal:
                    self.assertRegex(hx, r"^#[0-9A-F]{6}$")

    def test_motif_and_dye_keywords_are_covered(self):
        all_fa = " ".join(" ".join(r["prompt_keywords_fa"]) for r in self.records)
        for kw in ("ترنج", "ماهی", "پای فیل", "محراب", "لوزی", "بوته", "ستاره هشت‌پر"):
            self.assertIn(kw, all_fa, kw)
        engine_text = ENGINE.read_text(encoding="utf-8")
        for dye_kw in ("روناس", "نیل", "پوست انار", "زعفران", "پوست گردو", "ابریشم"):
            self.assertIn(dye_kw, engine_text, dye_kw)

    def test_scholarly_attribution_and_corpus_totals(self):
        doc = self.doc
        self.assertFalse(doc["attribution_policy"]["no_pixel_based_region_claims"] is False)
        self.assertTrue(doc["attribution_policy"]["scholarly_attribution_required"])
        refs_blob = json.dumps(doc["scholarly_references"], ensure_ascii=False)
        for needle in ("Parsons", "The Carpets of Afghanistan", "O'Bannon",
                       "The Turkoman Carpet", "UNESCO", "NEGAAR Carpet AI"):
            self.assertIn(needle, refs_blob)
        # Every tradition cites Parsons or O'Bannon and at least one documentary source.
        for r in self.records:
            ids = {ref["ref_id"] for ref in r["documented_references"]}
            self.assertTrue({"parsons", "obannon"} & ids, r["id"])
            self.assertIn("negaar_verified", ids)
        totals = doc["corpus_totals"]
        self.assertEqual(totals["documented_traditions"], 12)
        self.assertEqual(totals["image_reference_records"], 96)
        self.assertEqual(totals["verified_reference_records"], 45)
        self.assertEqual(totals["total_reference_records"], 108)
        self.assertEqual(totals["v5_labeled_tiles"] + totals["archive_images"], 96)

    def test_engine_runtime_mirror_in_sync(self):
        src = ENGINE.read_text(encoding="utf-8")
        marker = "const NEGAAR_HERITAGE = "
        start = src.index(marker) + len(marker)
        end = src.index(";\nif (typeof window !== 'undefined') window.NEGAAR_HERITAGE", start)
        embedded = json.loads(src[start:end])
        self.assertEqual(embedded, self.doc)


if __name__ == "__main__":
    unittest.main(verbosity=2)
