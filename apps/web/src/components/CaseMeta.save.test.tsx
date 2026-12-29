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

/** A server holding one note; `answer` replies to a save. */
function server(stored: string, answer: () => object = () => ({ ok: true })) {
  const saved: string[] = []
  const state = { stored }
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method !== "PATCH") return Promise.resolve({ ok: true, json: async () => ({ notes: state.stored }) } as Response)
    const reply = answer() as Response
    if (reply.ok) { state.stored = JSON.parse(String(init.body)).notes; saved.push(state.stored) }
    return Promise.resolve(reply)
  })
  return { fetchMock, saved, state }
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
    vi.stubGlobal("fetch", server("").fetchMock)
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
    let refused = true
    vi.stubGlobal("fetch", server("", () => refused ? { ok: false, status: 409 } : { ok: true }).fetchMock)
    renderMeta()
    typeNote("first")
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    expect(screen.getByRole("alert")).toBeTruthy()

    refused = false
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
    fetchMock.mockClear()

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

describe("CaseMeta — a note changed on another device meanwhile (10.21.1)", () => {
  const wait = () => act(async () => { await vi.advanceTimersByTimeAsync(1_000) })

  it("shows the notes as they are now when the box is opened", async () => {
    vi.stubGlobal("fetch", server("from the phone").fetchMock)
    renderMeta()
    fireEvent.click(screen.getByRole("button", { name: /Notes/ }))
    await wait()
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("from the phone")
  })

  it("keeps what each side added", async () => {
    const { fetchMock, saved, state } = server("")
    vi.stubGlobal("fetch", fetchMock)
    renderMeta()
    fireEvent.click(screen.getByRole("button", { name: /Notes/ }))
    await wait()
    state.stored = "theirs"
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "mine" } })
    await wait()
    expect(saved).toEqual(["theirs\nmine"])
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("theirs\nmine")
  })

  it.each([["Keep theirs", "changed there", []], ["Record mine", "changed here", ["changed here"]]])("asks when both changed the same text: %s", async (button, shown, written) => {
    const { fetchMock, saved, state } = server("before")
    vi.stubGlobal("fetch", fetchMock)
    renderMeta()
    fireEvent.click(screen.getByRole("button", { name: /Notes/ }))
    await wait()
    state.stored = "changed there"
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "changed here" } })
    await wait()
    expect(saved).toEqual([])
    fireEvent.click(screen.getByRole("button", { name: button }))
    await wait()
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(shown)
    expect(saved).toEqual(written)
    expect(screen.queryByTestId("notes-conflict")).toBeNull()
  })
})
