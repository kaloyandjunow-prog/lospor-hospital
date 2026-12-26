import { bodySystemLabel, ICD10_BODY_SYSTEM_ORDER } from "./preop"
import { describe, expect, it } from "vitest"
import { soundScore } from "./bulgarian-search"
import { TECHNIQUE_LEAVES } from "./technique-smart"
import { displayPediatricAge } from "./pediatric"
import { evaluateIntraopReadiness } from "./clinical-validation"
import { amountProposals } from "./quick-amount"
import { techniqueName } from "./technique-name"
import { routeMapForTechniques, routesForTechniques, techniqueRouteFor } from "./technique-routes"

describe("the technique's name", () => {
  it("tells a lumbar spinal from a lumbar epidural", () => {
    expect(techniqueName("SPINAL_SINGLE_LUMBAR", "bg")).toBe("Спинална анестезия: еднократна, лумбална")
    expect(techniqueName("EPIDURAL_LUMBAR", "bg")).toBe("Епидурална анестезия: лумбална")
    expect(techniqueName("OTHER:Будна фиброоптична", "bg")).toBe("Будна фиброоптична")
    expect(techniqueName("OWN_CODE", "bg", { fallback: () => "Наша техника" })).toBe("Наша техника")
  })
  it("adds the side of a block", () => {
    expect(techniqueName("BLOCK_FEMORAL", "bg", { sides: { BLOCK_FEMORAL: "LEFT" } })).toMatch(/\(ляво\)$/)
  })
  it.each(["en", "bg"])("never gives two techniques one name (%s)", locale => {
    const names = TECHNIQUE_LEAVES.map(leaf => techniqueName(leaf.code, locale))
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
  })
})

describe("the route a local anaesthetic opens on", () => {
  const routes = ["Local infiltration", "PD", "IT", "Peripheral nerve block"]
  it.each([
    ["SPINAL_SINGLE_LUMBAR", "IT"], ["CSE_LUMBAR", "IT"], ["EPIDURAL_LUMBAR", "PD"], ["DPE", "PD"], ["BLOCK_FEMORAL", "Peripheral nerve block"], ["LOCAL", "Local infiltration"],
  ])("%s opens on %s", (technique, route) => {
    for (const name of ["Bupivacaine", "Levobupivacaine", "Ropivacaine", "Mepivacaine", "Prilocaine", "Chloroprocaine"]) {
      expect(routesForTechniques(name, routes, [technique])[0]).toBe(route)
    }
  })
  it("keeps every route, and leaves other medicines and cases alone", () => {
    expect([...routesForTechniques("Bupivacaine", routes, ["SPINAL_SINGLE_LUMBAR"])].sort()).toEqual([...routes].sort())
    expect(routesForTechniques("Morphine", ["IV", "IT"], ["SPINAL_SINGLE_LUMBAR"])).toEqual(["IV", "IT"])
    expect(routesForTechniques("Bupivacaine", routes, ["GENERAL_TIVA"])).toEqual(routes)
    expect(techniqueRouteFor("Bupivacaine", routes, ["GENERAL_TIVA"])).toBeUndefined()
    expect(techniqueRouteFor("Morphine", ["IT", "IV"], ["SPINAL_SINGLE_LUMBAR"])).toBeUndefined()
    expect(techniqueRouteFor("Bupivacaine", routes, ["SPINAL_SINGLE_LUMBAR"])).toBe("IT")
    // A pump: a single spinal shot leaves no catheter to run into.
    expect(techniqueRouteFor("Bupivacaine", ["EPIDURAL", "PERINEURAL", "INTRATHECAL"], ["SPINAL_SINGLE_LUMBAR"], "infusion")).toBeUndefined()
  })
  it("runs an infusion into the epidural space, and into the spinal one only through a catheter", () => {
    expect(routesForTechniques("Bupivacaine", ["PD", "IT"], ["SPINAL_SINGLE_LUMBAR"], "infusion")).toEqual(["PD", "IT"])
    expect(routesForTechniques("Bupivacaine", ["PD", "IT"], ["SPINAL_CONT_LUMBAR"], "infusion")).toEqual(["IT", "PD"])
    expect(routesForTechniques("Bupivacaine", ["IT", "PD"], ["CSE_LUMBAR"], "infusion")).toEqual(["PD", "IT"])
  })
  it("keeps intravenous lidocaine first under general anaesthesia", () => {
    expect(routesForTechniques("Lidocaine", ["IV", "PD"], ["GENERAL_TIVA", "EPIDURAL_LUMBAR"])[0]).toBe("IV")
    expect(routesForTechniques("Lidocaine", ["IV", "PD"], ["EPIDURAL_LUMBAR"])[0]).toBe("PD")
  })
  it("offers the typed amount in the spinal space first", () => {
    const map = routeMapForTechniques({ Bupivacaine: [...routes] }, ["SPINAL_SINGLE_LUMBAR"])
    const profile = { unit: "mL", min: 0, max: 30 }
    const [first] = amountProposals("drug", { routes: map.Bupivacaine, base: profile }, 2, null)
    expect(first).toMatchObject({ amount: 2, unit: "mL", route: "IT" })
  })
  it("finds bupivacaine by the name on the box", () => {
    expect(soundScore("маркаин", "Bupivacaine")).toBe(0)
    expect(soundScore("Marcaine", "Bupivacaine")).toBe(0)
    expect(soundScore("маркаин", "Ropivacaine")).toBeNull()
  })
})

describe("the end-of-case reminder about the airway", () => {
  const codes = (techniques: string[]) => evaluateIntraopReadiness({ techniques }).issues.map(issue => issue.code)
  it("is not asked for a spinal, a block or infiltration alone", () => {
    expect(codes(["SPINAL_SINGLE_LUMBAR"])).not.toContain("missing_airway_documentation")
    expect(codes(["BLOCK_FEMORAL", "LOCAL"])).not.toContain("missing_airway_documentation")
  })
  it("stays for a general anaesthetic, sedation, and when no technique is recorded", () => {
    for (const techniques of [["GENERAL_TIVA"], ["SPINAL_SINGLE_LUMBAR", "SEDATION_DEEP"], []]) expect(codes(techniques)).toContain("missing_airway_documentation")
  })
})

it("writes a child's age in Bulgarian words", () => {
  expect(displayPediatricAge({ value: 3, unit: "MONTHS" }, "bg")).toBe("3 месеца")
  expect(displayPediatricAge({ value: 1, unit: "DAYS" }, "bg")).toBe("1 ден")
  expect(displayPediatricAge({ value: 4, unit: "YEARS" }, "bg")).toBe("4 г.")
})

describe("bodySystemLabel (10.18.0)", () => {
  it("names every group of comorbidities in Bulgarian", () => {
    for (const system of ICD10_BODY_SYSTEM_ORDER) {
      expect(bodySystemLabel(system, "bg")).toMatch(/[а-я]/i)
      expect(bodySystemLabel(system, "en")).toBe(system)
    }
  })
})
