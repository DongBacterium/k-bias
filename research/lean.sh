#!/bin/sh
# 좌우 기울기: 라벨 → 특징 → 학습 → src/engine/lean_model.json. lean_test*.jsonl은 규칙을 고칠 때 보지 않는다
set -e; cd "$(dirname "$0")"; T=${TMPDIR:-/tmp}/kbias; mkdir -p $T
node lean_features.ts lean.jsonl $T/lean.jsonl; cat lean_test.jsonl lean_test2.jsonl > $T/lt.jsonl; node lean_features.ts $T/lt.jsonl $T/leantest.jsonl
python3 lean_train.py $T/lean.jsonl --test $T/leantest.jsonl "$@"
