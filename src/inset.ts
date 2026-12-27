import { ALL_FORMATS, BlobSource, Input, VideoSampleSink, type VideoSample } from 'mediabunny'

import { keyPixels, type Chroma } from 'seamcut/editor'
import { checkMotion, localTime, poseAt, type Key, type Pose } from './motion.ts'

export interface Inset extends Omit<Pose, 'rotate'> {
  readonly chroma?: Chroma
  readonly rotate?: number
  readonly keys?: readonly Key[]
  readonly file: File
  readonly at: number
  readonly duration: number
  readonly offset?: number
}

export function validate<T extends Omit<Inset, 'file'>>(layer: T): T {
  const { at, duration, offset = 0 } = layer
  if (offset < 0 || ![at, duration, offset].every(Number.isFinite) || at < 0 || duration <= 0) throw new RangeError('Invalid layer')
  if (layer.chroma !== undefined && !['green', 'blue'].includes(layer.chroma)) throw new RangeError('Invalid chroma key')
  checkMotion(layer)
  return layer
}

export const inRange = (layer: Inset, time: number, length: number) =>
  time >= layer.at && time < layer.at + Math.min(layer.duration, length - (layer.offset ?? 0))

export const visible = (layer: Inset, time: number, length: number) =>
  inRange(layer, time, length) && poseAt(layer, time).opacity > 0

export function box(layer: Pick<Pose, 'scale' | 'x' | 'y'>, w: number, h: number, width: number, height: number): [number, number, number, number] {
  const factor = Math.min(w / width, h / height) * layer.scale / 100
  const dw = width * factor
  const dh = height * factor
  return [(w - dw) * layer.x / 100, (h - dh) * layer.y / 100, dw, dh]
}

type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function placement(pen: Pen, pose: Pose, width: number, height: number) {
  const rect = box(pose, pen.canvas.width, pen.canvas.height, width, height)
  if (pose.rotate) {
    const [x, y, w, h] = rect
    pen.translate(x + w / 2, y + h / 2)
    pen.rotate(pose.rotate * Math.PI / 180)
    return [-w / 2, -h / 2, w, h] as const
  }
  return rect
}

export interface Source {
  length: number
  draw(pen: Pen, layer: Pose, offset: number): Promise<void>
  close(): Promise<void>
}

/** A layer has no audio path, including during preview. */
export async function source(file: File): Promise<Source> {
  if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
    const image = await createImageBitmap(file)
    return {
      length: Infinity,
      async draw(pen, layer) {
        pen.drawImage(image, ...placement(pen, layer, image.width, image.height))
      },
      async close() { image.close() },
    }
  }
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track || !await track.canDecode()) throw new Error('Cannot decode layer')
    const sink = new VideoSampleSink(track)
    const start = await track.getFirstTimestamp()
    const length = await track.computeDuration() - start
    if (!Number.isFinite(length) || length <= 0) throw new Error('Empty layer')
    let frames = sink.samples(start)
    let current: VideoSample | undefined
    let next: VideoSample | undefined
    const release = async () => {
      current?.close()
      next?.close()
      current = next = undefined
      await frames.return()
    }
    return {
      length,
      async draw(pen, layer, offset) {
        const target = start + offset + 1e-6
        if (current && (target < current.timestamp || target > current.timestamp + 0.5) || !current && offset > 0) {
          await release()
          frames = sink.samples(target)
        }
        if (!current) {
          current = (await frames.next()).value || undefined
          if (!current) throw new Error('Missing layer frame')
          next = (await frames.next()).value || undefined
        }
        while (next && next.timestamp <= target) {
          current.close()
          current = next
          next = (await frames.next()).value || undefined
        }
        current.draw(pen, ...placement(pen, layer, current.displayWidth, current.displayHeight))
      },
      async close() {
        try { await release() } finally { input.dispose() }
      },
    }
  } catch (error) {
    input.dispose()
    throw error
  }
}

export class Stack {
  private buffer?: OffscreenCanvas

  private async keyed(pen: Pen, item: Source, pose: Pose, time: number, color: Chroma) {
    const { width, height } = pen.canvas
    const canvas = this.buffer ??= new OffscreenCanvas(width, height)
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
    const layer = canvas.getContext('2d', { willReadFrequently: true })!
    layer.clearRect(0, 0, width, height)
    layer.save()
    try { await item.draw(layer, pose, time) } finally { layer.restore() }
    const pixels = layer.getImageData(0, 0, width, height)
    keyPixels(pixels.data, color)
    layer.putImageData(pixels, 0, 0)
    pen.drawImage(canvas, 0, 0)
  }

  private sources: Source[] = []
  private layers: readonly Inset[] = []

  async paint(pen: Pen, layers: readonly Inset[], time: number): Promise<void> {
    if (layers !== this.layers) {
      layers.forEach(validate)
      if (layers.length !== this.layers.length || layers.some((layer, i) => layer.file !== this.layers[i]!.file)) {
        await this.close()
        for (const layer of layers) this.sources.push(await source(layer.file))
      }
      this.layers = layers
    }
    for (const [i, layer] of layers.entries()) {
      const item = this.sources[i]!
      if (!inRange(layer, time, item.length)) continue
      const pose = poseAt(layer, time)
      if (!pose.opacity) continue
      pen.save()
      pen.globalAlpha = pose.opacity / 100
      try {
        const at = localTime(layer, time)
        if (layer.chroma) await this.keyed(pen, item, pose, at, layer.chroma)
        else await item.draw(pen, pose, at)
      } finally { pen.restore() }
    }
  }

  async close(): Promise<void> {
    this.layers = []
    this.buffer = undefined
    await Promise.all(this.sources.splice(0).map(item => item.close()))
  }
}
