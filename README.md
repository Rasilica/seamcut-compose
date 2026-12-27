# seamcut-compose

[한국어](README.ko.md) · [Beta demo](https://rasilica.github.io/seamcut-compose/) · [Downloads](https://github.com/Rasilica/seamcut-compose/releases/tag/v0.1.0-beta.1)

Draw titles and transitions, mix sound and reframe a video in a browser. Install both packages.

```sh
npm install https://github.com/Rasilica/seamcut/releases/download/v0.1.0-beta.1/seamcut-0.1.0.tgz https://github.com/Rasilica/seamcut-compose/releases/download/v0.1.0-beta.1/seamcut-compose-0.1.0.tgz
```

```js
import { compose } from 'seamcut-compose'

const { file, copied, encoded } = await compose([
  { file: first, from: 1, to: 6, captions: [{ text: 'Opening', from: 2, to: 3 }] },
  { file: second, from: 0, to: 4, blend: 0.5 }
], { onProgress: fraction => console.log(fraction) })
```

Caption times use source seconds. A blend at the start of the second clip shortens the output by the overlap. Plain edits reuse compatible pictures around cuts and titles. A changed view such as `{ view: { ratio: 'square' } }`, a mask or an inset redraws the whole video into an H.264 MP4. In this case embedded chapters and original subtitle tracks are omitted. Background sound and inset timing use output seconds. Inset sound is ignored. `only: 'copy'` cannot be combined with drawing.

For an independent build run `npm install --no-save https://github.com/Rasilica/seamcut/releases/download/v0.1.0-beta.1/seamcut-0.1.0.tgz`, `npm run build` and `npm run page` from this source folder. Serve `site/` on localhost. The muted demo registers the optional AAC encoder if needed. Register it in your own app when changing sound in browsers without native AAC encoding. MIT.

Optional AAC encoder · [Mediabunny 1.66.8](https://github.com/Vanilagy/mediabunny/tree/v1.66.8/packages/aac-encoder) · [FFmpeg (LGPL 2.1+)](https://github.com/FFmpeg/FFmpeg/tree/60a2818f76dcd1fee3155b1791304af104a0fc1b)
