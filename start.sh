#!/bin/sh
set -eu

: "${INFERENCE_API_KEY:?Set INFERENCE_API_KEY as a Space secret before starting the service}"

MODEL_DIR="${MODEL_DIR:-/data}"
MODEL_PATH="$MODEL_DIR/qwen2.5-0.5b-instruct-q4_k_m.gguf"
MODEL_URL="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf?download=true"

mkdir -p "$MODEL_DIR"

if [ ! -s "$MODEL_PATH" ]; then
  echo "Downloading Qwen2.5-0.5B-Instruct Q4_K_M model..."
  curl --fail --location --retry 5 --retry-delay 3 --connect-timeout 30 "$MODEL_URL" -o "$MODEL_PATH.tmp"
  mv "$MODEL_PATH.tmp" "$MODEL_PATH"
fi

echo "Starting llama.cpp inference server..."
exec llama-server \
  --model "$MODEL_PATH" \
  --host 0.0.0.0 \
  --port 7860 \
  --api-key "$INFERENCE_API_KEY" \
  --cors-origins "https://study-ai.ccgworld.org,http://localhost:5173" \
  --ctx-size 4096 \
  --n-predict 480 \
  --threads 2 \
  --parallel 1 \
  --no-webui
