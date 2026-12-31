import { cropPixels, type CropFrame } from "./crop-frame"
import { fileToBase64 } from "./file-to-base64"

/** The longest side sent: enough for small print, well under the 10 MB limit. */
const MAX_SIDE = 3000

/**
 * The framed part of a photo as upright JPEG pixels, ready for an AI scan (10.4.1; cropped here since 10.23.0).
 *
 * A phone stores a portrait photo with its pixels sideways and an EXIF tag that
 * says how to turn it. The AI provider ignores the tag, so a lab report arrived
 * at 90 degrees and its values were paired with the wrong rows (2026-11-14:
 * WBC 19 for 34.57, MCV 74 for 89). The browser applies the tag when it decodes
 * (`imageOrientation: "from-image"`); drawing that into a canvas and encoding
 * it again gives pixels that are upright with no tag. Re-encoding also drops
 * the rest of the EXIF block, the location the phone recorded included.
 *
 * Throws when the browser cannot decode the photo. The file is never sent as it
 * is instead: what lies outside the frame is what the clinician left out.
 */
export async function croppedImageBase64(file: Blob, frame: CropFrame): Promise<{ imageBase64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  try {
    const cut = cropPixels(frame, bitmap.width, bitmap.height, MAX_SIDE)
    const canvas = document.createElement("canvas")
    canvas.width = cut.outWidth
    canvas.height = cut.outHeight
    const context = canvas.getContext("2d")
    if (!context) throw new Error("no 2d context")
    context.drawImage(bitmap, cut.x, cut.y, cut.width, cut.height, 0, 0, cut.outWidth, cut.outHeight)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9))
    if (!blob) throw new Error("encode failed")
    return { imageBase64: await fileToBase64(blob as File), mimeType: "image/jpeg" }
  } finally {
    bitmap.close?.()
  }
}
