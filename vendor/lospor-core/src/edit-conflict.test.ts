import { describe, expect, it } from "vitest"
import { editConflicts, editConflictText, rebaseEdit } from "./edit-conflict"
import { withoutStaleMeans } from "./intraop-vitals"

describe("two people on one reading", () => {
  const opened = { heartRate: 96, spO2: 98 }
  const fields = ["heartRate", "spO2"]
  it("asks only when both changed the same number to different values", () => {
    expect(editConflicts(opened, { ...opened, heartRate: 105 }, { ...opened, heartRate: 120 }, fields)).toEqual([{ field: "heartRate", theirs: 105, mine: 120 }])
    expect(editConflicts(opened, { ...opened, spO2: 95 }, { ...opened, heartRate: 120 }, fields)).toEqual([])
    expect(editConflicts(opened, { ...opened, heartRate: 120 }, { ...opened, heartRate: 120 }, fields)).toEqual([])
    expect(editConflicts(opened, opened, { ...opened, heartRate: 120 }, fields)).toEqual([])
  })
  it("says who recorded what", () => {
    expect(editConflictText({ who: "д-р Цветанов", items: [{ name: "пулс", theirs: "105", mine: "120" }], language: "bg" }))
      .toEqual({ message: "Междувременно д-р Цветанов записа пулс 105. Да остане 105 или да се запише 120?", keep: "Остави 105", replace: "Запиши 120" })
  })
})

describe("the mean of a changed pressure", () => {
  const before = { systolic: 100, diastolic: 60, nibpMap: 71, ibpMap: 80 }
  it("goes with the old pressure", () => {
    expect(withoutStaleMeans(before, { ...before, systolic: 92 })).toMatchObject({ nibpMap: undefined, ibpMap: 80 })
  })
  it("stays when it was given with the new one, or nothing beside it changed", () => {
    expect(withoutStaleMeans(before, { ...before, systolic: 92, nibpMap: 64 }).nibpMap).toBe(64)
    expect(withoutStaleMeans(before, { ...before }).nibpMap).toBe(71)
    expect(withoutStaleMeans({ nibpMap: 64 }, { nibpMap: 64, systolic: 92 }).nibpMap).toBe(64)
  })
})

describe("an edit over what another screen changed meanwhile", () => {
  it("writes only what it changed", () => {
    const opened = { heartRate: 96, spO2: 98 }
    expect(rebaseEdit(opened, { heartRate: 96, spO2: 95 }, { heartRate: 120, spO2: 98 }, ["heartRate", "spO2"])).toEqual({ heartRate: 120, spO2: 95 })
  })
})
