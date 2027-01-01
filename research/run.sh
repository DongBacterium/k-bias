#!/bin/sh
# 라벨 → 특징 → 학습 → src/engine/model.json
set -e; cd "$(dirname "$0")"; T=${TMPDIR:-/tmp}/kbias; mkdir -p $T
node features.ts labels.jsonl $T/train.jsonl; node features.ts test.jsonl $T/test.jsonl
python3 train.py $T/train.jsonl $T/test.jsonl "$@"
