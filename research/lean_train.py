"""좌우 기울기 모델. 절편 없는 능형 회귀라 두 진영을 맞바꾸면 부호만 바뀐다.
node lean_features.ts lean.jsonl a.jsonl; node lean_features.ts lean_test.jsonl b.jsonl
python3 lean_train.py a.jsonl [--cv] [--test b.jsonl] [--save ../src/engine/lean_model.json]"""
import json, sys, re, numpy as np
from scipy.stats import spearmanr
from sklearn.model_selection import GroupKFold
load = lambda p: [r for r in map(json.loads, open(p)) if r['n']]
GRAM = re.compile(r'^(?:[><=]|q)(?!:)'); isg = lambda k: k[0] in '><=' or (k[0] == 'q')
def groups(rows):
    S = [set(r['clean'][i:i+2] for i in range(len(r['clean']) - 1)) for r in rows]; g = list(range(len(rows)))
    def find(a):
        while g[a] != a: a = g[a]
        return a
    for i in range(len(rows)):
        for j in range(i):
            if len(S[i] & S[j]) / max(1, min(len(S[i]), len(S[j]))) > .45: g[find(i)] = find(j)
    return np.array([find(i) for i in range(len(rows))])
def vocab(rows, mindf):
    c = {}
    for r in rows:
        for k in r['f']: c[k] = c.get(k, 0) + 1
    return {k: i for i, k in enumerate(sorted(k for k, n in c.items() if n >= (mindf if isg(k) else 2)))}
def mat(rows, V, gs):
    X = np.zeros((len(rows), len(V)))
    for i, r in enumerate(rows):
        for k, v in r['f'].items():
            if k in V: X[i, V[k]] = v * (gs / np.sqrt(max(1, len(r['f']))) if isg(k) else 1)
    return X
def fit(X, y, lam): return X.T @ np.linalg.solve(X @ X.T + lam * np.eye(len(X)), y)
def report(y, p):
    nz = y != 0; d = lambda q, t: np.where(q > t, 1, np.where(q < -t, -1, 0)); best = max((np.mean(d(p, t) == np.sign(y)), t) for t in np.arange(.1, 1, .05))
    return dict(rho=round(spearmanr(y, p)[0], 3), sign=round(np.mean(np.sign(p[nz]) == np.sign(y[nz])), 3), sign2=round(np.mean(np.sign(p[abs(y) == 2]) == np.sign(y[abs(y) == 2])), 3), acc3=round(best[0], 3), t=round(best[1], 2), base=round(np.mean(~nz), 3), mae=round(np.mean(abs(y - p)), 3))
MINDF, GS, LAM = 2, 4, 10
def auc(y, p): return float(np.mean([(a > b) + .5 * (a == b) for a in p[y] for b in p[~y]]))
def final(y, p, T=.375):
    """화면에 나가는 기준(±T 안쪽은 치우침 없음)으로 본 정확도"""
    c = np.where(p > T, 1, np.where(p < -T, -1, 0)); s = np.sign(y)
    return dict(n=len(y), right=round(auc(s > 0, p), 3), left=round(auc(s < 0, -p), 3), said=round(float(np.mean(c != 0)), 3), ok=round(float(np.mean(c[c != 0] == s[c != 0])), 3), wrong=round(float(np.mean(c[c != 0] == -s[c != 0])), 3), pair=round(auc2(s, p), 3), same=round(float(np.mean(c == s)), 3))
def auc2(s, p): return float(np.mean([(a > b) for a in p[s > 0] for b in p[s < 0]]))
if __name__ == '__main__':
    A = sys.argv; rows = load(A[1]); y = np.array([r['lean'] for r in rows], float); M = {}
    if '--cv' in A:
        G = groups(rows)
        for mindf, gs, lam in [(m, g, l) for m in (2, 3) for g in (1, 2, 3, 4) for l in (3, 10, 30)]:
            p = np.zeros(len(rows))
            for a, b in GroupKFold(8).split(rows, y, G):
                V = vocab([rows[i] for i in a], mindf); w = fit(mat([rows[i] for i in a], V, gs), y[a], lam); p[b] = mat([rows[i] for i in b], V, gs) @ w
            print(mindf, gs, lam, final(y, p), report(y, p))
    V = vocab(rows, MINDF); w = fit(mat(rows, V, GS), y, LAM)
    if '--test' in A:
        te = load(A[A.index('--test') + 1]); yt = np.array([r['lean'] for r in te], float); p = mat(te, V, GS) @ w; M = final(yt, p); print('시험', M)
    if '--save' in A:
        g = {k: round(float(w[i]) * GS, 3) for k, i in V.items() if isg(k) and abs(w[i]) * GS > .02}; f = {k: round(float(w[i]), 4) for k, i in V.items() if not isg(k)}
        json.dump({'f': f, 'g': g, 'eval': {**M, 'train': len(rows)}}, open(A[A.index('--save') + 1], 'w'), ensure_ascii=False, separators=(',', ':')); print(len(f), len(g))
