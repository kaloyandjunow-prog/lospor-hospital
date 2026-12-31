// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enMessages from "../../messages/en.json"

vi.mock("@/lib/deployment-capabilities", () => {
  const on = { enabled: true, reason: "ENABLED" }
  return {
    capabilityMessageKey: () => "deploymentCapabilities.externalAiDisabled",
    useClinicalAiCapabilities: () => ({ clinicalAdvice: on, labImageExtraction: on, monitorOcr: on }),
  }
})
const crop = vi.hoisted(() => vi.fn())
vi.mock("@/lib/upright-image", () => ({ croppedImageBase64: crop }))

import { LabResults } from "./LabResults"
import { START_FRAME } from "@/lib/crop-frame"

const fetchMock = vi.fn()
const photo = new File(["photo"], "labs.jpg", { type: "image/jpeg" })
const ROWS = { results: [{ test: "Creatinine", value: "84", unit: "µmol/L", sourceValue: "84", sourceUnit: "µmol/L", conversionStatus: "already-canonical", confident: true }] }
const answer = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body })

beforeEach(() => {
  fetchMock.mockReset()
  crop.mockReset().mockResolvedValue({ imageBase64: "cut", mimeType: "image/jpeg" })
  vi.stubGlobal("fetch", fetchMock)
  URL.createObjectURL = vi.fn(() => "blob:photo")
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.unstubAllGlobals())

function openPhoto(input = 0) {
  const view = render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <LabResults value={[]} onChange={() => undefined} aiOptIn caseId="case-1" />
    </NextIntlClientProvider>,
  )
  fireEvent.change(view.container.querySelectorAll('input[type="file"]')[input], { target: { files: [photo] } })
  fireEvent.load(document.querySelector('img[src="blob:photo"]')!)
}

describe("framing a lab photo before it is sent", () => {
  it("sends nothing until Send, and then only the framed part", async () => {
    fetchMock.mockResolvedValue(answer(200, ROWS))
    openPhoto()
    expect(screen.getByText("Frame the results")).toBeTruthy()
    expect(crop).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()

    const surface = screen.getByTestId("lab-crop-surface")
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400 }) as DOMRect
    fireEvent.pointerDown(surface, { clientX: 200, clientY: START_FRAME.y * 400 })
    fireEvent.pointerMove(surface, { clientX: 200, clientY: START_FRAME.y * 400 + 80 })
    fireEvent.pointerUp(surface)
    fireEvent.click(screen.getByRole("button", { name: "Send" }))

    await waitFor(() => expect(screen.queryByText("Frame the results")).toBeNull())
    const [sentPhoto, frame] = crop.mock.calls[0]
    expect(sentPhoto).toBe(photo)
    expect(frame.y).toBeCloseTo(START_FRAME.y + 0.2)
    expect(frame.height).toBeCloseTo(START_FRAME.height - 0.2)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ imageBase64: "cut", mimeType: "image/jpeg" })
    expect(screen.getByText(/1 result found/)).toBeTruthy()
  })

  it("keeps the photo open with the reason when the scan fails, so it can be framed tighter", async () => {
    fetchMock.mockResolvedValue(answer(504, { error: "timeout" }))
    openPhoto()
    fireEvent.click(screen.getByRole("button", { name: "Send" }))
    expect((await screen.findByRole("alert")).textContent).toContain("Reading took too long")
    expect(screen.getByRole("button", { name: "Send" }).hasAttribute("disabled")).toBe(false)
  })

  it("sends nothing when the browser cannot cut the photo", async () => {
    crop.mockRejectedValue(new Error("unsupported"))
    openPhoto()
    fireEvent.click(screen.getByRole("button", { name: "Send" }))
    expect((await screen.findByRole("alert")).textContent).toContain("cannot be read")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("drops an answer that arrives after the photo was closed", async () => {
    let finish: (value: unknown) => void = () => {}
    fetchMock.mockReturnValue(new Promise(resolve => { finish = resolve }))
    openPhoto()
    fireEvent.click(screen.getByRole("button", { name: "Send" }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    fireEvent.click(screen.getByRole("button", { name: "Close" }))
    await act(async () => { finish(answer(200, ROWS)) })
    expect(screen.queryByText("Frame the results")).toBeNull()
    expect(screen.queryByText(/1 result found/)).toBeNull()
  })

  it("offers to retake a camera photo and to choose another from the gallery", () => {
    openPhoto(1)
    expect(screen.getByRole("button", { name: "Retake" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Another photo" })).toBeNull()
  })
})
