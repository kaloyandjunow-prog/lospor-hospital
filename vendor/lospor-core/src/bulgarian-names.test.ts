import { describe, expect, it } from "vitest"
import { exactProcedureTag, plannedProcedureAsChosen, procedureDisplayText, procedureGroupTag, withBulgarianNames } from "./procedure-codes"
import { isIcd10Heading, searchIcd10 } from "./search"
import { icd10Rows } from "./vocabulary/icd10"

const HIP = {
  code: "0SRS019", group: "Hip arthroplasty", groupBg: "Артропластика на тазобедрената става",
  domain: "Musculoskeletal", domainBg: "Опорно-двигателна система",
  description: "Replacement of Left Hip Joint", descriptionBg: "Замяна на лява тазобедрена става",
}
/** What the phone's form kept before 10.18.0. */
const dropped = (tag: object) => Object.fromEntries(Object.entries(tag).filter(([key]) => !["labelEn", "labelBg", "domainBg", "descriptionBg"].includes(key)))

describe("an operation chosen in Bulgarian", () => {
  it("reads in Bulgarian again when its names were dropped", () => {
    const tag = exactProcedureTag(HIP, "bg")
    const line = "Артропластика на тазобедрената става: Замяна на лява тазобедрена става [0SRS019]"
    expect(procedureDisplayText(dropped(tag))).toBe(line)
    expect(withBulgarianNames(dropped(tag))).toMatchObject({ labelBg: HIP.groupBg, descriptionBg: HIP.descriptionBg })
    expect(withBulgarianNames(dropped(procedureGroupTag(HIP, "bg")))).toMatchObject({ labelBg: HIP.groupBg, domainBg: HIP.domainBg })
    expect(plannedProcedureAsChosen({ plannedProcedure: "Hip arthroplasty: …", proceduresJson: [dropped(tag)] })).toBe(line)
  })

  it("leaves everything else as it was saved", () => {
    for (const tag of [exactProcedureTag(HIP, "bg"), exactProcedureTag(HIP, "en"), dropped(exactProcedureTag(HIP, "en")), { label: "Свободен текст" }, { label: "Операция", group: "Hip arthroplasty", system: "KSMP" }]) {
      expect(withBulgarianNames(tag)).toBe(tag)
    }
    expect(plannedProcedureAsChosen({ plannedProcedure: "Свободен текст", proceduresJson: [{ label: "Друго" }] })).toBe("Свободен текст")
    expect(plannedProcedureAsChosen({ plannedProcedure: null, proceduresJson: null })).toBeNull()
  })
})

describe("the diagnosis list in Bulgarian", () => {
  const rows = icd10Rows()

  it("has a Bulgarian name for every row", () => {
    expect(rows.filter(row => !/[а-я]/i.test(row.labelBg ?? "") && !/[a-z]/i.test(row.labelBg ?? "")).map(row => row.code)).toEqual([])
    const name = (code: string) => rows.find(row => row.code === code)?.labelBg
    expect(name("R57.2")).toBe("Септичен шок")
    expect(name("I48.0")).toBe("Пароксизмално предсърдно мъждене")
    // A name NHIS has is never replaced.
    expect(name("R57.0")).toBe("Кардиогенен шок")
  })

  it("does not offer headings for a word", () => {
    expect(isIcd10Heading("H40-H42")).toBe(true)
    expect(isIcd10Heading("IX")).toBe(true)
    expect(isIcd10Heading("I48")).toBe(false)
    const found = searchIcd10(rows, "глаукома", "bg")
    expect(found.length).toBeGreaterThan(0)
    expect(found.filter(row => isIcd10Heading(row.code))).toEqual([])
    expect(searchIcd10(rows, "некротизиращ фасциит", "bg")[0]?.code).toBe("M72.6")
  })
})
