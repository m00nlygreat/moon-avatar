# Moon Avatar

문형 캐릭터의 SVG 애니메이션과 한국어 발화 기능을 독립적으로 관리한다. Node.js 24와 pnpm 11을 사용한다.

## 실행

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

표시 영역은 정사각형으로 잡는다. lookAt의 좌표는 브라우저 뷰포트 기준 픽셀이다. 음성 재생은 클릭 같은 사용자 동작에서 시작한다.

```js
import { Avatar } from "@m00n/avatar-core"
import { moon } from "@m00n/avatar-moon"

const avatar = new Avatar("#avatar", { character: moon })
avatar.configure({
  mouthSet: 1,
  hair: { bangs: 0.8, crown: 0.5 },
  body: { followPointer: true, bobbing: false, breathing: true }
})
avatar.setExpression("curious")
avatar.lookAt(300, 200)
avatar.blink()
document.querySelector("#play").onclick = () => avatar.speak("안녕하세요!")
// 화면을 제거할 때 avatar.destroy()를 호출한다.
```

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
  </>
}
```

표정은 natural, happy, curious, serious 중 선택한다. mouthSet은 0부터 3까지이고 기본값은 1이다. showPose는 0부터 8까지의 발음 모양을 고정한다. 기본 인사말에는 녹음 구간을 쓰고 직접 입력한 문장은 한글 자모와 브라우저 음성 경계로 시간을 추정한다. 브라우저 음성이 실패하면 무음으로 전환한다. 기기 TTS 대기열은 같은 창에서 공유하므로 동시에 여러 음성을 제어할 때는 주의한다.

캐릭터 패키지는 신뢰하는 코드만 사용한다. 추가 캐릭터는 현재 캐릭터의 눈·눈꺼풀·눈썹·입 식별자와 SVG 좌표 규칙을 따라야 한다. [기존 랜딩 그림](packages/character-moon/src/landing-art.ts)과 [발화용 그림](packages/character-moon/src/art.svg)은 원래의 시각 차이를 보존하므로 공통 외형을 수정할 때 양쪽을 확인한다.

## 배포

빌드하면 dist/core, dist/moon, dist/react가 생성된다. 각 폴더에서 npm pack을 실행하면 로컬 설치용 압축 패키지를 만든다. 일반 React 아바타는 세 패키지를 함께 설치한다. m00n.pro의 랜딩은 @m00n/avatar-react/landing만 가져오므로 React 패키지 배포본만 필요하다. 릴리스 전 세 패키지의 버전을 함께 올린다. npm 레지스트리 게시와 운영 배포는 별도로 진행한다.
