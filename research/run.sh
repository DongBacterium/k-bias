#!/bin/sh
# 라벨 → 특징 → 학습 → src/engine/model.json
# test.jsonl은 사전과 모델을 고칠 때 쓰지 않는다. 제목을 보고 사전을 고쳤다면 labels.jsonl로 옮기고 새로 만든다.
set -e; cd "$(dirname "$0")"; T=${TMPDIR:-/tmp}/kbias; mkdir -p $T
node features.ts labels.jsonl $T/train.jsonl; [ -f test.jsonl ] && node features.ts test.jsonl $T/test.jsonl && X=$T/test.jsonl
python3 train.py $T/train.jsonl $X "$@"
