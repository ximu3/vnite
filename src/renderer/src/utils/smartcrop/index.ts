import type { Crop } from 'smartcrop'
import type { CropSize } from './smartcrop.worker'
import { cropImage } from './worker-client'

const positionCache = new Map<string, string>()
let cropQueue: Promise<string | undefined> = Promise.resolve(undefined)

export async function getCropPosition(
  image: HTMLImageElement,
  { width, height }: CropSize,
  isStillNeeded?: () => boolean
): Promise<string | undefined> {
  const { src, currentSrc, naturalWidth, naturalHeight } = image
  const imageUrl = currentSrc || src
  const sourceSize = { width: naturalWidth, height: naturalHeight }
  const targetSize = { width, height }

  let position: string | undefined = 'center'
  if (shouldCrop(sourceSize, targetSize)) {
    // Temporary blob URLs and inline image data do not need reusable cache entries.
    const key =
      imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')
        ? undefined
        : JSON.stringify([imageUrl, width, height])
    position = getCachedPosition(key)

    if (position === undefined) {
      // Queue before creating bitmaps so callers can discard work that is no longer needed.
      const task = cropQueue.then(async () => {
        const cached = getCachedPosition(key)
        if (cached !== undefined) return cached
        if (image.src !== src || image.currentSrc !== currentSrc || isStillNeeded?.() === false)
          return

        const crop = await cropImage(image, targetSize)
        if (!crop) return

        const croppedPosition = toObjectPosition(crop, sourceSize)
        if (key !== undefined) positionCache.set(key, croppedPosition)
        return croppedPosition
      })

      cropQueue = task.catch(() => undefined)
      position = await task
    }
  }

  return position
}

function shouldCrop(image: CropSize, target: CropSize): boolean {
  if (target.width <= 0 || target.height <= 0) return false

  const imageRatio = image.width / image.height
  const targetRatio = target.width / target.height

  // Symmetric metric for aspect ratio difference:
  // - swapping imageRatio and targetRatio does not change the value
  // - transposing both the source image and the target also preserves the value
  const ratioDiff = Math.abs(Math.log(imageRatio / targetRatio))

  // Use smartcrop when the cropped portion exceeds roughly 22% relative to the visible area
  // Computed as: exp(ratioDiff) - 1
  return Number.isFinite(ratioDiff) && ratioDiff > 0.2
}

function toObjectPosition(crop: Crop, image: CropSize): string {
  // The meaning of objectPosition is: the point at (u%, v%) in the source image
  // aligns with the point at (u%, v%) in the display container.
  // Therefore, the following calculation is based on the equations:
  // crop.x + crop.width * u = image.width * u
  // crop.y + crop.height * v = image.height * v
  const widthDelta = image.width - crop.width
  const heightDelta = image.height - crop.height
  const u = widthDelta > 0 ? (crop.x / widthDelta) * 100 : 50
  const v = heightDelta > 0 ? (crop.y / heightDelta) * 100 : 50

  return `${u >= 0 && u <= 100 ? u : 50}% ${v >= 0 && v <= 100 ? v : 50}%`
}

function getCachedPosition(key: string | undefined): string | undefined {
  return key === undefined ? undefined : positionCache.get(key)
}
