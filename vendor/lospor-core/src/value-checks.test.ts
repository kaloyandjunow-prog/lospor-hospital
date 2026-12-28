import { describe, expect, it } from "vitest"
import { HANDOVER_ITEMS } from "./catalog/handover-items"
import { DEFAULT_INTRAOP_AUTOMATION } from "./intraop-automation"
import type { LogEvent } from "./intraop-types"
import { getLabByName } from "./labs"
import { handoverItemText } from "./handover-limits"
import { CHECKED_LABS, intraopVitalCheck, labCheck, pressureOrderCheck, tubeSizeCheck, valueCheck, volumeEntry, type ValueCheckPatient } from "./value-checks"
import { staleVitalComplications, vitalEpisodeOps, vitalQuestions, type VitalQuestionContext } from "./vital-questions"

const YEAR = 365.25
const adult: ValueCheckPatient = { ageDays: 40 * YEAR, weightKg: 70 }
const newborn: ValueCheckPatient = { ageDays: 5, weightKg: 3 }

describe("the quick volumes of urine and blood loss", () => {
  const child: ValueCheckPatient = { ageDays: 2 * YEAR, weightKg: 10 }
  it("go by weight for a child", () => {
    expect(volumeEntry("urineMl", child).quick).toEqual([{ ml: 10, mlPerKg: 1 }, { ml: 20, mlPerKg: 2 }, { ml: 50, mlPerKg: 5 }, { ml: 100, mlPerKg: 10 }])
    expect(volumeEntry("bloodLossMl", child).quick.map(item => item.ml)).toEqual([50, 100, 200, 400])
    expect(volumeEntry("bloodLossMl", child)).toMatchObject({ step: 5, sliderMax: 750 })
    expect(volumeEntry("urineMl", newborn).quick.map(item => item.ml)).toEqual([3, 6, 15, 30])
  })
  it("offer nothing for a child with no weight, and the usual ones for an adult", () => {
    expect(volumeEntry("urineMl", { ageDays: 100, weightKg: null }).quick).toEqual([])
    expect(volumeEntry("bloodLossMl", adult)).toEqual({ quick: [{ ml: 100 }, { ml: 250 }, { ml: 500 }, { ml: 1000 }], step: 50, sliderMax: null })
    expect(volumeEntry("bloodLossMl", { ageDays: null }).step).toBe(50)
  })
})

describe("asking about a value that is probably a slip", () => {
  it("asks by age and says the limit", () => {
    expect(valueCheck("weightKg", 750, adult, "bg")).toBe("Сигурни ли сте? Над 200 kg е необичайно за тази възраст.")
    expect(valueCheck("weightKg", 3, newborn, "bg")).toBeNull()
    expect(valueCheck("weightKg", 0.4, newborn, "bg")).toBe("Сигурни ли сте? Под 0,5 kg е необичайно за тази възраст.")
    expect(valueCheck("heartRate", 200, newborn, "en")).toBeNull()
    expect(valueCheck("heartRate", 200, adult, "en")).toBe("Are you sure? Above 180 bpm is unusual at this age.")
  })

  it("does not ask at the limit itself, about an empty field, or about what is normal at another age when the age is unknown", () => {
    expect(valueCheck("heightCm", 210, adult, "en")).toBeNull()
    expect(valueCheck("heightCm", null, adult, "en")).toBeNull()
    expect(valueCheck("heartRate", 220, { ageDays: null }, "en")).toBeNull()
    expect(valueCheck("heartRate", 221, { ageDays: null }, "en")).toBe("Are you sure? Above 220 bpm is unusual.")
  })

  it("judges volumes by weight in a child and one blood volume lost at any age", () => {
    expect(valueCheck("fluidMl", 151, newborn, "en")).toContain("150 mL")
    expect(valueCheck("fluidMl", 3000, adult, "en")).toBeNull()
    expect(valueCheck("fluidMl", 3001, adult, "en")).not.toBeNull()
    expect(valueCheck("urineMl", 5001, adult, "en")).not.toBeNull()
    expect(valueCheck("bloodLossMl", 4900, adult, "en")).toBeNull()
    expect(valueCheck("bloodLossMl", 4901, adult, "en")).not.toBeNull()
    expect(valueCheck("bloodLossMl", 9000, { ageDays: 40 * YEAR }, "en")).toBeNull()
  })

  it("asks about a diastolic that is not below the systolic", () => {
    expect(pressureOrderCheck(80, 80, "bg")).toBe("Сигурни ли сте? Диастолното не е под систолното.")
    expect(pressureOrderCheck(120, 80, "bg")).toBeNull()
    expect(pressureOrderCheck(null, 80, "bg")).toBeNull()
  })

  it("asks about a lab typed in another unit, and knows every lab it names", () => {
    expect(labCheck("Haemoglobin (Hb)", "13,5", "g/L", "bg")).toBe("Сигурни ли сте? Под 40 g/L е необичайно.")
    expect(labCheck("Haemoglobin (Hb)", "135", "g/L", "bg")).toBeNull()
    expect(labCheck("Haemoglobin (Hb)", "", "g/L", "bg")).toBeNull()
    expect(labCheck("constructor", "5", "", "bg")).toBeNull()
    expect(CHECKED_LABS.filter(name => !getLabByName(name))).toEqual([])
  })

  it("asks about a tube more than 1 mm from the suggested size, and never where none is suggested", () => {
    const patient = { clinicalMode: "ADULT" as const, sex: "MALE" as const, ageYears: 40, heightCm: 180, weightKg: 80 }
    expect(tubeSizeCheck("ORAL_ETT", 7, patient, "bg")).toBeNull()
    expect(tubeSizeCheck("ORAL_ETT", 5.5, patient, "bg")).toBe("Сигурни ли сте? Предложеният размер е 8.")
    expect(tubeSizeCheck("LMA", 1, patient, "bg")).toBeNull()
    expect(tubeSizeCheck("ORAL_ETT", 3, { clinicalMode: "PEDIATRIC", ageYears: 0, age: { value: 5, unit: "DAYS" } } as never, "bg")).toBeNull()
  })

  it("asks about charted vital signs by age, with EtCO₂ in both units", () => {
    expect(intraopVitalCheck("heartRate", 39, adult.ageDays, "en")).toContain("Below 40 bpm")
    expect(intraopVitalCheck("systolic", 45, newborn.ageDays, "en")).toBeNull()
    expect(intraopVitalCheck("systolic", 45, adult.ageDays, "en")).not.toBeNull()
    expect(intraopVitalCheck("temp", 30, adult.ageDays, "en")).toBeNull()
    expect(intraopVitalCheck("spO2", 79, adult.ageDays, "en")).toContain("80 %")
    expect(intraopVitalCheck("etco2", 24, adult.ageDays, "bg")).toBe("Сигурни ли сте? Под 25 mmHg / 3,3 kPa е необичайно.")
    expect(intraopVitalCheck("diastolic", 120, adult.ageDays, "en", { systolic: 80 })).toContain("diastolic is not below")
    expect(intraopVitalCheck("heartRate", 4984, adult.ageDays, "en")).toBeNull()
  })
})

