#!/usr/bin/env bash
# Fetches the MediaPipe face engine (WASM) and face model that aura-battle ships with its artifact.
# They're large binaries, so they're gitignored; run this before publishing or testing. Exit code 0 = ready.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VER=0.10.14
DEST="$ROOT/aura-battle"
mkdir -p "$DEST/wasm" "$DEST/models"
if [ ! -s "$DEST/wasm/vision_wasm_internal.wasm" ]; then
  TMP="$(mktemp -d)"
  (cd "$TMP" && npm pack "@mediapipe/tasks-vision@$VER" --silent >/dev/null && tar xzf mediapipe-tasks-vision-$VER.tgz)
  cp "$TMP/package/wasm/vision_wasm_internal.js" "$TMP/package/wasm/vision_wasm_internal.wasm" "$DEST/wasm/"
  mkdir -p "$ROOT/tools/.libs/tasks-vision@$VER" && cp -r "$TMP/package" "$ROOT/tools/.libs/tasks-vision@$VER/"
  rm -rf "$TMP"
fi
if [ ! -s "$DEST/models/face_landmarker.wasm" ]; then
  curl -fsSL -o "$DEST/models/face_landmarker.wasm" \
    https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
fi
ls -la "$DEST/wasm" "$DEST/models"
