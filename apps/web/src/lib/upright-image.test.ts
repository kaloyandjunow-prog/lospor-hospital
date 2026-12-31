// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { croppedImageBase64 } from "./upright-image"

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const WHOLE = { x: 0, y: 0, width: 1, height: 1 }

function stubCanvas() {
  const createImageBitmap = vi.fn(async () => ({ width: 3000, height: 4000, close: vi.fn() }))
  vi.stubGlobal("createImageBitmap", createImageBitmap)
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as never)
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, done: BlobCallback) {
    done(new Blob(["upright"], { type: "image/jpeg" }))
  })
  return { createImageBitmap, drawImage }
}

describe("croppedImageBase64", () => {
  it("decodes with the photo's own orientation, scales to 3000 px and sends JPEG", async () => {
    const { createImageBitmap, drawImage } = stubCanvas()
    const photo = new File(["sideways"], "photo.jpg", { type: "image/jpeg" })

    const sent = await croppedImageBase64(photo, WHOLE)

    expect(createImageBitmap).toHaveBeenCalledWith(photo, { imageOrientation: "from-image" })
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 3000, 4000, 0, 0, 2250, 3000)
    expect(sent).toEqual({ imageBase64: btoa("upright"), mimeType: "image/jpeg" })
  })

  it("draws only what is inside the frame", async () => {
    const { drawImage } = stubCanvas()
    await croppedImageBase64(new File(["x"], "photo.jpg"), { x: 0.1, y: 0.5, width: 0.5, height: 0.25 })
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 300, 2000, 1500, 1000, 0, 0, 1500, 1000)
  })

  it("refuses rather than send the whole file when the browser cannot decode it", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => { throw new Error("unsupported") }))
    await expect(croppedImageBase64(new File(["heic"], "scan.heic"), WHOLE)).rejects.toThrow()
  })
})
