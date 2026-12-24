---
title: Study Assistant AI Inference
emoji: 🎓
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Study Assistant AI — self-hosted inference

A lightweight, OpenAI-compatible inference service for Study Assistant AI. It runs Qwen2.5-0.5B-Instruct using llama.cpp on CPU.

## Model

- Repository: [Qwen/Qwen2.5-0.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF)
- Quantization: Q4_K_M (about 491 MB)
- Runtime: llama.cpp server
- API: OpenAI-compatible `/v1/chat/completions`

The model is downloaded at container startup into the Space's local disk. Free Space disk is ephemeral, so a restart may require another model download.

## Required Space secret

Set `INFERENCE_API_KEY` under Space Settings → Variables and secrets → Secrets. Use a long, randomly generated value. Do not put it in this repository or expose it in browser code.

## Endpoints

- `GET /health` — public readiness check; returns 503 while the model loads and 200 when ready.
- `POST /v1/chat/completions` — requires `Authorization: Bearer <INFERENCE_API_KEY>`.

CORS is restricted to the production Study Assistant domain and local Vite development.

## Important free-hosting limitations

CPU Basic provides limited CPU capacity. Model responses can be slow, concurrent users are restricted, and free Spaces may sleep or restart. An external monitor can detect availability and may reduce idle periods, but it cannot guarantee always-on service or override provider limits. Do not use frequent pings to evade provider policies.

## Local container test

```bash
docker build -t study-assistant-inference .
docker run --rm -p 7860:7860 -e INFERENCE_API_KEY=replace-with-a-long-secret study-assistant-inference
```

Then check `http://localhost:7860/health`.
