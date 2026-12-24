#!/bin/sh
set -eu

: "${INFERENCE_API_KEY:?Set INFERENCE_API_KEY as a Railway variable before starting the service}"

MODEL_DIR="${MODEL_DIR:-/data}"
PORT="${PORT:-7860}"
MODEL_PATH="$MODEL_DIR/smollm2-135m-instruct-q4_k_m.gguf"
MODEL_URL="https://huggingface.co/lmstudio-community/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf?download=true"

mkdir -p "$MODEL_DIR"

if [ ! -s "$MODEL_PATH" ]; then
  echo "Downloading SmolLM2-135M-Instruct Q4_K_M model..."
  curl --fail --location --retry 5 --retry-delay 3 --connect-timeout 30 "$MODEL_URL" -o "$MODEL_PATH.tmp"
  mv "$MODEL_PATH.tmp" "$MODEL_PATH"
fi

echo "Starting llama.cpp inference server on port $PORT..."
exec llama-server \
  --model "$MODEL_PATH" \
  --host 0.0.0.0 \
  --port "$PORT" \
  --api-key "$INFERENCE_API_KEY" \
  --ctx-size 1024 \
  --n-predict 160 \
  --threads 1 \
  --parallel 1 \
  --no-webui
