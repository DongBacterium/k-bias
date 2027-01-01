"""공개 RSS 모음(JSON)에서 기사 풀을 만든다. 사용법: python3 -I build_pool.py <jsons 폴더> <출력 jsonl>"""
import sys, json, glob, re, html, hashlib, datetime
src, out = sys.argv[1], sys.argv[2]
KEEP = {'politics','economy','society','international','_all_'}
DROP_PUB = {'sisain','ablenews','womennews','tongilnews','labortoday','mediatoday'}
NOW = datetime.datetime(2027,1,1,5,tzinfo=datetime.timezone.utc)
seen, rows = {}, []
for f in sorted(glob.glob(src+'/*.json')):
    for it in json.load(open(f, encoding='utf8')):
        pub = it['spec']['publisher']['id']
        if pub in DROP_PUB: continue
        cats = set(it['spec']['categories'])
        t = re.sub(r'\s+',' ', html.unescape(re.sub(r'<[^>]+>','',it['title'] or ''))).strip()
        u = it['url']
        try: d = datetime.datetime.fromisoformat(it['date'].replace('Z','+00:00'))
        except Exception: continue
        age = (NOW-d).total_seconds()/3600
        if age > 96 or len(t) < 8: continue
        k = (pub, t)
        if k in seen: seen[k]['cats'] = sorted(set(seen[k]['cats'])|cats); continue
        body = re.sub(r'\s+',' ', html.unescape(re.sub(r'<[^>]+>',' ', it.get('partialText') or ''))).strip()
        r = dict(id=hashlib.sha1((pub+u).encode()).hexdigest()[:10], pub=pub, title=t, body=body[:400], url=u, date=it['date'], cats=sorted(cats))
        seen[k] = r; rows.append(r)
with open(out,'w',encoding='utf8') as w:
    for r in rows: w.write(json.dumps(r,ensure_ascii=False)+'\n')
import collections
print(len(rows), collections.Counter(r['pub'] for r in rows), collections.Counter(c for r in rows for c in r['cats']))
print('body>40', collections.Counter(r['pub'] for r in rows if len(r['body'])>40))
