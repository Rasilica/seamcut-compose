# seamcut-compose

[English](README.md) · [베타 데모](https://rasilica.github.io/seamcut-compose/ko/) · [다운로드](https://github.com/Rasilica/seamcut-compose/releases/tag/v0.1.0-beta.1)

브라우저에서 자막과 화면 전환을 합성하고 배경음과 화면 비율을 조정합니다. 두 압축 파일을 함께 설치하세요.

```sh
npm install https://github.com/Rasilica/seamcut/releases/download/v0.1.0-beta.1/seamcut-0.1.0.tgz https://github.com/Rasilica/seamcut-compose/releases/download/v0.1.0-beta.1/seamcut-compose-0.1.0.tgz
```

```js
import { compose } from 'seamcut-compose'

const { file, copied, encoded } = await compose([
  { file: first, from: 1, to: 6, captions: [{ text: '첫 장면', from: 2, to: 3 }] },
  { file: second, from: 0, to: 4, blend: 0.5 }
], { onProgress: fraction => console.log(fraction) })
```

자막 시각은 원본 영상의 초 단위 시각입니다. 두 번째 조각 앞에 전환을 넣으면 겹친 시간만큼 짧아집니다. 기본 편집은 호환되는 원본 화면을 복사하고 접합부와 글자를 그릴 구간만 다시 인코딩합니다. `{ view: { ratio: 'square' } }` 같은 화면 변형이나 모자이크·레이어를 추가하면 전체를 H.264 MP4로 다시 그립니다. 이때 원본에 내장된 자막과 챕터는 제외합니다. 배경음과 레이어 시각은 완성본 기준이며 영상 레이어의 음성은 제외합니다. 화면을 다시 그리는 설정에는 `only: 'copy'`를 사용할 수 없습니다.

독립 소스 폴더에서 `npm install --no-save https://github.com/Rasilica/seamcut/releases/download/v0.1.0-beta.1/seamcut-0.1.0.tgz`, `npm run build`, `npm run page`를 실행하고 `site/`를 localhost로 여세요. 무음 예제는 필요한 경우 AAC 인코더를 등록합니다. 자체 앱에서도 AAC 인코딩을 지원하지 않는 브라우저에서 소리를 바꿀 때는 이 인코더를 등록하세요. MIT.

선택적 AAC 인코더 · [Mediabunny 1.66.8](https://github.com/Vanilagy/mediabunny/tree/v1.66.8/packages/aac-encoder) · [FFmpeg (LGPL 2.1+)](https://github.com/FFmpeg/FFmpeg/tree/60a2818f76dcd1fee3155b1791304af104a0fc1b)
