# Cloud GPU LoRA Deployment — NEGAAR

Local hardware cannot train Flux.1-dev or SDXL LoRA. Everything before training is
already built and validated; this document gets a cloud GPU from zero to a live
LoRA endpoint.

## 1. Validate locally (no GPU)
```bash
python3 -m ai.data.ingest
python3 -m ai.knowledge.build_kb
python3 -m ai.lora.train --config ai/lora/config_flux.json --dry-run
python3 -m ai.lora.train --config ai/lora/config_flux.json --prepare
python3 -m ai.lora.validate
```

## 2. Provision a cloud GPU
- **Flux.1-dev LoRA**: 1× A100 80GB or H100 (40GB+ VRAM), Ubuntu 22.04, CUDA 12.x, 60GB disk.
- **SDXL LoRA alternative**: 1× A10G / RTX 4090 (24GB VRAM), `config_sdxl.json`.

Suggested providers: RunPod, Lambda Labs, Modal, Paperspace.

## 3. Install & train
```bash
git clone https://github.com/amonter/negaar-v2.git && cd negaar-v2
pip install torch diffusers peft accelerate transformers torchvision pillow numpy
git clone https://github.com/kohya-ss/sd-scripts.git kohya_ss
export KOHYA_SS_DIR=$PWD/kohya_ss
python3 -m ai.lora.train --config ai/lora/config_flux.json --prepare
bash checkpoints/cloud_bundle/TRAIN_COMMAND.sh
```

Captions are generated from the immutable v5 records; geometry-only augmentations
and zero color augmentation are enforced by `ai/lora/dataset_loader.py` and the
config validator. Early stopping and best-checkpoint saving are configured.

## 4. Checkpoint structure
```
checkpoints/flux-negaar-lora/
  adapter_config.json
  diffusion_pytorch_model.safetensors   # LoRA weights (~100-300 MB)
  validation/                           # sample generations + originality reports
```
Validate with: `python3 -m ai.lora.validate --checkpoint-dir checkpoints/flux-negaar-lora`

## 5. Serve inference
Wrap `ai/lora/infer.py` (or expose the trained LoRA through an inference server)
at `POST https://your-host/infer` accepting:
```json
{"positive_prompt": "...", "negative_prompt": "...", "lora_weight": 0.89, "parameters": {...}}
```
returning `{"image_base64": "..."}`. Then set `NEGAAR_LORA_ENDPOINT` and run:
```bash
NEGAAR_LORA_ENDPOINT=https://your-host/infer python3 -m ai.lora.infer --desc "Herati carpet" --provider lora
```
`LoRAProvider` automatically applies the Design Grammar pre-check and the
OriginalityEngine gate, rejecting any generation too similar to the dataset.

## 6. Notes on data size
96 unique images (56 v5-verified + 40 unlabeled archive) is an MVP corpus. Expect
style-grasp rather than broad generalization; use low rank (32), short schedule,
early stopping, and originality filtering. Grow the labeled corpus before
increasing rank or training steps to reduce memorization risk.
