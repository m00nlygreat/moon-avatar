# Moon Avatar

Moon Avatar는 웹에서 문형 캐릭터의 입 모양, 표정과 상반신 움직임을 제어하는 SVG 아바타 라이브러리다. 음성 합성은 선택 사항이다.

| 원하는 동작 | 사용법 |
| --- | --- |
| 아래에서 등장하기 | `avatar.enter()` |
| 아래로 퇴장하기 | `avatar.exit()` |
| 놀란 표정으로 0.3초 유지하기 | `avatar.surprise()` |
| 약하게 놀란 표정으로 0.3초 유지하기 | `avatar.surprise(0.3, 0.5)` |
| 놀란 표정으로 1초 유지하기 | `avatar.surprise(1)` |
| 어깨 한 번 으쓱하기 | `avatar.shrug()` |
| 어깨를 올린 채 1.5초 유지하기 | `avatar.shrug(1.5)` |
| 대사 없이 3초 동안 말하기 | `avatar.talk(3000)` |
| 지정한 두 구간에서만 말하기 | `avatar.talk([[0, 1200], [1800, 3000]])` |
| 대사에 맞춰 입만 움직이기 | `avatar.speak("안녕하세요!", { voice: "silent" })` |
| 음성과 함께 말하기 | `speechProvider` 또는 `clip`을 설정하고 `avatar.speak("안녕하세요!")` 호출 |
| 재생 중단 | `avatar.stop()` |

`avatar.enter()`는 아래에서 0.42초 동안 올라와 살짝 내려앉는다. 이미 보이는 상태에서 호출하면 등장을 다시 재생한다. `avatar.exit()`는 0.28초 동안 아래로 내려간 뒤 다음 등장까지 숨는다. 이동 중 반대 동작을 호출하면 현재 위치에서 이어진다. 무대에 `overflow: hidden`을 적용하면 아래 경계에서 잘린다. 시스템의 모션 감소 설정이 켜져 있으면 즉시 표시하거나 숨긴다.

`avatar.surprise(holdSeconds, intensity)`는 눈을 크게 뜨고 입을 쉼표 모양으로 작게 벌렸다가 키우며 머리와 어깨를 살짝 올린다. 강도는 0.5부터 1까지 지정한다. 0.5에서는 눈꺼풀이 일부 보이고, 기본값 1에서는 완전히 올라간다. 올라가는 0.12초와 돌아오는 0.26초를 제외한 유지 시간은 기본 0.3초다. 0을 주면 곧바로 돌아온다. 말하는 중에는 음성을 계속 재생하고 동작이 끝나면 현재 발음에 맞춰 입을 움직인다. 시스템의 모션 감소 설정이 켜져 있으면 동작을 생략한다.

말하는 중에도 `avatar.shrug(holdSeconds)`를 호출할 수 있다. 어깨를 올리는 0.23초와 내리는 0.43초를 제외한 유지 시간을 초 단위로 지정한다. 기본값은 0.5초이며, 0이면 올라간 직후 내려온다. 다시 호출하면 현재 높이에서 이어진다. 시스템의 모션 감소 설정이 켜져 있으면 동작을 생략한다.

## 실행

