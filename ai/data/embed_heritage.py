#!/usr/bin/env python3
"""Embed data/heritage-dataset.json into engine.js (offline runtime mirror).

The JSON file is the canonical corpus. engine.js carries a compact, byte-faithful
copy between the HERITAGE-DATASET markers so the Design Studio gets the full
12-tradition dataset synchronously with zero extra network requests and without
touching the HTML pages.

Usage:
  python3 ai/data/embed_heritage.py          # rewrite the embedded block
  python3 ai/data/embed_heritage.py --check  # verify the embedded block is in sync
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "heritage-dataset.json"
ENGINE = ROOT / "engine.js"
BEGIN = "/* HERITAGE-DATASET:BEGIN"
END = "/* HERITAGE-DATASET:END */"


def render_block() -> str:
    doc = json.loads(DATA.read_text(encoding="utf-8"))
    payload = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
    return (
        "/* HERITAGE-DATASET:BEGIN — generated from data/heritage-dataset.json by ai/data/embed_heritage.py; do not edit by hand */\n"
        "const NEGAAR_HERITAGE = " + payload + ";\n"
        "if (typeof window !== 'undefined') window.NEGAAR_HERITAGE = NEGAAR_HERITAGE;\n"
        "/* HERITAGE-DATASET:END */"
    )


def main() -> int:
    src = ENGINE.read_text(encoding="utf-8")
    i = src.find(BEGIN)
    j = src.find(END)
    if i < 0 or j < 0 or j < i:
        print("markers not found in engine.js", file=sys.stderr)
        return 2
    j += len(END)
    block = render_block()
    out = src[:i] + block + src[j:]
    if "--check" in sys.argv:
        if out != src:
            print("engine.js heritage block is out of sync with data/heritage-dataset.json", file=sys.stderr)
            return 1
        print("heritage dataset block in sync")
        return 0
    ENGINE.write_text(out, encoding="utf-8")
    print(f"embedded {len(block)} bytes into engine.js")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
