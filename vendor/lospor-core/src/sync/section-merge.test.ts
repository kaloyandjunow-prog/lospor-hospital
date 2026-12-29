import { describe, expect, it } from "vitest"
import { answerSectionEdit, mergeSectionEdit } from "./section-merge"

const merge = (mine: Record<string, unknown>, base: Record<string, unknown>, theirs: Record<string, unknown>, more = {}) =>
  mergeSectionEdit({ mine, base, theirs, ...more })

describe("mergeSectionEdit", () => {
  it("leaves what only the other device changed, and sends only what was changed here", () => {
    expect(merge({ urineMl: null, bloodLossMl: 150 }, { urineMl: null, bloodLossMl: null }, { urineMl: 300, bloodLossMl: null }))
      .toEqual({ send: { bloodLossMl: 150 }, asked: [] })
  })

  it("asks about a field both changed to different values, and not when they agree", () => {
    expect(merge({ bloodLossMl: 150 }, { bloodLossMl: null }, { bloodLossMl: 300 }))
      .toEqual({ send: {}, asked: [{ field: "bloodLossMl", mine: 150, theirs: 300 }] })
    expect(merge({ bloodLossMl: 300 }, { bloodLossMl: null }, { bloodLossMl: 300 })).toEqual({ send: {}, asked: [] })
  })

  it("asks when it is not known what the field held before", () => {
    expect(merge({ airwayNotes: "а" }, {}, { airwayNotes: "б" }).asked).toHaveLength(1)
  })

  it("asks about a field one side emptied and the other changed", () => {
    expect(merge({ airwayNotes: "" }, { airwayNotes: "а" }, { airwayNotes: "б" }).asked).toEqual([{ field: "airwayNotes", mine: "", theirs: "б" }])
  })

  it("adds to a list and removes from it only this device's choices", () => {
    expect(merge({ positions: ["SITTING"] }, { positions: ["SUPINE"] }, { positions: ["SUPINE", "LITHOTOMY"] }).send).toEqual({ positions: ["LITHOTOMY", "SITTING"] })
    expect(merge({ airwayTools: ["VIDEO"] }, { airwayTools: null }, { airwayTools: ["BOUGIE"] }).send).toEqual({ airwayTools: ["BOUGIE", "VIDEO"] })
  })

  it("keeps the lines and results each side added, and asks only about one both changed", () => {
    const a = { id: "a", site: "left hand" }
    const b = { id: "b", site: "right hand" }
    const c = { id: "c", site: "neck" }
    expect(merge({ vascularAccesses: [a, c] }, { vascularAccesses: [a] }, { vascularAccesses: [a, b] }).send).toEqual({ vascularAccesses: [a, b, c] })
    expect(merge({ vascularAccesses: [{ ...a, site: "x" }] }, { vascularAccesses: [a] }, { vascularAccesses: [{ ...a, site: "y" }] }).asked).toHaveLength(1)
    // Removed here, corrected there.
    expect(merge({ vascularAccesses: [] }, { vascularAccesses: [a] }, { vascularAccesses: [{ ...a, site: "y" }] }).asked).toHaveLength(1)
    // Removed there, corrected here.
    expect(merge({ vascularAccesses: [{ ...a, site: "x" }] }, { vascularAccesses: [a] }, { vascularAccesses: [] }).asked).toHaveLength(1)
  })

  it("asks about a list whose entries cannot be told apart", () => {
    expect(merge({ rows: [{ v: 1 }, { v: 2 }] }, { rows: [{ v: 1 }] }, { rows: [{ v: 1 }, { v: 3 }] }).asked).toHaveLength(1)
  })

  it("merges a record thing by thing", () => {
    expect(merge({ techniqueSides: { A: "L", B: "R" } }, { techniqueSides: { A: "L" } }, { techniqueSides: { A: "L", C: "L" } }).send)
      .toEqual({ techniqueSides: { A: "L", C: "L", B: "R" } })
  })

  it("compares by the given shape and never asks about what is worked out", () => {
    const comparable = (_field: string, value: unknown) => value == null ? value : String(value)
    expect(merge({ lmaSize: "4" }, { lmaSize: 3 }, { lmaSize: 4 }, { comparable })).toEqual({ send: {}, asked: [] })
    expect(merge({ bmi: 25 }, { bmi: 24 }, { bmi: 26 }, { derived: new Set(["bmi"]) })).toEqual({ send: { bmi: 25 }, asked: [] })
  })
})

describe("fields that say one thing together", () => {
  const together = [["ageValue", "ageUnit"]]
  it("are asked about once, and never mixed from two devices", () => {
    const base = { ageValue: 5, ageUnit: "YEARS" }
    const mine = { ageValue: 6, ageUnit: "YEARS" }
    const { send, asked } = mergeSectionEdit({ mine, base, theirs: { ageValue: 5, ageUnit: "MONTHS" }, together })
    expect(asked.map((item) => item.field)).toEqual(["ageValue"])
    answerSectionEdit(send, { mine, base, field: "ageValue", keepTheirs: false, together })
    expect(send).toEqual(mine)
    answerSectionEdit(send, { mine, base, field: "ageValue", keepTheirs: true, together })
    expect(send).toEqual({})
    // Only the number was changed, and so only it is on its way: the unit it was meant in goes with it.
    const number = mergeSectionEdit({ mine: { ageValue: 6 }, base, theirs: { ageValue: 5, ageUnit: "MONTHS" }, together })
    expect(number.asked.map((item) => item.field)).toEqual(["ageValue"])
    answerSectionEdit(number.send, { mine: { ageValue: 6 }, base, field: "ageValue", keepTheirs: false, together })
    expect(number.send).toEqual({ ageValue: 6, ageUnit: "YEARS" })
  })
})