Node.js 24와 pnpm 11을 사용한다. 저장소 루트에서 의존성을 설치하고 `pnpm dev`로 플레이그라운드를 연다. 기본 인사말은 녹음으로 재생된다. 다른 대사를 입력하면 브라우저 음성 합성을 사용하고, 목소리에서 **무음**을 선택하면 입만 움직인다.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm test
pnpm test:browser
```

브라우저 테스트는 빌드 후 실행한다. Playwright의 Chromium이 없으면 CHROME_PATH에 Chromium 실행 파일 경로를 지정한다. [플레이그라운드 빌드](apps/playground/dist/index.html)는 배경과 기본 음성까지 포함한 단일 HTML이다.

## 구성

| 위치 | 역할 |
| --- | --- |
| [core](packages/core/src/index.ts) | 인스턴스, 발음 분석, 음성 재생, 상반신과 표정 제어 |
| [character-moon](packages/character-moon/src/index.ts) | SVG, 네 가지 입 모양 세트와 머리카락 움직임 |
| [react](packages/react/src/index.tsx) | React 19 컴포넌트와 마운트 정리 |
| [landing](packages/react/src/landing.tsx) | 기존 랜딩의 서버 렌더링, 커서·모바일 기울기, 배경 시차를 보존하는 전용 진입점 |
| [playground](apps/playground/src/main.tsx) | 대사, 표정, 발음, 머리카락과 상반신 동작 조정 |
| [배포 스크립트](scripts/distribute.mjs) | 패키지별 ESM과 타입 선언 생성 |

## JavaScript

다른 프로젝트에 설치하려면 [배포](#배포) 절에 따라 만든 core와 moon 패키지를 사용한다. React 19에서는 react 패키지도 설치한다.

```html
<div id="avatar" style="width: 300px; aspect-ratio: 1"></div>
<button id="play">말하기</button>
```

표시 영역은 정사각형으로 잡는다. lookAt의 좌표는 브라우저 뷰포트 기준 픽셀이다. 음성 재생은 클릭 같은 사용자 동작에서 시작한다.

```js
import { Avatar } from "@m00n/avatar-core"
import { moon } from "@m00n/avatar-moon"

const avatar = new Avatar("#avatar", { character: moon })
avatar.configure({
  mouthSet: 1,
  hair: { bangs: 0.8, crown: 0.5 },
  body: { followPointer: true, bobbing: true, eyebrows: true, breathing: true }
})
avatar.setExpression("curious")
avatar.lookAt(300, 200)
avatar.blink()
document.querySelector("#play").onclick = () => avatar.speak("안녕하세요!")
// 화면을 제거할 때 avatar.destroy()를 호출한다.
```

## 대사 없이 말하기

시간은 호출 시점부터 밀리초 단위로 센다. 다음 두 호출은 각각 독립적인 예시다.

```js
avatar.talk(3000) // 3초 동안 말하는 동작
avatar.talk([[0, 1200], [1800, 3000]]) // 중간에 600ms 쉬기
```

구간은 시작과 끝을 한 쌍으로 지정한다. 시작은 0 이상이고 끝은 시작보다 커야 한다. 구간은 시간순으로 겹치지 않게 넣는다. 구간 사이와 종료 후에는 기본 입 모양으로 돌아간다. 음성 합성이나 녹음 재생은 호출하지 않는다. 새 talk 또는 speak 호출은 이전 재생을 대체한다. 중간에 멈출 때는 `avatar.stop()`을 쓴다. 플레이그라운드에서는 대사를 지우면 재생 시간 슬라이더가 나온다.

## 음성 합성 선택

기본적으로 `speak(text)`는 소리 없이 대사에 맞춰 입을 움직인다. 기존 브라우저 음성 합성을 사용하려면 생성할 때 제공자를 지정한다.

```js
import { Avatar, browserSpeechProvider } from "@m00n/avatar-core"
import { moon } from "@m00n/avatar-moon"

const speaker = new Avatar("#avatar", {
  character: moon,
  speechProvider: browserSpeechProvider,
})
document.querySelector("#play").onclick = () =>
  speaker.speak("반갑습니다!", { speed: 1.1 })
