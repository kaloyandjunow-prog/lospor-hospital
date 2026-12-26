import type { PediatricInfusionProfileRule } from "@lospor/core/clinical-rules"
import { describe, expect, it } from "vitest"
import { createDoseSurfaces } from "./dose-surfaces"

/** A child's local anaesthetic pump opens where the case's catheter is (10.18.0). */
const profiles = [{
  ruleKey: "ped.inf.bupivacaine", ruleVersion: "1", itemKey: "Bupivacaine", labelEn: "Bupivacaine", labelBg: null, category: null,
  disposition: "AUTO", routeDispositions: { EPIDURAL: "AUTO", PERINEURAL: "MANUAL" }, manualEntryOnly: false, routeManualEntryOnly: {},
  minimumAgeDays: 0, maximumAgeDaysExclusive: 18 * 366, minimumWeightKg: null, minimumWeightInclusive: true, maximumWeightKg: null, maximumWeightInclusive: false,
  routineSuggestion: false, advisory: null, unit: null, routeUnits: {}, manualUnit: null, sourceIds: [],
  profile: { kind: "infusion", mode: "rate", rounding: "nearest_step", quickValues: [0.1], routes: ["EPIDURAL", "PERINEURAL"], defaultRoute: "EPIDURAL", weightBasis: "TBW", unit: "mg/kg/hr", min: 0, max: 0.2, step: 0.01 },
}] as unknown as PediatricInfusionProfileRule[]

const routeWith = (techniques: string[], route?: string) => createDoseSurfaces({
  guidanceEnabled: true, isPediatric: true, pediatricAge: { value: 6, unit: "YEARS" }, ibw: 20, tbw: 20, patientHeightCm: 115, patientSex: "MALE",
  pediatricDrugProfiles: [], pediatricFluidProfiles: [], pediatricInfusionProfiles: profiles, adultDoseProfiles: [], drugOptions: [], bolusDoses: {}, bolusConfigs: {},
  bolusRouteProfiles: {}, infusionRouteProfiles: {}, fluidConfigs: {}, fluidQuickVolumes: {}, fluidRoutes: {}, fluidConcentrations: {}, fluidDefaultConcentrations: {},
  manualDoseOnlyHint: "", techniques,
}).clinicalPediatricInfusionFor("Bupivacaine", route).surface?.route

describe("the route a child's local anaesthetic infusion opens on", () => {
  it("follows the block, and keeps the authored route when the case does not say", () => {
    expect(routeWith(["BLOCK_FEMORAL"])).toBe("PERINEURAL")
    expect(routeWith(["GENERAL_TIVA"])).toBe("EPIDURAL")
  })
  it("keeps the route the anaesthetist chose", () => {
    expect(routeWith(["BLOCK_FEMORAL"], "EPIDURAL")).toBe("EPIDURAL")
  })
})
