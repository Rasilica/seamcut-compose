import { compose } from 'seamcut-compose'
import { byId, ko, range, start } from './common.js'

start(([{ file, duration }]) => {
  const selection = range(duration, Math.min(2, duration))
  return {
    audio: true,
    valid: () => selection.valid() && !!byId('title').value.trim(),
    invalid: ko ? '글자와 표시 구간을 확인하세요.' : 'Check the title and its time range.',
    make: onProgress => {
      const [from, to] = selection.times()
      const captions = [{ text: byId('title').value, from, to, place: 'middle', size: 'medium', backdrop: 'box' }]
      return compose([{ file, from: 0, to: duration, captions }], { view: { ratio: byId('ratio').value }, onProgress })
    },
  }
})
