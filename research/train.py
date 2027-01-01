"""프레이밍 강도 모델 학습·평가.
1단계: 표현 사전·따옴표·문장부호 특징 (부호를 고정한 릿지 회귀 → 이유를 그대로 보여 줄 수 있음)
2단계: 1단계가 설명하지 못한 나머지를 글자 조각으로 학습
사용법: python3 train.py train_feat.jsonl test_feat.jsonl [--save model.json] [--errors]"""
import sys, json, numpy as np, collections
from scipy.sparse import csr_matrix
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.metrics import roc_auc_score, cohen_kappa_score
from sklearn.model_selection import GroupKFold
PCT = np.array([4, 18, 38, 60, 80, 95.])
NEG = {'num', 'plain', 'speech', 'nounEnd', 'breaking'}   # 점수를 낮추는 신호
def load(p):
    r = [json.loads(l) for l in open(p)]
    return [x for x in r if x['level'] is not None and x['kind'] not in ('notice', 'ad', 'photo')]
def squash(x):
    """표현이 여러 개 겹쳐도 99%로 몰리지 않게 높은 점수를 완만하게 누른다. score.ts와 같은 식"""
    return np.clip(np.where(x > CAP, CAP + (97 - CAP) * (1 - np.exp(-(x - CAP) / (97 - CAP))), x), 1, 97)
CAP = 60
def groups_of(rows):
    """비슷한 제목(같은 사건)은 한 묶음으로 두어 학습·평가에 나뉘어 들어가지 않게 한다"""
    n = len(rows); par = list(range(n))
    def find(a):
        while par[a] != a: a = par[a]
        return a
    G = [set(g for g in r['g'] if len(g) == 2) for r in rows]
    for i in range(n):
        for j in range(i):
            k = len(G[i] & G[j])
            if k and k / min(len(G[i]), len(G[j])) > .42: par[find(i)] = find(j)
    return np.array([find(i) for i in range(n)])
class Model:
    def __init__(s, a1=30., a2=6., mind=2, w2=1.): s.a1, s.a2, s.mind, s.w2 = a1, a2, mind, w2
    def fmat(s, rows): return np.array([[r['f'].get(k, 0) * (-1 if k in NEG else 1) for k in s.keys] for r in rows], float) / s.sd
    def gmat(s, rows):
        I, J, D = [], [], []
        for a, r in enumerate(rows):
            js = [s.V[g] for g in r['g'] if g in s.V]; w = 1 / np.sqrt(max(1, len(r['g'])))
            for j in js: I.append(a); J.append(j); D.append(w * s.idf[j])
        return csr_matrix((D, (I, J)), (len(rows), len(s.V)))
    def fit(s, rows, y, w=None):
        s.keys = sorted({k for r in rows for k in r['f']}); s.sd = np.ones(len(s.keys))
        M = np.array([[r['f'].get(k, 0) for k in s.keys] for r in rows], float); s.sd = np.maximum(M.std(0), .12)
        X = s.fmat(rows); s.m1 = Ridge(alpha=s.a1, positive=True).fit(X, y, w); res = y - s.m1.predict(X)
        c = collections.Counter(g for r in rows for g in r['g'])
        s.V = {g: j for j, g in enumerate(sorted(g for g, k in c.items() if k >= s.mind))}
        s.idf = np.array([np.log(1 + len(rows) / c[g]) for g in s.V])
        s.m2 = Ridge(alpha=s.a2).fit(s.gmat(rows), res, w); return s
    def raw(s, rows): return (s.m1.predict(s.fmat(rows)) + s.w2 * s.m2.predict(s.gmat(rows)))
    def predict(s, rows): return squash(s.raw(rows))
def metrics(p, y, lv, ci=False):
    pl = np.abs(p[:, None] - PCT).argmin(1)
    d = dict(n=len(y), spearman=spearmanr(p, y)[0], mae=np.abs(p - y).mean(), auc2=roc_auc_score(lv >= 2, p), auc3=roc_auc_score(lv >= 3, p), qwk=cohen_kappa_score(lv, pl, weights='quadratic'), within1=(np.abs(pl - lv) <= 1).mean())
    if ci:
        rng = np.random.default_rng(0); b = [spearmanr(p[i], y[i])[0] for i in (rng.integers(0, len(p), len(p)) for _ in range(1000))]
        d['lo'], d['hi'] = np.percentile(b, [2.5, 97.5])
    return {k: round(float(v), 3) for k, v in d.items()}
def cv(rows, y, groups, **kw):
    p = np.zeros(len(rows))
    for tr, te in GroupKFold(6).split(rows, y, groups):
        p[te] = Model(**kw).fit([rows[i] for i in tr], y[tr]).predict([rows[i] for i in te])
    return p
def save(m, ev, path, top=7000):
    w2 = m.m2.coef_ * m.idf * m.w2; keep = np.argsort(-np.abs(w2))[:top]; inv = {j: k for k, j in m.V.items()}
    json.dump(dict(v=2, b=round(float(m.m1.intercept_ + m.m2.intercept_), 2), f={k: round(float(c / s * (-1 if k in NEG else 1)), 2) for k, c, s in zip(m.keys, m.m1.coef_, m.sd) if c > 1e-3},
      g={inv[j]: round(float(w2[j]), 1) for j in sorted(keep, key=lambda j: inv[j]) if abs(w2[j]) >= .5}, eval=ev), open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__':
    a = sys.argv[1:]; tr = load(a[0]); ltr = np.array([r['level'] for r in tr]); y = PCT[ltr]; g = groups_of(tr)
    best = None
    for kw in (dict(a1=30, a2=10), dict(a1=30, a2=15), dict(a1=30, a2=25), dict(a1=60, a2=15)):
        c = metrics(cv(tr, y, g, **kw), y, ltr); print('CV', kw, c)
        if best is None or c['spearman'] > best[1]['spearman']: best = (kw, c)
    m = Model(**best[0]).fit(tr, y); M = {}
    if len(a) > 1 and a[1].endswith('.jsonl'):
        te = load(a[1]); lte = np.array([r['level'] for r in te]); M = metrics(m.predict(te), PCT[lte], lte, True); print('TEST', M, 'n_train', len(tr))
    if '--weights' in a:
        for k, c, s in sorted(zip(m.keys, m.m1.coef_, m.sd), key=lambda t: -t[1] / t[2]): print(f'{k:16s} {c/s*(-1 if k in NEG else 1):6.1f}')
    if '--cverrors' in a:
        pc = cv(tr, y, g, **best[0])
        for i in np.argsort(-np.abs(pc - y))[:60]: print(f'{pc[i]:4.0f} 정답{y[i]:3.0f}', tr[i]['title'], tr[i]['hits'])
    if '--save' in a: save(m, {**M, 'train': len(tr)}, a[a.index('--save') + 1])
