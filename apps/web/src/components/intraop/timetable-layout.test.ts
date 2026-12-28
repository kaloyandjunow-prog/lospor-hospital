import { describe, expect, it } from "vitest"
import { hourStripScrollLeft } from "./timetable-layout"

describe("the hour rows in a narrow window", () => {
  it("bring the column of now into view, and stay where they are when it is seen", () => {
    expect(hourStripScrollLeft({ nowCol: 2, colW: 74, scrollLeft: 0, clientWidth: 700 })).toBeNull()
    expect(hourStripScrollLeft({ nowCol: 11, colW: 74, scrollLeft: 0, clientWidth: 700 })).toBe(576)
    // A new hour starts again at the first column.
    expect(hourStripScrollLeft({ nowCol: 12, colW: 74, scrollLeft: 576, clientWidth: 700 })).toBe(0)
  })
})
