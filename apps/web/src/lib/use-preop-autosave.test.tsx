// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { usePreopAutosave } from "./use-preop-autosave"

type Listener = (values: Record<string, unknown>, meta: { name?: string }) => void
let type: Listener = () => {}
const values: Record<string, unknown> = { sex: "MALE" }
const watch = (listener: Listener) => { type = listener; return { unsubscribe: () => { type = () => {} } } }
const getValues = () => values
const edit = (notes: string) => { values.teamNotes = notes; type(values, { name: "teamNotes" }) }

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

const mount = (saved: (values: unknown) => void) =>
  // The page passes a new arrow on every render.
  renderHook(({ disabled }) => usePreopAutosave({ watch, getValues, onAutoSave: data => { saved({ ...data }) }, disabled }), { initialProps: { disabled: false } })

it("keeps the save that is waiting when the page renders again (10.18.0)", async () => {
  const saved = vi.fn()
  const { rerender } = mount(saved)
  edit("Theatre 5")
  await act(async () => { await vi.advanceTimersByTimeAsync(800) })
  rerender({ disabled: false })
  await act(async () => { await vi.advanceTimersByTimeAsync(800) })
  expect(saved.mock.calls).toEqual([[{ sex: "MALE", teamNotes: "Theatre 5" }]])
})

it("sends what is waiting when the page is left, once", async () => {
  const saved = vi.fn()
  const { unmount } = mount(saved)
  edit("Theatre 6")
  unmount()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(saved.mock.calls).toEqual([[{ sex: "MALE", teamNotes: "Theatre 6" }]])
})

it("sends nothing on leaving when nothing waits, or once another screen holds the case", async () => {
  const saved = vi.fn()
  mount(saved).unmount()
  const { rerender, unmount } = mount(saved)
  edit("Theatre 7")
  rerender({ disabled: true })
  unmount()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(saved).not.toHaveBeenCalled()
})
