"""Phase 6/8 — Dependency-light REST API for the NEGAAR AI platform.

Run locally or on a cloud VM:
    python3 -m ai.api.server --port 8000

Endpoints:
    GET  /health
    GET  /dataset
    GET  /knowledge
    POST /grammar      -> validated CarpetDesignSpec
    POST /prompt       -> Prompt Translator + Enhancer bundle
    POST /originality  -> similarity gate check
    POST /generate     -> grammar -> provider -> designs (PNG/CSV/knot grid)

Static Vercel hosting has no Python runtime; the studio bridge works offline
using its bundled JS fallback and automatically uses this API when reachable.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from ai.config import DATASET_REPORT, KNOWLEDGE_BASE, UNIFIED_DATASET
from ai.data.schema import validate_dataset
from ai.grammar.engine import build_spec
from ai.originality.engine import OriginalityEngine
from ai.prompts.translator import enhance, translate_ui


class Handler(BaseHTTPRequestHandler):
    server_version = "NEGAAR-AI/2.0"

    def _send(self, code: int, payload: Any) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send(204, {})

    def do_GET(self) -> None:
        path = self.path.split("?")[0]
        if path == "/health":
            return self._send(200, {"ok": True, "service": "negaar-ai", "version": "2.0"})
        if path == "/dataset":
            d = json.loads(UNIFIED_DATASET.read_text(encoding="utf-8"))
            report = json.loads(DATASET_REPORT.read_text(encoding="utf-8")) if DATASET_REPORT.exists() else {}
            return self._send(200, {
                "consistency": validate_dataset(d["records"]),
                "report": report,
            })
        if path == "/knowledge":
            kb = json.loads(KNOWLEDGE_BASE.read_text(encoding="utf-8"))
            return self._send(200, kb)
        return self._send(404, {"error": "not found"})

    def do_POST(self) -> None:
        path = self.path.split("?")[0]
        try:
            length = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
        except Exception as e:
            return self._send(400, {"error": f"invalid JSON: {e}"})

        try:
            if path == "/grammar":
                spec = build_spec(
                    desc=payload.get("desc", ""), style=payload.get("style"),
                    region=payload.get("region"),
                    size_cm=tuple(payload.get("size_cm") or [120, 180]),
                    knot_density_kpsi=payload.get("knot_density_kpsi"),
                    palette=payload.get("palette"), border_style=payload.get("border_style"),
                    complexity=float(payload.get("complexity") or 0.55),
                    symmetry=payload.get("symmetry"),
                    variations=int(payload.get("variations") or 4),
                )
                return self._send(200, {"spec": spec})
            if path == "/prompt":
                return self._send(200, translate_ui(payload))
            if path == "/originality":
                eng = OriginalityEngine()
                if payload.get("record_id"):
                    rec = next((r for r in eng.records if r["record_id"] == payload["record_id"]), None)
                    if not rec:
                        return self._send(404, {"error": "record not found"})
                    return self._send(200, eng.check(rec["image_path"]))
                if payload.get("image_base64"):
                    from PIL import Image
                    im = Image.open(io.BytesIO(base64.b64decode(payload["image_base64"]))).convert("RGB")
                    return self._send(200, eng.check(im))
                return self._send(400, {"error": "provide record_id or image_base64"})
            if path == "/generate":
                from ai.lora.infer import run as run_infer
                results = run_infer(payload, out_dir=Path("output"),
                                    provider_name=payload.get("provider", "auto"))
                # Strip large grid arrays from JSON response, keep summary + paths.
                clean = []
                for r in results:
                    c = dict(r)
                    c.pop("prompt", None)
                    clean.append(c)
                return self._send(200, {"count": len(clean), "designs": clean})
        except Exception as e:
            return self._send(400, {"error": str(e)})
        return self._send(404, {"error": "not found"})

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[{self.address_string()}] {fmt % args}")


def main(port: int = 8000, host: str = "127.0.0.1") -> None:
    srv = ThreadingHTTPServer((host, port), Handler)
    print(f"NEGAAR AI API listening on http://{host}:{port}")
    srv.serve_forever()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    a = ap.parse_args()
    main(a.port, a.host)
