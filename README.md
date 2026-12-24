# Study Assistant AI — Railway inference smoke test

This branch contains a small, OpenAI-compatible inference service for testing Railway's Free plan resource limits.

## Test model

- Model: [SmolLM2-135M-Instruct](https://huggingface.co/lmstudio-community/SmolLM2-135M-Instruct-GGUF)
- Quantization: Q4_K_M (about 105 MB)
- Runtime: llama.cpp server
- API: OpenAI-compatible `POST /v1/chat/completions`
- Context: 1,024 tokens; generation capped at 160 tokens for this resource-constrained test.

This is a smoke-test model only. Its small size means its reasoning and educational answer quality are substantially below the intended Qwen2.5-0.5B target. Do not treat this as the production Study Assistant tutor.

## Railway variables

Set `INFERENCE_API_KEY` as a Railway service variable. Use a long random secret. Never commit it to GitHub or expose it in browser code.

Railway provides `PORT`; the startup script uses it automatically. Optionally attach a Railway volume mounted at `/data` so the downloaded model survives container restarts. Without a volume, the model is downloaded again after a fresh deployment/restart.

## Endpoints

- `GET /health` — llama.cpp readiness endpoint.
- `POST /v1/chat/completions` — requires `Authorization: Bearer <INFERENCE_API_KEY>`.

## Free-plan constraints

Railway Free currently allows up to 1 vCPU and 0.5 GB RAM per service, with $5 of monthly resource usage credit. Services sleep after 5–10 minutes without outbound traffic and stop when the credit is exhausted. This test is not guaranteed to fit or remain available. No paid upgrade or billing method should be enabled.

## Local container test

```bash
docker build -t study-assistant-inference .
docker run --rm -p 7860:7860 -e PORT=7860 -e INFERENCE_API_KEY=replace-with-a-long-secret study-assistant-inference
```
