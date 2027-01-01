"""큰 모델이 매긴 점수(teacher-out 브랜치)를 추가 학습 자료로 써서 가벼운 점수 엔진을 가르친다.
사용법: python3 student.py <train.jsonl> <pool.jsonl> <teacher 결과 폴더> [--test test.jsonl] [--save model.json]
교차검증에서는 평가할 묶음을 보지 않은 큰 모델의 점수만 쓰므로, 정답이 새어 들어가지 않는다."""
import sys, json, glob, itertools, numpy as np
from sklearn.model_selection import GroupKFold
from train import *
a = sys.argv[1:]; tr = load(a[0]); ltr = np.array([r['level'] for r in tr]); y = PCT[ltr]; g = groups_of(tr)
allp = [json.loads(l) for l in open(a[1])]; ok = np.array([r['kind'] not in ('notice', 'ad', 'photo') for r in allp]); pool = [r for r, k in zip(allp, ok) if k]
Z = {f.split('/')[-1][:-4]: np.load(f) for f in glob.glob(a[2] + '/*.npz')}; folds = list(GroupKFold(5).split(tr, y, g))
sizes = [s for s in ('base', 'large') if all(f'{s}-f{k}' in Z for k in range(5))]
def teacher(ms, k): return np.mean([Z[f'{m}-f{k}']['pool'][ok] for m in ms], 0)
for ms in ([m] for m in sizes):
    p = np.zeros(len(tr))
    for k in range(5): z = Z[f'{ms[0]}-f{k}']; assert (z['held'] == folds[k][1]).all(); p[z['held']] = z['ph']
    print('큰 모델 CV', ms, metrics(p, y, ltr)); Z[ms[0]] = p
if len(sizes) == 2: print('큰 모델 CV 평균', metrics((Z['base'] + Z['large']) / 2, y, ltr))
def fit(rows, yy, prow, py, w, a1, a2, mind):
    m = Model(a1=a1, a2=a2, mind=mind); return m.fit(rows + prow, np.r_[yy, py], np.r_[np.ones(len(rows)), np.full(len(prow), w)])
best = None
for w, a1, a2, mind in itertools.product((0.0, .15, .3, .6), (30,), (6, 12), (2, 3)):
    p = np.zeros(len(tr))
    for k, (i, j) in enumerate(folds):
        m = fit([tr[t] for t in i], y[i], pool, teacher(sizes, k), w, a1, a2, mind) if w else Model(a1=a1, a2=a2, mind=mind).fit([tr[t] for t in i], y[i])
        p[j] = m.predict([tr[t] for t in j])
    c = metrics(p, y, ltr); print('가벼운 모델 CV', dict(w=w, a1=a1, a2=a2, mind=mind), c, len(m.V), flush=True)
    if best is None or c['spearman'] > best[0]: best = (c['spearman'], (w, a1, a2, mind))
w, a1, a2, mind = best[1]; print('고른 값', best)
tp = np.mean([Z[f'{m}-s{k}']['pool'][ok] for m in sizes for k in range(3) if f'{m}-s{k}' in Z], 0)
m = fit(tr, y, pool, tp, w, a1, a2, mind) if w else Model(a1=a1, a2=a2, mind=mind).fit(tr, y); M = {}
if '--test' in a:
    te = load(a[a.index('--test') + 1]); lte = np.array([r['level'] for r in te]); M = metrics(m.predict(te), PCT[lte], lte, True); print('시험', M)
    tt = np.mean([Z[f'{s}-s{k}']['test'] for s in sizes for k in range(3) if f'{s}-s{k}' in Z], 0); print('큰 모델 시험', metrics(tt, PCT[lte], lte, True))
if '--save' in a: save(m, {**M, 'train': len(tr), 'pool': len(pool) if w else 0}, a[a.index('--save') + 1], 12000)
