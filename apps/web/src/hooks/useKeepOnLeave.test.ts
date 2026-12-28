// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { useKeepOnLeave } from "./useKeepOnLeave"

it("hands over the newest values once, when the form is left", () => {
  const onLeave = vi.fn()
  const hook = renderHook(({ value }) => useKeepOnLeave(() => value, onLeave), { initialProps: { value: "old" } })
  hook.rerender({ value: "new" })
  expect(onLeave).not.toHaveBeenCalled()
  hook.unmount()
  expect(onLeave.mock.calls).toEqual([["new"]])
})
