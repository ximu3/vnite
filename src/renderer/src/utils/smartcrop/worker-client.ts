import smartcrop, { type Crop } from 'smartcrop'
import type { CropRequest, CropResponse, CropSize } from './smartcrop.worker'

let worker: Worker | null | undefined

function getCropWorker(): Worker | null {
  if (worker !== undefined) return worker

  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    typeof createImageBitmap === 'undefined'
  ) {
    worker = null
    return null
  }

  try {
    worker = new Worker(new URL('./smartcrop.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    worker = null
  }
  return worker
}

async function requestCrop(cropWorker: Worker, request: CropRequest): Promise<Crop> {
  try {
    return await new Promise((resolve, reject) => {
      const handleWorkerFailure = (): void => {
        cropWorker.terminate()
        worker = null
        reject(new Error('Smartcrop worker failed'))
      }

      cropWorker.onmessage = ({ data }: MessageEvent<CropResponse>) => {
        if ('error' in data) {
          reject(new Error(data.error))
        } else {
          resolve(data.crop)
        }
      }
      cropWorker.onerror = handleWorkerFailure
      cropWorker.onmessageerror = handleWorkerFailure
      cropWorker.postMessage(request)
    })
  } finally {
    cropWorker.onmessage = null
    cropWorker.onerror = null
    cropWorker.onmessageerror = null
  }
}

export async function cropImage(
  image: HTMLImageElement,
  size: CropSize
): Promise<Crop | undefined> {
  const cropWorker = getCropWorker()
  if (cropWorker) {
    try {
      return await requestCrop(cropWorker, { ...size, url: image.currentSrc || image.src })
    } catch {
      // Fall back to the DOM canvas if the image or worker cannot be used offscreen.
    }
  }

  return (await smartcrop.crop(image, size)).topCrop
}