describe("a mistyped pressure and the complication questions", () => {
  const context: VitalQuestionContext = { settings: { ...DEFAULT_INTRAOP_AUTOMATION }, stats: null, ageDays: 40 * YEAR, keepLogging: true }
  const at = (minute: number) => `2026-12-27T10:${String(minute).padStart(2, "0")}:00.000Z`
  const vital = (id: string, minute: number, values: Partial<LogEvent>): LogEvent => ({ id, ts: at(minute), type: "vital", ...values }) as LogEvent

  it("asks about no pressure while the diastolic is not below the systolic, but still about the heart rate", () => {
    expect(vitalQuestions([vital("a", 0, { systolic: 50, diastolic: 40 })], context).map(item => item.kind)).toEqual(["hypotension"])
    expect(vitalQuestions([vital("a", 0, { systolic: 50, diastolic: 90, heartRate: 38 })], context).map(item => item.kind)).toEqual(["bradycardia"])
  })

  it("neither ends an episode with it nor keeps an event it no longer supports", () => {
    const episode = { id: "e", ts: at(0), type: "complication", label: "Hypotension", complicationSource: "vitals", triggerReadingId: "a" } as LogEvent
    const log = [vital("a", 0, { systolic: 50, diastolic: 40 }), episode, vital("b", 5, { systolic: 70, diastolic: 120 })]
    expect(vitalEpisodeOps(log, context).update).toEqual([])
    expect(staleVitalComplications([vital("a", 0, { systolic: 50, diastolic: 120 }), episode], context).map(event => event.id)).toEqual(["e"])
  })
})

describe("handover alerts by age", () => {
  const item = (code: string) => HANDOVER_ITEMS.flatMap(group => group.children ?? []).find(child => child.v === code)!
  it("gives a child the limits of the age, and an adult the item as it is", () => {
    expect(handoverItemText("alert_hr", item("alert_hr").labelBg!, 5, "bg")).toBe("Сигнализирай при СЧ < 100 или > 180 bpm")
    expect(handoverItemText("alert_resp", item("alert_resp").label, 4 * YEAR, "en")).toBe("Alert if SpO₂ < 92% or RR < 16 or > 40/min")
    expect(handoverItemText("alert_hr", item("alert_hr").labelBg!, 40 * YEAR, "bg")).toBe(item("alert_hr").labelBg)
    expect(handoverItemText("alert_hr", "x", null, "bg")).toBe("x")
    expect(handoverItemText("npo", "x", 5, "bg")).toBe("x")
  })
})
