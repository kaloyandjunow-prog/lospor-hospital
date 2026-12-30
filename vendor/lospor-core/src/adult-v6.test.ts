import { describe, expect, it } from "vitest"
import { clinicalRuleKey } from "./clinical-rules"
import { doseEntryNotice } from "./dose-entry"
import { resolveDrugSelectionSurface } from "./drug-selection"
import { createLosporAdultV5Draft, createLosporAdultV6Draft } from "./platform-clinical-drafts"

const v5 = createLosporAdultV5Draft()
const v6 = createLosporAdultV6Draft()
const profile = (name: string) => v6.rules.flatMap(rule => rule.payload.kind === "ADULT_DRUG_PROFILE" && rule.payload.itemKey === name ? [rule.payload.profile] : [])[0]!

describe("adult v6: the volume of a spinal", () => {
  it("changes the local anaesthetics given intrathecally and nothing else", () => {
    expect(v6).toMatchObject({ id: "lospor-adults-v6", version: 6, publishable: true, blockers: [] })
    const changed = v6.rules.filter((rule, i) => JSON.stringify(rule) !== JSON.stringify(v5.rules[i])).map(rule => clinicalRuleKey(rule.payload))
    expect(changed.map(key => key.split(":")[1])).toMatchInlineSnapshot(`
      [
        "LIDOCAINE",
        "BUPIVACAINE",
        "LEVOBUPIVACAINE",
        "ROPIVACAINE",
        "MEPIVACAINE",
        "PRILOCAINE",
        "CHLOROPROCAINE",
        "TETRACAINE_AMETHOCAINE",
      ]
    `)
    expect(v6.rules).toHaveLength(v5.rules.length)
    expect(JSON.stringify(v5)).not.toContain("cautionAbove")
  })
  it("offers 1.5 to 3.5 mL, to 10 mL, and warns above 4", () => {
    const spinal = resolveDrugSelectionSurface({ profile: profile("Bupivacaine"), route: "INTRATHECAL" })
    expect(spinal).toMatchObject({ min: 0, max: 10, step: 0.1, quickValues: [1.5, 2, 2.5, 3, 3.5], cautionAbove: 4, unit: "mL" })
    const notice = (dose: number) => doseEntryNotice({ ...spinal, dose, locale: "bg" })
    expect(notice(4)).toBeNull()
    expect(notice(4.5)).toEqual({ kind: "CAUTION", text: "4.5 mL е повече от обичайното за този път (до 4 mL). Проверете дозата." })
    // The web enters "ml": the sentence says one of them.
    expect(doseEntryNotice({ dose: 4.5, unit: "ml", max: 10, cautionAbove: 4, rangeUnit: "mL", locale: "en" })?.text).toBe("4.5 mL is more than usual for this route (up to 4 mL). Check the dose.")
    expect(notice(12)?.kind).toBe("ABOVE")
  })
  it("leaves the other routes and the intrathecal opioids as they were", () => {
    expect(resolveDrugSelectionSurface({ profile: profile("Bupivacaine"), route: "EPIDURAL" })).toMatchObject({ max: 60, quickValues: [1, 2, 5, 8, 10] })
    expect(resolveDrugSelectionSurface({ profile: profile("Fentanyl"), route: "INTRATHECAL" })).not.toHaveProperty("cautionAbove")
  })
})
