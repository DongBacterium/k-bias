"""8비트 모델을 어느 CPU에서나 같은 값이 나오게 바꾼다.
  python conv.py u8|s7 입력.onnx 출력.onnx
AVX2만 있는 기계에서는 부호 있는 8비트 가중치의 곱이 16비트를 넘쳐 잘린다(VNNI가 있으면 괜찮다). u8은 부호 없는 가중치로 옮겨 적고(값은 그대로), s7은 7비트로 다시 줄인다."""
import sys, numpy as np, onnx
from onnx import numpy_helper as nh
how, src, out = sys.argv[1:4]; m = onnx.load(src); g = m.graph; I = {t.name: t for t in g.initializer}; n = 0
def put(name, a): I[name].CopyFrom(nh.from_array(a, name))
done = set(); ops = {}
for x in g.node: ops[x.op_type] = ops.get(x.op_type, 0) + 1
for x in g.node:
    if x.op_type not in ('MatMulInteger', 'ConvInteger') or x.input[1] not in I: continue
    w, z = x.input[1], x.input[3]; a = nh.to_array(I[w])
    if a.dtype != np.int8 or w in done: continue
    done.add(w); zp = nh.to_array(I[z]); assert not zp.any()
    if how == 'u8': put(w, (a.astype(np.int16) + 128).astype(np.uint8)); put(z, np.full_like(zp, 128, dtype=np.uint8) if zp.dtype == np.uint8 else np.full(zp.shape, 128, np.uint8))
    else:
        put(w, np.round(a * (63 / 127)).astype(np.int8)); s = w.replace('_quantized', '_scale'); assert s in I, s; put(s, (nh.to_array(I[s]) * np.float32(127 / 63)).astype(np.float32))
    n += 1
onnx.save(m, out); print(how, n, {k: v for k, v in ops.items() if 'Int' in k or 'Quant' in k})
