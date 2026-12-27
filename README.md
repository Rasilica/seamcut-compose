<h1 align="center">seamcut-compose</h1>
<p align="center">Add titles, transitions and audio to browser video exports.</p>
<p align="center">
  <img alt="release v0.1.0-beta.1" src="https://img.shields.io/badge/release-v0.1.0--beta.1-087f70?style=flat-square">
  <img alt="license MIT" src="https://img.shields.io/badge/license-MIT-526378?style=flat-square">
  <img alt="language TypeScript" src="https://img.shields.io/badge/language-TypeScript-3568a5?style=flat-square">
  <img alt="target Browser" src="https://img.shields.io/badge/target-Browser-7857a2?style=flat-square">
</p>
<p align="center">
  <a href="https://rasilica.github.io/seamcut-compose/"><img src="docs/demo.png" width="540" alt="seamcut-compose · Add titles, transitions and audio to browser video exports."></a>
</p>
<p align="center">
  <strong><a href="https://rasilica.github.io/seamcut-compose/">Try the demo</a></strong> ·
  <a href="https://github.com/Rasilica/seamcut-compose/releases/tag/v0.1.0-beta.1">Downloads</a> ·
  <a href="README.ko.md">한국어</a>
</p>

For developers exporting a sequence of clips as one MP4.

```sh
npm install https://github.com/Rasilica/seamcut/releases/download/v0.1.0-beta.1/seamcut-0.1.0.tgz \
  https://github.com/Rasilica/seamcut-compose/releases/download/v0.1.0-beta.1/seamcut-compose-0.1.0.tgz
```

## Usage

```js
import { compose } from 'seamcut-compose'

const { file, copied, encoded } = await compose([
  { file: first, from: 1, to: 6, captions: [{ text: 'Opening', from: 2, to: 3 }] },
  { file: second, from: 0, to: 4, blend: 0.5 }
], { onProgress: fraction => console.log(fraction) })
```

## Features and limits

Caption times use source seconds. A blend at the start of the second clip shortens the output by the overlap. Plain edits reuse compatible pictures around cuts and titles. A changed view such as `{ view: { ratio: 'square' } }`, a mask or an inset redraws the whole video into an H.264 MP4. In this case embedded chapters and original subtitle tracks are omitted. Background sound and inset timing use output seconds. Inset sound is ignored. `only: 'copy'` cannot be combined with drawing.

## Structure

[`src/compose.ts`](src/compose.ts) · [`demo/`](demo/)

For an independent build run `npm install --no-save https://github.com/Rasilica/seamcut/releases/download/v0.1.0-beta.1/seamcut-0.1.0.tgz`, `npm run build` and `npm run page` from this source folder. Serve `site/` on localhost. The muted demo registers the optional AAC encoder if needed. Register it in your own app when changing sound in browsers without native AAC encoding.

## License

[MIT](LICENSE) · [Third-party notices](https://rasilica.github.io/seamcut-compose/THIRD-PARTY.txt)

Demo footage · [Tears of Steel](https://mango.blender.org/) © Blender Foundation · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

Optional AAC encoder · [Mediabunny 1.66.8](https://github.com/Vanilagy/mediabunny/tree/v1.66.8/packages/aac-encoder) · [FFmpeg (LGPL 2.1+)](https://github.com/FFmpeg/FFmpeg/tree/60a2818f76dcd1fee3155b1791304af104a0fc1b)
