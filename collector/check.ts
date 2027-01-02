/** 큰 모델의 확인 제목을 다시 적는다: BIG_DIR=<폴더> node collector/check.ts. big.json의 모델을 바꿀 때마다, 값이 맞는 기계에서 한 번 돌린다 */
import { readFileSync, writeFileSync } from 'node:fs'
import { loadBig } from './big.ts'

const T = ['국힘 "이재명 정권의 오만, 국민이 심판할 것"', '민주 "국힘, 내란 세력과 결별해야" 맹폭', '결국 터졌다…버스요금 폭탄에 서민만 피눈물', '여야, 본회의서 예산안 처리 합의', '한국은행, 기준금리 2.5%로 동결', '장동혁 "이 대통령, 지금 하는 일이 딱 패륜"']
const f = new URL('./big.json', import.meta.url), c = JSON.parse(readFileSync(f, 'utf8')), b = await loadBig(process.env.BIG_DIR, false)
if (!b) throw new Error('모델을 읽지 못했어요')
const y = await b.score(T); c.check = T.map((t, i) => ({ t, ...y[i] })); writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); console.log(c.check)
