import { changed, checked, original, type View } from 'seamcut/editor'
import { join, type Clip, type CutOptions, type CutResult } from 'seamcut'
import { validate, type Inset } from './inset.ts'
import { render } from './render.ts'

export { inRange, source, Stack, validate, type Inset } from './inset.ts'
export { localTime, poseAt, removeKey, sameTime, setKey, type Key, type Pose } from './motion.ts'
export type { View }

export interface ComposeOptions extends Pick<CutOptions, 'only' | 'scratch' | 'onProgress' | 'background'> {
  readonly view?: Partial<View>
  readonly insets?: readonly Inset[]
  readonly renderScratch?: FileSystemFileHandle
}

export async function compose(
  clips: readonly Clip[], options: ComposeOptions = {},
): Promise<Pick<CutResult, 'file' | 'copied' | 'encoded'>> {
  const { view: settings, insets = [], background = [], renderScratch, ...cut } = options
  const view = checked({ ...original, ...settings })
  for (const layer of insets) {
    validate(layer)
    if (!(layer.file instanceof File)) throw new TypeError('Expected a layer file')
  }
  return changed(view) || insets.length
    ? render(clips, view, background, insets, cut, renderScratch)
    : join(clips, { ...cut, background, audio: view.audio })
}
