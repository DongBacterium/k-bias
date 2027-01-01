"""큰 모델의 채점을 물려받은 가벼운 좌우 엔진. python3 lean_student.py 라벨특징 시험특징,시험특징2 비라벨특징 채점.json [--save ../src/engine/lean_model.json]
채점.json은 비라벨 제목 순서대로 −1~1. 절편이 없어 두 진영을 맞바꾸면 부호만 바뀐다."""
import json, sys, numpy as np, scipy.sparse as sp
from lean_train import isg, final
load = lambda p: [r for r in map(json.loads, open(p)) if r['n']]
def vocab(rows, mindf):
    c = {}
    for r in rows:
        for k in r['f']: c[k] = c.get(k, 0) + 1
    return {k: i for i, k in enumerate(sorted(k for k, n in c.items() if n >= (mindf if isg(k) else 2)))}
def mat(rows, V, gs):
    I, J, X = [], [], []
    for i, r in enumerate(rows):
        g = gs / np.sqrt(max(1, len(r['f'])))
        for k, v in r['f'].items():
            if k in V: I.append(i); J.append(V[k]); X.append(v * (g if isg(k) else 1))
    return sp.csr_matrix((X, (I, J)), (len(rows), len(V)))
def fit(X, y, w, lam):
    S = sp.diags(np.sqrt(w)) @ X; K = (S @ S.T).toarray(); K[np.diag_indices_from(K)] += lam
    return S.T @ np.linalg.solve(K, np.sqrt(w) * y)
if __name__ == '__main__':
    A = sys.argv; tr = load(A[1]); TE = [load(f) for f in A[2].split(',')]; pool = load(A[3]); soft = np.array(json.load(open(A[4]))) * 2; assert len(pool) == len(soft)
    ty = [np.array([r['lean'] for r in t], float) for t in TE]; y = np.r_[[r['lean'] for r in tr], soft]; rows = tr + pool; best = None
    for mindf, gs, wp, lam in ([(4, 2, .3, 10)] if '--save' in A else [(m, g, w, l) for m in (4,) for g in (1, 2, 4) for w in (.3, 1) for l in (3, 10, 30)]):
        V = vocab(rows, mindf); w = fit(mat(rows, V, gs), y, np.r_[np.ones(len(tr)), np.full(len(pool), wp)], lam); P = [mat(t, V, gs) @ w for t in TE]
        print(mindf, gs, wp, lam, len(V), *[{k: v for k, v in final(a, b, .5).items() if k != 'n'} for a, b in zip(ty, P)], flush=True)
    if '--save' in A:
        g = {k: round(float(w[i]) * gs, 3) for k, i in V.items() if isg(k) and abs(w[i]) * gs > .03}; f = {k: round(float(w[i]), 4) for k, i in V.items() if not isg(k)}
        json.dump({'f': f, 'g': g, 'eval': {**final(np.concatenate(ty), np.concatenate(P), .5), 'train': len(tr), 'pool': len(pool)}}, open(A[A.index('--save') + 1], 'w'), ensure_ascii=False, separators=(',', ':')); print(len(f), len(g))
