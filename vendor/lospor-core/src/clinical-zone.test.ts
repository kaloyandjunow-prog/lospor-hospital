import { afterEach, describe, expect, it } from "vitest"
import { clinicalTimeZone, deploymentClockZone, parseClockZone, setDeploymentClockZone } from "./clinical-zone"
import { resolvedTimeZone } from "./intraop-time"

describe("the zone a case's wall clock is in (10.9.0)", () => {
  afterEach(() => setDeploymentClockZone(null))

  it("keeps a case's own saved zone, whatever the deployment declares", () => {
    setDeploymentClockZone("Europe/Sofia")
    expect(clinicalTimeZone("America/New_York")).toBe("America/New_York")
  })

  it("starts a new case in the deployment's zone when it declares one (Hospital)", () => {
    setDeploymentClockZone("Europe/Sofia")
    expect(clinicalTimeZone(null)).toBe("Europe/Sofia")
    expect(clinicalTimeZone("not a zone")).toBe("Europe/Sofia")
  })

  it("falls back to this device's zone when the deployment declares none (serverless)", () => {
    expect(clinicalTimeZone(null)).toBe(resolvedTimeZone())
  })

  it("takes only a valid zone from the deployment, and reads it from a capabilities answer", () => {
    setDeploymentClockZone("Mars/Olympus")
    expect(deploymentClockZone()).toBeNull()
    expect(parseClockZone({ clock: { zone: "Europe/Sofia" } })).toBe("Europe/Sofia")
    expect(parseClockZone({ clock: { zone: "nonsense" } })).toBeNull()
    expect(parseClockZone({ clock: null })).toBeNull()
    expect(parseClockZone(null)).toBeNull()
  })
})
