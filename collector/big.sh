#!/bin/sh
# 점수용 언어 모델과 실행기를 <폴더>에 받는다. 이미 있으면 그대로 쓴다
set -e; D=$1; C="$(cd "$(dirname "$0")" && pwd)/big.json"; mkdir -p "$D"; cd "$D"
[ "$(node -p "require('$C').id")" = none ] && exit 0
V=$(node -p "require('$C').ort"); [ -d node_modules/onnxruntime-node ] || { ONNXRUNTIME_NODE_INSTALL_CUDA=skip ONNXRUNTIME_NODE_INSTALL=skip npm i --no-audit --no-fund --loglevel=error onnxruntime-node@$V; find node_modules/onnxruntime-node/bin -type d \( -name darwin -o -name win32 -o -name arm64 \) -prune -exec rm -rf {} +; }
node -p "const c=require('$C');Object.entries(c.files).map(([f,h])=>h+'  '+f).join('\n')" > sums
if ! sha256sum -c --status sums; then
  for f in $(cut -c67- sums); do curl -fsSL --retry 3 -o "$f" "https://github.com/DongBacterium/k-bias/releases/download/model/$f"; done
  sha256sum -c sums
fi
