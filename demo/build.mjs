import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { generate } from './output.mjs'
import { notices } from './notices.mjs'

const name = JSON.parse(readFileSync('package.json', 'utf8')).name
const multiple = name === 'seamcut-timeline'
const titles = {
  seamcut: ['Trim a video', '영상 자르기'],
  'seamcut-timeline': ['Arrange clips', '영상 순서 편집'],
  'seamcut-compose': ['Add a title', '영상에 글자 넣기'],
}
const descriptions = {
  seamcut: ['Set the start and end in seconds. Only frames near a cut need encoding.', '시작과 끝을 초 단위로 정합니다. 자른 지점 부근만 다시 인코딩합니다.'],
  'seamcut-timeline': ['Split, drag to reorder, or click a piece to exclude or restore it.', '영상을 나누고 조각을 끌어 순서를 바꾸세요. 조각을 누르면 제외하거나 복원합니다.'],
  'seamcut-compose': ['Choose when the title appears. Changing the frame shape redraws the whole video.', '글자가 보일 시간을 정합니다. 화면 비율을 바꾸면 영상 전체를 다시 그립니다.'],
}

function html(ko) {
  const base = ko ? '../' : ''
  const label = titles[name][Number(ko)]
  const title = name === 'seamcut-compose'
  return `<!doctype html>
<html lang="${ko ? 'ko' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self'; media-src blob:; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'">
  <title>${label} · ${name}</title>
  <link rel="icon" href="${base}icon.svg">
  <link rel="stylesheet" href="${base}style.css">
  <script type="module" src="${base}app.js"></script>
</head>
<body>
  <header>
    <strong><img src="${base}icon.svg" width="28" height="28" alt="">${name}</strong>
    <a id="language" href="${ko ? '../' : 'ko/'}" lang="${ko ? 'en' : 'ko'}">${ko ? 'English' : '한국어'}</a>
  </header>
  <main>
    <h1>${label}</h1>
    <p>${descriptions[name][Number(ko)]}</p>
    <div class="pick">
      <label class="action">${ko ? '영상 열기' : (multiple ? 'Open videos' : 'Open video')}
        <input id="file" type="file" disabled accept=".mp4,.mov,.m4v,.mkv" ${multiple ? 'multiple' : ''}>
      </label>
      <span id="filename">MP4 · MOV · MKV</span>
    </div>
    <section id="workspace" hidden>
      <video id="preview" muted playsinline preload="metadata" aria-label="${ko ? '원본 영상 미리보기' : 'Source preview'}"></video>
      <div class="player">
        <button id="play">${ko ? '재생' : 'Play'}</button>
        <input id="seek" type="range" step="0.001" min="0" value="0" aria-label="${ko ? '원본 영상 위치' : 'Source position'}">
        <output id="time"></output>
      </div>
      <p class="quiet">${ko ? '원본을 무음으로 미리 봅니다. 저장한 영상에는 원래 소리가 포함됩니다.' : 'Muted source preview. The export keeps the original audio.'}</p>
      <div id="options">
        ${multiple ? '<seamcut-timeline></seamcut-timeline>' : `
          ${title ? `<label class="wide">${ko ? '글자' : 'Title'}<input id="title" maxlength="500" value="${ko ? '첫 장면' : 'Opening scene'}"></label>` : ''}
          <label>${ko ? '시작(초)' : 'Start (s)'}<input id="from" type="number" min="0" step="0.001" value="0"></label>
          <label>${ko ? '끝(초)' : 'End (s)'}<input id="to" type="number" min="0" step="0.001"></label>
          ${title ? `<label>${ko ? '화면 비율' : 'Aspect ratio'}<select id="ratio">
            <option value="original">${ko ? '원본' : 'Original'}</option><option value="square">1:1</option>
            <option value="portrait">9:16</option></select></label>` : ''}`}
      </div>
      <div class="actions">
        <button id="save" class="action" disabled>${ko ? '영상 만들기' : 'Export video'}</button>
        <progress id="progress" max="1" hidden aria-label="${ko ? '진행률' : 'Progress'}"></progress>
        <a id="download" hidden>${ko ? '결과 다운로드' : 'Download result'}</a>
      </div>
    </section>
    <p role="status" id="status"></p>
  </main>
  <footer><span>${ko ? '파일은 이 브라우저 안에서만 처리합니다.' : 'Your files stay in this browser.'}</span>
    <a href="${base}THIRD-PARTY.txt">${ko ? '라이선스 고지' : 'Third-party notices'}</a>
  </footer>
</body></html>`
}

await generate(process.argv[2] ?? 'site', name + ' page', async folder => {
  await build({
    entryPoints: { app: 'demo/main.js' }, bundle: true, splitting: true, target: 'es2022',
    minify: true, format: 'esm', outdir: folder,
  })
  mkdirSync(folder + '/ko')
  writeFileSync(folder + '/index.html', html(false))
  writeFileSync(folder + '/ko/index.html', html(true))
  for (const file of ['icon.svg', 'style.css']) copyFileSync('demo/' + file, folder + '/' + file)
  notices(folder)
})
