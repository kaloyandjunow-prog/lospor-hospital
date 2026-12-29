import { describe, expect, it } from "vitest"

import { evaluateVitalInput, vitalFeedbackMessageKey } from "./intraop-vital-entry"

describe("web intraoperative vital entry", () => {
  it("blocks hard device-scale violations and accepts their boundaries", () => {
    expect(evaluateVitalInput("bis", "0").error).toBeNull()
    expect(evaluateVitalInput("bis", "100").error).toBeNull()
    expect(evaluateVitalInput("bis", "-1").error).toBe("below_min")
    expect(evaluateVitalInput("bis", "101").error).toBe("above_max")
    expect(evaluateVitalInput("bis", "50.5").error).toBe("not_integer")
    expect(evaluateVitalInput("tofRatio", "0").error).toBeNull()
    expect(evaluateVitalInput("tofRatio", "1").error).toBeNull()
    expect(evaluateVitalInput("tofRatio", "1.1").error).toBe("above_max")
    expect(evaluateVitalInput("spO2", "101").error).toBe("above_max")
  })

  it("keeps a chartable clinical extreme: only a value that cannot be is refused", () => {
    for (const [key, raw] of [["systolic", "301"], ["diastolic", "151"], ["heartRate", "39"], ["temp", "27"], ["spO2", "75"]] as const) {
      const feedback = evaluateVitalInput(key, raw)
      expect(feedback).toEqual({ value: Number(raw), error: null })
      expect(vitalFeedbackMessageKey(key, feedback)).toBeNull()
    }
  })

  it("says the range when a pressure or a pulse is over it, not that the number is not whole", () => {
    for (const key of ["systolic", "nibpMap", "ibpDiastolic", "heartRate"] as const) {
      expect(evaluateVitalInput(key, "400").error).toBeNull()
      expect(vitalFeedbackMessageKey(key, evaluateVitalInput(key, "401"))).toBe("vitalErrorWhole400")
    }
  })

  it("converts a displayed CVP value before applying the shared contract", () => {
    expect(evaluateVitalInput("cvp", "13.6", "cmH2O").value).toBeCloseTo(10)
  })
})