```

React에서는 `<Avatar character={moon} speechProvider={browserSpeechProvider} />`로 지정한다. 제공자 객체는 렌더링마다 새로 만들지 않는다. 기본 목소리(`auto`)에서 대사가 등록된 `clip.text`와 일치하면 녹음을 우선한다. `voice: "silent"`로 한 번만 녹음과 합성을 모두 끌 수 있다.

`speed`의 기본값은 1이고 범위는 0.5~1.6이다. 브라우저에서 특정 목소리를 쓰려면 `speechSynthesis.getVoices()`에서 선택한 음성의 `voiceURI`를 `voice`로 전달한다.

### 녹음 파일 사용

아래 예시는 90~1000ms 구간에 인사말이 녹음된 파일을 사용한다. 각 구간은 `[대사, 시작ms, 종료ms, 강조]` 순서다. 강조 값은 0이 기본, 1이 신나는 표정, 2가 궁금한 표정이다. 구간을 생략하면 대사로 발음 시간을 추정한다.

```js
const clip = {
  src: "/intro.wav",
  text: "안녕하세요!",
  segments: [["안녕하세요", 90, 1000, 1]],
}
const speaker = new Avatar("#avatar", { character: moon, clip })
document.querySelector("#play").onclick = () => speaker.speak(clip.text)
```

### OS 또는 외부 API 연결

코어의 `SpeechProvider`를 구현하고 `new Avatar("#avatar", { character: moon, speechProvider: provider })`로 전달한다. 제공자가 음성 생성과 재생을 담당한다.

- `speak(request)`는 `text`, `speed`, `voice`를 받고 동기 또는 비동기로 실행할 수 있다.
- 실제 재생 시작 시 `request.onStart()`, 끝날 때 `request.onEnd()`를 호출한다. Promise 완료만으로 재생 종료를 알리지는 않는다.
- 단어 위치를 알 수 있으면 `request.onBoundary(charIndex)`에 request.text의 UTF-16 시작 인덱스를 전달한다.
- `request.signal`이 취소되면 요청과 재생을 중단한다. 오류는 `request.onError(error)` 또는 예외로 전달한다. 오류가 나거나 `startTimeoutMs`(기본 4000ms) 안에 시작하지 않으면 무음으로 전환한다.

## React

```tsx
import { useRef } from "react"
import type { Avatar as Engine } from "@m00n/avatar-core"
import { Avatar } from "@m00n/avatar-react"
import { moon } from "@m00n/avatar-moon"

export function Speaker() {
  const ref = useRef<Engine>(null)
  return <>
    <div style={{width: 300}}>
      <Avatar ref={ref} character={moon} expression="natural" />
    </div>
    <button onClick={() => ref.current?.speak("반갑습니다!")}>말하기</button>
    <button onClick={() => ref.current?.talk(3000)}>대사 없이 3초</button>
    <button onClick={() => ref.current?.stop()}>정지</button>
  </>
}
```

컴포넌트가 사라지면 엔진이 자동으로 정리된다. 재생 상태는 `onStatus(message, playing)`, 입 모양은 `onPose(pose)` 콜백으로 받을 수 있다.

## 표정과 입 모양

표정은 `natural`, `happy`, `curious`, `serious`, `thinking` 중 선택한다. 첫 답변을 기다릴 때 `avatar.setExpression("thinking")`을 호출하면 고개를 갸웃한 채 유지한다. 첫 답변이 보이거나 대기가 끝나면 `avatar.setExpression("happy")` 등으로 전환한다. 모션 감소 설정에서는 눈썹 표정만 바뀐다. `mouthSet`은 0부터 3까지이고 기본값은 1이다. `avatar.showPose(3)`은 재생을 멈추고 해당 입 모양을 고정한다. 0부터 8까지 지정할 수 있고 0은 기본 입 모양이다.

캐릭터 패키지는 신뢰하는 코드만 사용한다. 추가 캐릭터는 현재 캐릭터의 눈·눈꺼풀·눈썹·입 식별자와 SVG 좌표 규칙을 따라야 한다. [기존 랜딩 그림](packages/character-moon/src/landing-art.ts)과 [발화용 그림](packages/character-moon/src/art.svg)은 원래의 시각 차이를 보존하므로 공통 외형을 수정할 때 양쪽을 확인한다.

## 배포

빌드하면 dist/core, dist/moon, dist/react가 생성된다. 각 폴더에서 npm pack을 실행하면 로컬 설치용 압축 패키지를 만든다. 일반 React 아바타는 세 패키지를 함께 설치한다. m00n.pro의 랜딩은 @m00n/avatar-react/landing만 가져오므로 React 패키지 배포본만 필요하다. 릴리스 전 세 패키지의 버전을 함께 올린다. npm 레지스트리 게시와 운영 배포는 별도로 진행한다.
