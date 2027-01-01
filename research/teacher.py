"""한국어 언어 모델(KLUE-RoBERTa)을 채점 기준에 맞춰 학습시켜, 라벨 없는 제목에 점수를 매긴다.
배포하는 점수 엔진은 가벼운 모델 그대로 두고, 여기서 나온 점수를 추가 학습 자료로만 쓴다.
사용법: python teacher.py <모델 이름> <f0~f4 | s0~s2> <출력.npz>   (f=교차검증 묶음, s=전체 학습 씨앗)"""
import sys, json, random, numpy as np, torch
from transformers import AutoModel, AutoTokenizer, get_linear_schedule_with_warmup
from sklearn.model_selection import GroupKFold
from train import load, groups_of, PCT
name, run, out = sys.argv[1:4]
big = 'large' in name; LR, EP, BS = (1e-5 if big else 3e-5), 5, 16
seed = int(run[1:]) + (100 if run[0] == 's' else 0); random.seed(seed); np.random.seed(seed); torch.manual_seed(seed); torch.set_num_threads(4)
tr = load('t/train.jsonl'); y = PCT[np.array([r['level'] for r in tr])] / 100
te = load('t/test.jsonl'); pool = [json.loads(l) for l in open('t/pool.jsonl')]
idx = np.arange(len(tr)); held = np.array([], int)
if run[0] == 'f': idx, held = list(GroupKFold(5).split(tr, y, groups_of(tr)))[int(run[1:])]
tok = AutoTokenizer.from_pretrained(name)
enc = lambda rows: tok([r['clean'] for r in rows], truncation=True, max_length=64, padding=True, return_tensors='pt', return_token_type_ids=False)
class Net(torch.nn.Module):
    def __init__(s):
        super().__init__(); s.b = AutoModel.from_pretrained(name); h = s.b.config.hidden_size
        s.d = torch.nn.Dropout(.1); s.o = torch.nn.Linear(h, 1)
    def forward(s, x):
        z = s.b(**x).last_hidden_state; m = x['attention_mask'][..., None].float()
        return torch.sigmoid(s.o(s.d((z * m).sum(1) / m.sum(1)))).squeeze(-1)
net = Net(); dec = [p for n, p in net.named_parameters() if p.ndim > 1]; nod = [p for n, p in net.named_parameters() if p.ndim <= 1]
opt = torch.optim.AdamW([{'params': dec, 'weight_decay': .01}, {'params': nod, 'weight_decay': 0}], lr=LR)
steps = EP * (len(idx) // BS + 1); sch = get_linear_schedule_with_warmup(opt, steps // 10, steps); Y = torch.tensor(y, dtype=torch.float32)
def predict(rows):
    net.eval(); o = sorted(range(len(rows)), key=lambda i: len(rows[i]['clean'])); p = np.zeros(len(rows))
    with torch.inference_mode():
        for a in range(0, len(o), 64): j = o[a:a + 64]; p[j] = net(enc([rows[i] for i in j])).numpy()
    return p * 100
for ep in range(EP):
    net.train(); order = np.random.permutation(idx); tot = 0
    for a in range(0, len(order), BS):
        j = order[a:a + BS]; loss = torch.nn.functional.mse_loss(net(enc([tr[i] for i in j])), Y[j]); loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.); opt.step(); sch.step(); opt.zero_grad(); tot += loss.item() * len(j)
    print(run, ep, round((tot / len(order)) ** .5 * 100, 2), flush=True)
np.savez(out, held=held, ph=predict([tr[i] for i in held]) if len(held) else np.array([]), test=predict(te), pool=predict(pool))
