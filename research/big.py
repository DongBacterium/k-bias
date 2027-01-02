"""큰 모델 학습과 내보내기.
  python big.py lean  <모델> <f0~f4|s0~s2> <출력 폴더>   좌우 기울기: 진영을 맞바꾼 두 제목의 차이만 써서 좌우가 정확히 대칭이다
  python big.py frame <모델> <s0~s2> <출력 폴더>         프레이밍: 사람이 정한 기준 + 앞선 큰 모델들의 채점(teacher-out)"""
import sys, json, random, re, os, glob, numpy as np, torch
from transformers import AutoModel, AutoTokenizer, get_linear_schedule_with_warmup
from sklearn.model_selection import GroupKFold
task, name, run, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True); tag = f'{task}-{"kf" if "deberta" in name else name.split("-")[-1]}-{run}'
big = 'large' in name; LR, BS = (1e-5 if big else 3e-5), 16
seed = int(run[1:]) + (100 if run[0] == 's' else 0); random.seed(seed); np.random.seed(seed); torch.manual_seed(seed); torch.set_num_threads(4)
tok = AutoTokenizer.from_pretrained(name)
enc = lambda ts: tok(ts, truncation=True, max_length=64, padding=True, return_tensors='pt', return_token_type_ids=False)
class Net(torch.nn.Module):
    def __init__(s):
        super().__init__(); s.b = AutoModel.from_pretrained(name); s.d = torch.nn.Dropout(.1); s.o = torch.nn.Linear(s.b.config.hidden_size, 1)
    def forward(s, input_ids, attention_mask):
        z = s.b(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state; m = attention_mask[..., None].float()
        return s.o(s.d((z * m).sum(1) / m.sum(1))).squeeze(-1)
net = Net(); pair = task == 'lean'
def head(a, b=None): return torch.tanh((net(**enc(a)) - net(**enc(b))) / 2) if pair else torch.sigmoid(net(**enc(a)))
def predict(A, B=None):
    net.eval(); o = sorted(range(len(A)), key=lambda i: len(A[i])); p = np.zeros(len(A))
    with torch.inference_mode():
        for s in range(0, len(o), 64): j = o[s:s + 64]; p[j] = head([A[i] for i in j], [B[i] for i in j] if B else None).numpy()
    return p
held = np.array([], int)
if pair:
    D = json.load(open('lean_data.json')); tr = D['train']; A, B, y = [r['a'] for r in tr], [r['b'] for r in tr], np.array([r['y'] for r in tr], float); w = np.ones(len(A)); idx = np.arange(len(A)); EP = 5 if big else 6
    S = [set(r['t'][i:i + 2] for i in range(len(r['t']) - 1)) for r in tr]; g = list(range(len(tr)))
    def find(a):
        while g[a] != a: a = g[a]
        return a
    for i in range(len(tr)):
        for j in range(i):
            if len(S[i] & S[j]) / max(1, min(len(S[i]), len(S[j]))) > .45: g[find(i)] = find(j)
    gold = len(A)
    if run[0] == 's' and D.get('extra'):   # 앞선 큰 모델들이 채점한 과거 제목. 라벨은 매번 모두, 이 제목은 나눠서 본다
        X = D['extra']; A += [r['a'] for r in X]; B += [r['b'] for r in X]; y = np.r_[y, [r['y'] for r in X]]; w = np.r_[w, [r['w'] for r in X]]; EP = 4
    if run[0] == 'f': idx, held = list(GroupKFold(5).split(A, y, [find(i) for i in range(len(tr))]))[int(run[1:])]
else:
    D = json.load(open('frame_data.json')); A, B = [r[0] for r in D['train']], None; y, w = (np.array([r[k] for r in D['train']], float) for k in (1, 2)); idx = np.arange(len(A)); EP = 3 if big else 5
dec = [p for p in net.parameters() if p.ndim > 1]; nod = [p for p in net.parameters() if p.ndim <= 1]
opt = torch.optim.AdamW([{'params': dec, 'weight_decay': .01}, {'params': nod, 'weight_decay': 0}], lr=LR); more = len(A) - gold if pair else 0; n = len(idx) + more // 3; rest = gold + np.random.permutation(more) if more else None; steps = EP * (n // BS + 1); sch = get_linear_schedule_with_warmup(opt, steps // 10, steps)
Y, Wt = torch.tensor(y, dtype=torch.float32), torch.tensor(w, dtype=torch.float32)
for ep in range(EP):
    net.train(); order = np.random.permutation(np.r_[idx, np.roll(rest, -ep * (more // 3))[:more // 3]] if more else idx); tot = 0
    for s in range(0, len(order), BS):
        j = order[s:s + BS]; loss = (Wt[j] * (head([A[i] for i in j], [B[i] for i in j] if pair else None) - Y[j]) ** 2).mean(); loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.); opt.step(); sch.step(); opt.zero_grad(); tot += loss.item() * len(j)
    print(tag, ep, round((tot / len(order)) ** .5, 4), flush=True)
if pair:
    P = lambda k: predict([r['a'] for r in D[k]], [r['b'] for r in D[k]]); res = dict(held=held, ph=predict([A[i] for i in held], [B[i] for i in held]) if len(held) else [], test=P('test'), test2=P('test2'), pool=[])
else: te = [dict(clean=r[0]) for r in D['test']]; res = dict(test=predict([r[0] for r in D['test']]))
if run[0] == 's':
    import onnxruntime as ort; from onnxruntime.quantization import quantize_dynamic, QuantType
    net.eval(); e = enc(['가나다 라마바', '대통령 "국민"']); f = f'{out}/{tag}.fp.onnx'
    torch.onnx.export(net, (e['input_ids'], e['attention_mask']), f, input_names=['input_ids', 'attention_mask'], output_names=['y'], dynamic_axes={k: {0: 'b', 1: 'n'} for k in ('input_ids', 'attention_mask')} | {'y': {0: 'b'}}, opset_version=17, dynamo=False)
    quantize_dynamic(f, f'{out}/{tag}.onnx', weight_type=QuantType.QInt8, per_channel=True); os.remove(f)
    for x in glob.glob(f'{out}/{tag}.fp*'): os.remove(x)
    so = ort.InferenceSession(f'{out}/{tag}.onnx'); R = []
    T = [r['clean'] for r in te] if not pair else [r['a'] for r in D['test']]
    for t in T: q = enc([t]); R.append(float(so.run(None, {k: v.numpy() for k, v in q.items()})[0][0]))
    res['int8'] = np.array(R); res['fp'] = np.array([float(net(**enc([t])).item()) for t in T]); print('int8 차이', np.abs(res['int8'] - res['fp']).mean())
    json.dump([dict(t=t, ids=tok(t, truncation=True, max_length=64)['input_ids'], y=r) for t, r in zip(T[:60], R)], open(f'{out}/{tag}.json', 'w'), ensure_ascii=False); tok.save_pretrained(f'{out}/tok')
np.savez(f'{out}/{tag}.npz', **res)
