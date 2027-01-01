"""브라우저에서 바로 도는 아주 작은 글자 단위 신경망. 큰 언어 모델이 채점한 제목 수만 개를 보고 배운다.
  python3 tiny.py frame 자료.json 출력.json   자료: {"pool":[[제목,점수 0~1],...],"gold":[[제목,점수],...],"test":[[제목,점수],...]}
  python3 tiny.py lean  자료.json 출력.json   자료: 제목 자리에 [진영 이름으로 바꾼 제목, 맞바꾼 제목], 점수는 −1~1
글자 → 임베딩 → 합성곱 세 겹 → 최댓값·평균 → 점수. 가중치는 8비트로 줄여 base64로 적는다."""
import sys, json, base64, time, numpy as np, torch, torch.nn.functional as F
task, src, out = sys.argv[1:4]; E, H, D, EP = 48, 112, 48, int((sys.argv[4:] or [12])[0]); torch.manual_seed(0); np.random.seed(0)
d = json.load(open(src)); pair = task == 'lean'; L = 72
c = {}
for t, _ in d['pool'] + d['gold']:
    for x in (t if pair else [t]):
        for ch in x: c[ch] = c.get(ch, 0) + 1
chars = ''.join(k for k, n in sorted(c.items(), key=lambda x: -x[1]) if n >= (12 if not pair else 8)); idx = {k: i + 2 for i, k in enumerate(chars)}
def enc(ts):
    X = np.zeros((len(ts), L), np.int64)
    for i, t in enumerate(ts): X[i, :min(L, len(t))] = [idx.get(ch, 1) for ch in t[:L]]
    return torch.tensor(X)
class Tiny(torch.nn.Module):
    def __init__(s):
        super().__init__(); s.e = torch.nn.Embedding(len(chars) + 2, E, padding_idx=0); C = torch.nn.Conv1d
        s.a, s.b, s.c = C(E, H, 3, padding=1), C(H, H, 3, padding=2, dilation=2), C(H, H, 3, padding=4, dilation=4); s.d, s.o = torch.nn.Linear(2 * H, D), torch.nn.Linear(D, 1); torch.nn.init.normal_(s.e.weight, 0, .3)
    def forward(s, x):
        x = x[:, :int((x > 0).sum(1).max())]; m = (x > 0)[:, None].float(); z = F.dropout(s.e(x), .15, s.training).transpose(1, 2) * m
        z = F.relu(s.a(z)) * m; z = (z + F.relu(s.b(z))) * m; z = (z + F.relu(s.c(z))) * m
        v = torch.cat([z.max(2)[0], z.sum(2) / m.sum(2)], 1); return s.o(F.dropout(F.relu(s.d(F.dropout(v, .2, s.training))), .1, s.training)).squeeze(-1)
net = Tiny()
def f(x): return torch.tanh((net(x[0]) - net(x[1])) / 2) if pair else torch.sigmoid(net(x[0]))
def load(r): return [enc([t[k] if pair else t for t, _ in r]) for k in range(2 if pair else 1)], torch.tensor([float(y) for _, y in r])
(Xp, yp), (Xg, yg), (Xt, yt) = load(d['pool']), load(d['gold']), load(d['test'])
X = [torch.cat([a, b]) for a, b in zip(Xp, Xg)]; y = torch.cat([yp, yg]); w = torch.cat([torch.ones(len(yp)), torch.full((len(yg),), 2.)]); n = len(y)
def pred(X):
    net.eval()
    with torch.inference_mode(): return torch.cat([f([x[i:i + 1024] for x in X]) for i in range(0, len(X[0]), 1024)]).numpy()
def rho(a, b): r = lambda v: np.argsort(np.argsort(v)).astype(float); return float(np.corrcoef(r(a), r(b))[0, 1])
opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=.02); B = 128; sch = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, EP * (n // B + 1)); t0 = time.time()
ln = (X[0] > 0).sum(1).numpy()
for ep in range(EP):
    net.train(); o = np.random.permutation(n); o = np.concatenate([s[np.argsort(ln[s])] for s in np.array_split(o, max(1, n // 4096))]); bs = [o[i:i + B] for i in range(0, n, B)]; np.random.shuffle(bs); tot = 0
    for j in bs:
        loss = (w[j] * (f([x[j] for x in X]) - y[j]) ** 2).mean(); opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1.); opt.step(); sch.step(); tot += loss.item() * len(j)
    p = pred(Xt); print(ep, round((tot / n) ** .5, 4), '시험 rho', round(rho(p, yt.numpy()), 3), 'mae', round(float(abs(p - yt.numpy()).mean()), 4), round(time.time() - t0), 's', flush=True)
W = {}
for k, v in net.state_dict().items():
    a = v.numpy(); ax = tuple(range(1, a.ndim)); s = np.maximum(abs(a).max(ax, keepdims=True), 1e-6) / 127 if a.ndim > 1 else None
    if s is None: W[k] = [round(float(x), 5) for x in a]
    else: q = np.round(a / s).astype(np.int8); W[k] = dict(shape=a.shape, s=[float(f'{x:.4g}') for x in s.ravel()], q=base64.b64encode(q.tobytes()).decode()); v.copy_(torch.tensor(q * np.array(W[k]['s']).reshape(s.shape), dtype=v.dtype))
p = pred(Xt); print('8비트 시험 rho', round(rho(p, yt.numpy()), 3)); json.dump(dict(chars=chars, w=W), open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump([[t, round(float(x), 5)] for (t, _), x in zip(d['test'], p)], open(out.replace('.json', '.pred.json'), 'w'), ensure_ascii=False)
