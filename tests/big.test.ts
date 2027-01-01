import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadBig, tokenizer } from '../collector/big.ts'

const dir = process.env.BIG_DIR ?? '', has = existsSync(`${dir}/vocab.txt`)
/** research/big.py가 파이썬 토크나이저로 만든 번호와 점수. 모델 폴더가 있을 때만 확인한다 */
test('토큰 번호가 파이썬과 같다', { skip: !has }, () => {
  const enc = tokenizer(readFileSync(`${dir}/vocab.txt`, 'utf8'))
  for (const f of ['frame', 'lean']) for (const r of JSON.parse(readFileSync(`research/parity-${f}.json`, 'utf8'))) assert.deepEqual(enc(r.t), r.ids, r.t)
})
test('큰 모델로 담백한 제목과 얹은 제목, 좌우를 가른다', { skip: !has }, async () => {
  const b = (await loadBig(dir))!, [a, c, d, e, n] = await b.score(['한국은행, 기준금리 2.5%로 동결', '결국 터졌다…버스요금 폭탄에 서민만 피눈물', '국민의힘 "민주당 폭주, 국민이 심판할 것"', '민주당 "국민의힘 폭주, 국민이 심판할 것"', '삼성전자, 4분기 영업이익 12조'])
  assert.ok(a.p < 25 && c.p > 50, `${a.p} ${c.p}`); assert.ok(d.l! > 0 && d.l === -e.l!, `${d.l} ${e.l}`); assert.equal(n.l, null)
})
