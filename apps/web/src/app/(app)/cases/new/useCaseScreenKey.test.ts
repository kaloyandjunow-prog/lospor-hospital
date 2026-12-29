// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useCaseScreenKey } from "./useCaseScreenKey"

describe("the key of the case screen", () => {
  it("changes on leaving a saved case, and not when a new case gets its id", () => {
    const { result, rerender } = renderHook(({ id }: { id: string | null }) => useCaseScreenKey(id), { initialProps: { id: null as string | null } })
    const first = result.current
    rerender({ id: "a" })
    expect(result.current).toBe(first)
    rerender({ id: "b" })
    const second = result.current
    expect(second).not.toBe(first)
    rerender({ id: null })
    expect(result.current).not.toBe(second)
  })
})
