import {
  ALL_FORMATS, AudioSample, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, StreamTarget,
  VideoSample, Quality, QUALITY_LOW, QUALITY_HIGH, type ConversionAudioOptions,
} from 'mediabunny'
import {
  active, obscure, applyGrade, matrix, drawCaptions, seenAt, limited,
  onScreenAt, pictureLevel, placed, writeTo, linedUp, automatic, cadence, framing, type View,
} from 'seamcut/editor'
import { Stack, type Inset } from './inset.ts'
import { CannotCut, join, type Background, type Clip, type CutOptions } from 'seamcut'

/** Resample first, then play those samples at 48 kHz. Pitch follows speed just as in the preview. */
function sound(speed: number): ConversionAudioOptions {
  if (speed === 1) return { codec: 'aac' }
  const rate = 48000
  return {
    codec: 'aac', sampleRate: rate / speed, processedSampleRate: rate,
    process(sample) {
      const { numberOfChannels, numberOfFrames, timestamp } = sample
      const data = new Float32Array(numberOfFrames * numberOfChannels)
      sample.copyTo(data, { planeIndex: 0, format: 'f32' })
      return new AudioSample({ data, format: 'f32', numberOfChannels, sampleRate: rate, timestamp: timestamp / speed })
    },
  }
}

/** WebKit can ignore the source rectangle of a VideoFrame. Move the whole image instead. */
function paint(frame: ReturnType<typeof framing>, { rotate, speed, grade, masks, output }: View, plan: ReturnType<typeof timeline>, stack: Stack, layers: readonly Inset[]) {
  const { width, height, crop, w, h } = frame
  const colors = matrix(grade)
  const captioned = plan.filter(part => part.captions?.length)
  const pen = new OffscreenCanvas(width, height).getContext('2d', { alpha: false, willReadFrequently: !!colors || !!masks?.length })!
  return async (sample: VideoSample) => {
    const time = sample.timestamp
    const timestamp = time / speed
    const duration = output?.fps ? 1 / output.fps : sample.duration / speed
    pen.save()
    pen.scale(width / crop.width, height / crop.height)
    pen.translate(w / 2 - crop.left, h / 2 - crop.top)
    pen.rotate(rotate * Math.PI / 180)
    sample.draw(pen, -sample.displayWidth / 2, -sample.displayHeight / 2)
    pen.restore()
    if (colors) {
      const pixels = pen.getImageData(0, 0, width, height)
      applyGrade(pixels.data, colors)
      pen.putImageData(pixels, 0, 0)
    }
    if (masks?.length) obscure(pen, masks, timestamp)
    if (layers.length) await stack.paint(pen, layers, timestamp)
    for (const part of onScreenAt(captioned, time)) {
      const local = time - part.at
      drawCaptions(pen, width, height, seenAt(part.captions, part.from + local), pictureLevel(part, local))
    }
    return new VideoSample(pen.canvas, { timestamp, duration })
  }
}

function timeline(clips: readonly Clip[], parts: readonly { at: number; from: number; to: number }[]) {
  if (clips.length !== parts.length) throw new CannotCut('nothing', 'A clip contains no frames.')
  return placed(limited(clips.map((clip, i) => {
    const previous = parts[i - 1]
    const blend = previous ? Math.max(0, previous.at + previous.to - previous.from - parts[i]!.at) : 0
    return { ...clip, ...parts[i]!, blend }
  })))
}

export async function render(
  clips: readonly Clip[], view: View, background: readonly Background[], layers: readonly Inset[], options: CutOptions, destination?: FileSystemFileHandle,
) {
  if (options.only) throw new CannotCut('encoder', 'The browser cannot reframe this video.')
  const tell = options.onProgress
  const base = await join(clips.map(clip => ({ ...clip, captions: [], subtitles: [] })), {
    scratch: options.scratch, onProgress: done => tell?.(done * 0.25),
  })
  const plan = timeline(clips, base.parts)
  const stack = new Stack()
  const input = new Input({ source: new BlobSource(base.file), formats: ALL_FORMATS })
  try {
    const video = (await input.getPrimaryVideoTrack())!
    const frame = framing(await video.getDisplayWidth(), await video.getDisplayHeight(), view)
    const target = destination ? new StreamTarget(await writeTo(destination), { chunked: true }) : new BufferTarget()
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target })
    const { quality, fps } = view.output ?? automatic
    const draw = paint(frame, view, plan, stack, layers)
    const { rate, stride } = cadence(fps, view.speed)
    let encoded = 0
    const conversion = await Conversion.init({
      input, output,
      video: {
        codec: 'avc', processedWidth: frame.width, processedHeight: frame.height,
        quality: quality === 'auto' ? undefined : quality === 'compact' ? QUALITY_LOW
          : quality === 'high' ? QUALITY_HIGH : new Quality({ bitrate: Number(quality) * 1_000_000 }),
        frameRate: rate,
        allowTransformationMetadata: false,
        process: sample => {
          if (rate && Math.round(sample.timestamp * rate) % stride !== 0) return null
          encoded++
          return draw(sample)
        },
      },
      audio: sound(view.speed),
    })
    if (!conversion.isValid || conversion.discardedTracks.length) {
      throw new CannotCut('encoder', 'Not all tracks can be converted.')
    }
    conversion.onProgress = done => tell?.(0.25 + done * 0.65)
    await conversion.execute()
    const made = target instanceof BufferTarget ? new Blob([target.buffer!], { type: 'video/mp4' }) : await destination!.getFile()
    const subtitles = linedUp(plan).map(({ from, to, text }) => ({ from: from / view.speed, to: to / view.speed, text }))
    const file = subtitles.length || background.length || active(view.audio)
      ? (await join([{ file: made, from: 0, to: Infinity, subtitles }], { background, audio: view.audio })).file
      : made
    tell?.(1)
    return { file, copied: 0, encoded }
  } finally {
    input.dispose()
    await stack.close()
  }
}
