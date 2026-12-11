import smartcrop, { type Crop } from 'smartcrop'

export interface CropSize {
  width: number
  height: number
}

export interface CropRequest extends CropSize {
  url: string
}

export type CropResponse = { crop: Crop } | { error: string }

self.onmessage = async ({ data }: MessageEvent<CropRequest>): Promise<void> => {
  const { url, width, height } = data
  let bitmap: ImageBitmap | undefined
  let response: CropResponse

  try {
    const source = await fetch(url)
    if (!source.ok) throw new Error(`Failed to fetch crop image: ${source.status}`)
    bitmap = await createImageBitmap(await source.blob())

    const options = {
      width,
      height,
      canvasFactory: (w: number, h: number) => new OffscreenCanvas(w, h)
    }
    const { topCrop } = await smartcrop.crop(bitmap, options)
    response = { crop: topCrop }
  } catch (error) {
    response = { error: error instanceof Error ? error.message : String(error) }
  } finally {
    bitmap?.close()
  }

  self.postMessage(response)
}
