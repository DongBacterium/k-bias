# K-BIAS

여러 언론사의 새 기사를 모아, 제목이 사실 위에 해석을 얼마나 얹었는지(프레이밍)를 %로 보여 주는 중립 뉴스입니다.

- 웹: https://dongbacterium.github.io/k-bias/
- 점수는 언론사 이름을 보지 않고 문장만으로 계산합니다. 보수·진보 딱지를 붙이지 않습니다.
- 제목과 원문 링크만 싣고 기사 본문은 싣지 않습니다.

## 구조

| 폴더 | 하는 일 |
| --- | --- |
| `src/engine` | 점수 엔진. 브라우저와 수집기가 같은 코드를 씁니다 |
| `collector` | 언론사 RSS 수집, 점수 계산, 같은 사건 묶기 |
| `research` | 채점 기준 데이터와 학습·평가 코드 |
| `.github/workflows` | 10분 간격 수집과 배포 |

## 실행

```sh
npm install
npm run dev                          # 화면
node collector/run.ts public/data    # 뉴스 수집 (설치 없이 실행 가능)
npm test
research/run.sh --save ../src/engine/model.json   # 점수 모델 다시 학습
```

## 쓴 자료

점수 엔진을 가르칠 때 [KLUE-RoBERTa](https://huggingface.co/klue/roberta-large)(KLUE 팀, CC BY-SA 4.0)를 이 저장소의 채점 자료로 추가 학습시켜 썼습니다.
