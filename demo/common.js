import { canEncodeAudio } from 'mediabunny'
import { open } from 'seamcut'

export const byId = id => document.getElementById(id)
export const ko = document.documentElement.lang === 'ko'
const status = byId('status')
const file = byId('file')
const options = byId('options')
const progress = byId('progress')
const save = byId('save')
const link = byId('download')
const preview = byId('preview')
const seek = byId('seek')
const play = byId('play')
let showing
let task
let saving = false

function clearResult() {
  if (link.hasAttribute('href')) URL.revokeObjectURL(link.href)
  link.removeAttribute('href')
  link.hidden = true
  delete status.dataset.copied
  delete status.dataset.error
  status.textContent = ''
}

function error(message, reason) {
  status.dataset.error = 'true'
  status.textContent = message + (reason instanceof Error ? ' ' + reason.message : '')
}

function update() {
  if (saving) return
  clearResult()
  save.disabled = !task?.valid()
  if (task && save.disabled) error(task.invalid)
  else if (task?.copyOnly) status.textContent = ko
    ? '이 영상은 키프레임부터 복사합니다. 저장 구간이 짧아질 수 있습니다.'
    : 'Copying from a keyframe. The saved interval may be shorter.'
}

function show(source, time = 0) {
  preview.pause()
  if (source !== showing) {
    showing = source
    const old = preview.getAttribute('src')
    preview.src = URL.createObjectURL(source.file)
    if (old) setTimeout(() => URL.revokeObjectURL(old), 10000)
    seek.max = source.duration
    byId('filename').textContent = source.file.name
  }
  preview.currentTime = time
  clock()
}

function clock() {
  if (!showing) return
  seek.value = preview.currentTime
  byId('time').textContent = preview.currentTime.toFixed(2) + ' / ' + showing.duration.toFixed(2) + ' s'
}

preview.ontimeupdate = clock
preview.onplay = () => { play.textContent = ko ? '일시 정지' : 'Pause' }
preview.onpause = () => { play.textContent = ko ? '재생' : 'Play' }
play.onclick = () => {
  if (!preview.paused) return preview.pause()
  preview.muted = true
  preview.play().catch(reason => error(ko ? '미리보기를 재생할 수 없습니다.' : 'Could not play the preview.', reason))
}
seek.oninput = () => { preview.currentTime = seek.valueAsNumber }
options.oninput = options.onchange = event => {
  if (event.composedPath()[0] === event.target) update()
}

export function range(duration, end = duration) {
  const from = byId('from')
  const to = byId('to')
  from.max = to.max = String(duration)
  from.value = 0
  to.value = end
  const valid = () => from.valueAsNumber >= 0 && to.valueAsNumber > from.valueAsNumber && to.valueAsNumber <= duration
  for (const input of [from, to]) input.onchange = () => {
    if (valid()) show(showing, input.valueAsNumber)
  }
  return {
    valid, invalid: ko ? '영상 길이 안에서 시작보다 긴 끝 시각을 설정하세요.' : 'Choose an end after the start, within this video.',
    times: () => [from.valueAsNumber, to.valueAsNumber],
  }
}

async function metadata(source, canEncode) {
  const opened = await open(source)
  try {
    const duration = await opened.video.computeDuration()
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid duration')
    const copyOnly = canEncode && (!globalThis.VideoEncoder || !await canEncode(opened))
    return { file: source, name: source.name, duration, copyOnly }
  } finally { opened.input.dispose() }
}

export function start(setup, canEncode) {
  file.onchange = async () => {
    const files = Array.from(file.files)
    file.value = ''
    if (!files.length) return
    preview.pause()
    file.disabled = save.disabled = options.inert = true
    clearResult()
    status.textContent = ko ? '영상 확인 중…' : 'Opening…'
    try {
      const sources = []
      for (const item of files) sources.push(await metadata(item, canEncode))
      task = setup(sources, show)
      byId('workspace').hidden = false
      show(sources[0])
      update()
    } catch (reason) {
      save.disabled = !task?.valid()
      error(ko ? '영상을 열 수 없습니다.' : 'Could not open the video.', reason)
    } finally { file.disabled = options.inert = false }
  }
  file.disabled = false
}

save.onclick = async () => {
  if (saving || !task?.valid()) return
  preview.pause()
  clearResult()
  saving = file.disabled = save.disabled = options.inert = true
  progress.hidden = false
  progress.value = 0
  status.textContent = ko ? '영상 만드는 중…' : 'Exporting…'
  try {
    if (task.audio && !await canEncodeAudio('aac')) {
      const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
      registerAacEncoder()
    }
    const { file: made, copied, encoded, parts } = await task.make(done => { progress.value = done })
    const extension = made.type.includes('matroska') ? 'mkv' : made.type.includes('quicktime') ? 'mov' : 'mp4'
    link.href = URL.createObjectURL(made)
    link.download = 'seamcut.' + extension
    link.hidden = false
    status.dataset.copied = String(copied)
    status.textContent = ko ? `원본 ${copied}프레임 복사, ${encoded}프레임 재인코딩` : `${copied} frames copied, ${encoded} encoded`
    if (task.copyOnly) {
      const { from, to } = parts[0]
      status.textContent += (ko ? ' · 저장 구간 ' : ' · Saved interval ') + from.toFixed(3) + ' – ' + to.toFixed(3) + ' s'
    }
  } catch (reason) {
    error(ko ? '영상을 만들 수 없습니다.' : 'Export failed.', reason)
  } finally {
    progress.hidden = true
    saving = file.disabled = save.disabled = options.inert = false
  }
}
