# K-BIAS

여러 언론사의 새 기사를 모아, 제목이 사실 위에 해석을 얼마나 얹었는지(프레이밍)와 정치 제목이 좌우 어느 쪽에 유리하게 읽히는지를 %로 보여 주는 중립 뉴스입니다.

- 웹: https://dongbacterium.github.io/k-bias/
- 점수는 언론사 이름을 보지 않고 제목만으로 계산합니다.
- 좌편향·우편향은 국내 정치 제목만 잽니다. 두 진영의 이름을 맞바꾸면 크기는 같고 방향만 바뀌도록 만들었고, `tests/lean.test.ts`가 매번 확인합니다.
- 채점 기준은 사람 전문가가 아니라 AI가 제목을 읽고 정한 것입니다. 기준이 된 제목과 점수는 `research`에 모두 공개합니다.
- 안드로이드 앱은 여러 곳이 함께 낸 속보를 프레이밍 %와 좌우 갈림까지 적어 알려 줍니다. 서버 없이 기기가 15분마다 작은 파일(`data/alert.json`)을 읽습니다.
- 인물이나 사건을 찾으면 그 낱말이 든 제목 전체의 프레이밍과 좌·중간·우 개수를 함께 보여 줍니다. 여러 곳이 다뤘는데 제목이 거의 다 한쪽으로만 읽히는 이슈는 따로 모읍니다.
- 내가 눌러 본 제목이 한쪽으로 몰렸는지 알려 줍니다. 본 기록은 기기에만 7일 동안 남습니다.
- 제목과 원문 링크만 싣고 기사 본문은 싣지 않습니다.

## 구조

| 폴더 | 하는 일 |
| --- | --- |
| `src/engine` | 점수 엔진. 브라우저와 수집기가 같은 코드를 씁니다 |
| `collector` | 언론사 RSS 수집, 큰 언어 모델 채점, 같은 사건 묶기 |
| `research` | 채점 기준 데이터와 학습·평가 코드 |
| `.github/workflows` | 7분 간격 수집과 배포. 한 번 끝나면 다음 실행을 스스로 부릅니다 |

## 실행

```sh
npm install
npm run dev                          # 화면
node collector/run.ts public/data    # 뉴스 수집 (설치 없이 실행 가능)
npm test
research/run.sh --save ../src/engine/model.json        # 프레이밍 모델 다시 학습
research/lean.sh --save ../src/engine/lean_model.json  # 좌우 모델 다시 학습
```

## 쓴 자료

점수 엔진을 가르칠 때 [KLUE-RoBERTa](https://huggingface.co/klue/roberta-large)(KLUE 팀, CC BY-SA 4.0)를 이 저장소의 채점 자료로 추가 학습시켜 썼습니다.
