// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enMessages from "../../messages/en.json"
import { CaseMeta } from "./CaseMeta"

function renderMeta() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <CaseMeta caseId="case-1" caseCode="AB-1234" canWrite />
    </NextIntlClientProvider>,
  )
}

function typeNote(value: string) {
  fireEvent.click(screen.getByRole("button", { name: /Notes/ }))
  fireEvent.change(screen.getByRole("textbox"), { target: { value } })
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("CaseMeta — a note that did not save says so", () => {
  it("shows no warning while saves succeed", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: true } as Response)))
    renderMeta()
    typeNote("line placed")
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("warns when the network fails, instead of leaving an unhandled rejection", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))))
    renderMeta()
    typeNote("line placed")
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    expect(screen.getByRole("alert").textContent).toBe(enMessages.case.notesNotSaved)
  })

  it("warns when the server refuses the edit, and clears the warning once a save succeeds", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 409 } as Response)
      .mockResolvedValueOnce({ ok: true } as Response)
    vi.stubGlobal("fetch", fetchMock)
    renderMeta()
    typeNote("first")
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    expect(screen.getByRole("alert")).toBeTruthy()

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "second" } })
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    expect(screen.queryByRole("alert")).toBeNull()
  })
})

describe("CaseMeta — an edit still waiting out its delay", () => {
  it("is sent when the component goes away, not dropped", () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true } as Response))
    vi.stubGlobal("fetch", fetchMock)
    const view = renderMeta()
    typeNote("last words")
    expect(fetchMock).not.toHaveBeenCalled()

    view.unmount()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith("/api/cases/case-1", expect.objectContaining({
      method: "PATCH",
      keepalive: true,
      body: JSON.stringify({ notes: "last words" }),
    }))
    // And the timer does not send it a second time.
    vi.advanceTimersByTime(2_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("is sent when the tab is closed", () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true } as Response))
    vi.stubGlobal("fetch", fetchMock)
    renderMeta()
    typeNote("closing")
    window.dispatchEvent(new Event("pagehide"))
    expect(fetchMock).toHaveBeenCalledWith("/api/cases/case-1", expect.objectContaining({ keepalive: true }))
  })

  it("sends nothing on the way out when nothing is waiting", () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true } as Response))
    vi.stubGlobal("fetch", fetchMock)
    renderMeta().unmount()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
