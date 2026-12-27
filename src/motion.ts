import type { Inset } from './inset.ts'

export interface Pose {
  readonly scale: number
  readonly x: number
  readonly y: number
  readonly opacity: number
  readonly rotate: number
}

export interface Key extends Pose {
  readonly time: number
}

// Use source seconds so trimming a video skips the matching motion.
export const localTime = (layer: Inset, time: number) => time - layer.at + (layer.offset ?? 0)
export const sameTime = (a: number, b: number) => Math.abs(a - b) < 1e-6

export function checkMotion(layer: Omit<Inset, 'file'>): void {
  const { keys = [], rotate = 0 } = layer
  if (!Array.isArray(keys)) throw new RangeError('Invalid keyframes')
  checkPose({ ...layer, rotate })
  let previous = -1
  for (const key of keys) {
    if (!key || !Number.isFinite(key.time) || key.time < 0 || key.time <= previous || sameTime(previous, key.time))
      throw new RangeError('Invalid keyframe time')
    checkPose(key)
    previous = key.time
  }
}

function checkPose({ scale, x, y, opacity, rotate }: Pose): void {
  if (![scale, x, y, opacity, rotate].every(Number.isFinite) || Math.abs(rotate) > 360 ||
      scale < 1 || scale > 100 || [x, y, opacity].some(n => n < 0 || n > 100)) throw new RangeError('Invalid layer')
}

export function poseAt(layer: Inset, time: number): Pose {
  const { keys, scale, x, y, opacity, rotate = 0 } = layer
  if (!keys?.length) return { scale, x, y, opacity, rotate }
  const t = localTime(layer, time)
  const i = keys.findIndex(key => key.time >= t)
  const b = keys[i < 0 ? keys.length - 1 : i]!
  const a = i > 0 ? keys[i - 1]! : b
  const fraction = a === b || sameTime(t, b.time) ? 1 : sameTime(t, a.time) ? 0 : (t - a.time) / (b.time - a.time)
  const mix = (name: keyof Pose) => a[name] + (b[name] - a[name]) * fraction
  return { scale: mix('scale'), x: mix('x'), y: mix('y'), opacity: mix('opacity'), rotate: mix('rotate') }
}

export function setKey(layer: Inset, time: number, pose: Pose): Inset {
  const t = localTime(layer, time)
  const keys = layer.keys ?? []
  const existing = keys.find(key => sameTime(key.time, t))
  const key = { ...pose, time: existing?.time ?? t }
  return { ...layer, keys: [...keys.filter(k => k !== existing), key].sort((a, b) => a.time - b.time) }
}

export function removeKey(layer: Inset, time: number): Inset {
  const keys = layer.keys?.filter(key => !sameTime(key.time, localTime(layer, time)))
  return keys?.length ? { ...layer, keys } : { ...layer, ...poseAt(layer, time), keys: [] }
}
