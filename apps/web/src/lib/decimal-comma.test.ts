// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { installDecimalComma } from "./decimal-comma"

describe("a decimal comma in a number box", () => {
  const insert = vi.fn()
  let remove = () => {}
  beforeEach(() => {
    insert.mockReset()
    document.execCommand = insert
    document.body.innerHTML = '<input id="dose" type="number"><input id="note" type="text">'
    remove = installDecimalComma()
  })
  afterEach(() => remove())
  const type = (id: string, data: string) => {
    const event = new InputEvent("beforeinput", { data, inputType: "insertText", bubbles: true, cancelable: true })
    document.getElementById(id)!.dispatchEvent(event)
    return event.defaultPrevented
  }

  it("is put in as a point, typed or pasted", () => {
    expect(type("dose", ",")).toBe(true)
    expect(insert).toHaveBeenLastCalledWith("insertText", false, ".")
    expect(type("dose", "0,05")).toBe(true)
    expect(insert).toHaveBeenLastCalledWith("insertText", false, "0.05")
  })

  it("leaves digits, points and text boxes alone", () => {
    expect([type("dose", "5"), type("dose", "."), type("note", "1,5")]).toEqual([false, false, false])
    expect(insert).not.toHaveBeenCalled()
  })
})
