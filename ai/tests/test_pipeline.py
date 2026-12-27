"""Automated functional tests: Phase 1 -> Phase 7."""
from __future__ import annotations

import json
import unittest
from pathlib import Path

from ai.config import DATASET_REPORT, KNOWLEDGE_BASE, UNIFIED_DATASET
from ai.data.schema import validate_dataset
from ai.engine.provider import ProceduralProvider, tokens_to_palette
from ai.grammar.engine import GrammarValidationError, build_spec
from ai.lora.validate import validate_all, validate_export
from ai.originality.engine import OriginalityEngine
from ai.prompts.translator import build_regional_library, translate_ui


class DataFoundationTests(unittest.TestCase):
    def test_unified_dataset_consistent(self):
        d = json.loads(UNIFIED_DATASET.read_text(encoding="utf-8"))
        rep = validate_dataset(d["records"])
        self.assertTrue(rep["ok"], rep["errors"])
        self.assertEqual(sum(1 for r in d["records"] if r["source"] == "v5_labeled"), 56)
        self.assertEqual(set(rep["splits"]), {"train", "val", "test"})

    def test_v5_metadata_immutable_and_no_invented_regions(self):
        d = json.loads(UNIFIED_DATASET.read_text(encoding="utf-8"))
        v5 = json.loads(Path("/Users/amonter5/Downloads/neegar_carpet/afghan_carpet_image_backed_dataset_v5.json").read_text())
        by_id = {r["record_id"]: r for r in d["records"]}
        for sample in v5["samples"]:
            rec = by_id[sample["sample_id"]]
            self.assertEqual(rec["v5"], sample)
        for rec in d["records"]:
            if rec["source"] != "v5_labeled":
                self.assertIsNone(rec["metadata"]["region"])
        rep = json.loads(DATASET_REPORT.read_text(encoding="utf-8"))
        self.assertEqual(rep["archive_inference_summary"]["regions_invented"], 0)


class KnowledgeAndGrammarTests(unittest.TestCase):
    def test_knowledge_base(self):
        kb = json.loads(KNOWLEDGE_BASE.read_text(encoding="utf-8"))
        self.assertEqual(len(kb["styles"]), 15)
        self.assertTrue(kb["heritage_policy"]["no_pixel_based_region_claims"])
        self.assertGreater(len(kb["motif_taxonomy"]), 50)

    def test_grammar_build_and_validation(self):
        spec = build_spec(desc="Design a modern Herat carpet", size_cm=(120, 180))
        self.assertEqual(spec["design_class"], "HERATI_MAHI_CLASSIC")
        self.assertEqual(spec["cultural_identity"]["region"], "Herat")
        self.assertTrue(spec["weaving_constraints"]["grid_cell_means_one_knot"])
        self.assertEqual(len(spec["border_hierarchy"]["bands"]), 4)

    def test_grammar_rejects_conflicting_region_and_bad_dimensions(self):
        with self.assertRaises(GrammarValidationError):
            build_spec(desc="Herati carpet", region="Kandahar")
        with self.assertRaises(GrammarValidationError):
            build_spec(size_cm=(5, 10))


class PromptAndOriginalityTests(unittest.TestCase):
    def test_prompt_translator(self):
        b = translate_ui({"desc": "Design a modern Herat carpet", "size_cm": [120, 180]})
        self.assertIn("Herat", b["positive_prompt"])
        self.assertIn("perspective", b["negative_prompt"])
        self.assertIn("lora_weight", b)
        self.assertIn("inference_params", b)
        self.assertEqual(b["region_policy"], "documented_v5_only")
        self.assertGreaterEqual(len(build_regional_library()), 15)

    def test_originality_gate(self):
        eng = OriginalityEngine()
        base = eng.records[0]["image_path"]
        self.assertFalse(eng.check(base)["accepted"])
        self.assertEqual(eng.check(base)["max_similarity"], 1.0)
        self.assertEqual(eng.backend, "local_perceptual")


class ProviderAndExportTests(unittest.TestCase):
    def test_procedural_provider_and_export_validation(self):
        spec = build_spec(desc="Herati carpet", size_cm=(80, 120), variations=2)
        designs = ProceduralProvider().generate(spec, count=2)
        self.assertEqual(len(designs), 2)
        d = designs[0]
        self.assertEqual(len(d["palette"]), 8)
        self.assertEqual(len(d["grid"]), d["W"] * d["H"])
        self.assertTrue(all(0 <= c <= 7 for c in d["grid"]))
        csv = "row,1,2\n1,1,2\n\ncolor,code\n1,#7f1d2b\n"
        self.assertTrue(validate_export(spec, d["grid"], d["palette"], csv)["ok"])

    def test_dye_token_mapping(self):
        self.assertEqual(len(tokens_to_palette(["madder_red", "ivory", "lapis_indigo"])), 8)

    def test_validation_suite(self):
        self.assertTrue(validate_all()["ok"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
