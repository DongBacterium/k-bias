import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bare, common } from '../src/engine/words.ts'

const T = ['美 이란 공습에 하메네이 사망설', '트럼프 "이란 공습, 하메네이 겨냥"', '[속보] 하메네이 생사 불명…이란 공습', '김정은 참배', '정부가 긴급회의 소집한다']
const say = (t: string[]) => common(t.map((x, i) => ({ o: `o${i}`, t: x })), bare(T))
test('이름 끝 글자를 조사로 잘라내지 않는다', () => { assert.deepEqual(new Set(say(T.slice(0, 3))), new Set(['이란', '공습', '하메네이'])); assert.deepEqual(say(['김정은 참배', '김정은 새해 참배']), ['김정은', '참배']) })
test('움직임을 나타내는 말과 숫자는 뺀다', () => assert.deepEqual(say(['공장 화재 막대한 피해 발생한 17분', '공장 화재 막대한 피해 발생한 17분']), ['공장', '화재', '피해']))
