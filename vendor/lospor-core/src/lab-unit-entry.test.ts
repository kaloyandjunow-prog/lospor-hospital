import { describe, expect, it } from "vitest"
import { LAB_LIBRARY } from "./labs"
import { convertLabValue, labEntryShown, labUnitOptions, matchLabUnitOption, scannedShown, scannedToResult, withLabEntry, withScannedEntry } from "./lab-unit-conversion"

describe("units a value can be entered in", () => {
  it("offers ours first, then the units the table converts from", () => {
    expect(labUnitOptions("Haemoglobin (Hb)")).toEqual(["g/L", "g/dL", "mmol/L"])
    expect(labUnitOptions("PaCO₂")).toEqual(["mmHg", "kPa"])
    expect(labUnitOptions("HbA1c")).toEqual(["%", "mmol/mol"])
    expect(labUnitOptions("Haematocrit (Hct)")).toEqual(["%", "L/L"])
  })

  it("offers nothing to choose for a unitless or single-unit test", () => {
    expect(labUnitOptions("INR")).toEqual([])
    expect(labUnitOptions("aPTT")).toEqual(["s"])
    expect(labUnitOptions("Not a test")).toEqual([])
  })

  it("converts from every unit it offers", () => {
    for (const test of LAB_LIBRARY) {
      for (const unit of labUnitOptions(test.name)) {
        const status = convertLabValue(test.name, "5", unit).status
        expect(["converted", "already-canonical"], `${test.name} in ${unit}`).toContain(status)
      }
    }
  })

  it("matches a printed spelling to the option", () => {
    expect(matchLabUnitOption("Haemoglobin (Hb)", "g/dl")).toBe("g/dL")
    expect(matchLabUnitOption("Haemoglobin (Hb)", "furlongs")).toBeUndefined()
  })
})

describe("a value typed in another unit", () => {
  const hb = { test: "Haemoglobin (Hb)", value: "", unit: "g/L" }

  it("stores ours and keeps what was typed", () => {
    const row = withLabEntry(hb, "8.9", "g/dL")
    expect(row).toEqual({ test: "Haemoglobin (Hb)", value: "89", unit: "g/L", reportedValue: "8.9", reportedUnit: "g/dL" })
    expect(labEntryShown(row)).toEqual({ value: "8.9", unit: "g/dL", converted: true })
  })

  it("drops the typed copy when switched back to ours", () => {
    const row = withLabEntry(withLabEntry(hb, "8.9", "g/dL"), "89", "g/L")
    expect(row).toEqual({ test: "Haemoglobin (Hb)", value: "89", unit: "g/L" })
    expect(labEntryShown(row)).toEqual({ value: "89", unit: "g/L", converted: false })
  })

  it("never labels a value it could not convert with our unit", () => {
    const row = withLabEntry(hb, "<5", "g/dL")
    expect(row).toMatchObject({ value: "<5", unit: "g/dL", unconverted: true })
  })

  it("keeps the chosen unit while the field is empty", () => {
    const row = withLabEntry(hb, "", "g/dL")
    expect(labEntryShown(row)).toEqual({ value: "", unit: "g/dL", converted: false })
  })

  it("shows an imported row in our unit when its report unit is not one we offer", () => {
    expect(labEntryShown({ ...hb, value: "89", reportedValue: "8.9", reportedUnit: "g%" }))
      .toEqual({ value: "89", unit: "g/L", converted: false })
  })
})

describe("a scan review row", () => {
  const read = { test: "Haemoglobin (Hb)", value: "89", unit: "g/L", sourceValue: "8.9", sourceUnit: "g/dl", confident: true }

  it("shows the printed value in the printed unit, as one of ours", () => {
    expect(scannedShown(read)).toEqual({ value: "8.9", unit: "g/dL", known: true, converted: true })
  })

  it("asks for a unit nobody recognised, and converts once one is chosen", () => {
    const unknown = { test: "Haemoglobin (Hb)", value: "8.9", unit: "g%", sourceValue: "8.9", sourceUnit: "g%", confident: false }
    expect(scannedShown(unknown)).toMatchObject({ unit: "g%", known: false, converted: false })
    expect(withScannedEntry(unknown, "8.9", "g/dL")).toMatchObject({ value: "89", unit: "g/L", confident: true })
  })

  it("is saved in our unit with the printed value kept", () => {
    expect(scannedToResult({ ...read, conversionStatus: "converted" }))
      .toEqual({ test: "Haemoglobin (Hb)", value: "89", unit: "g/L", reportedValue: "8.9", reportedUnit: "g/dL" })
  })
})

describe("an imported row edited in our unit", () => {
  it("keeps the laboratory's own report unit as provenance", () => {
    const imported = { test: "Haemoglobin (Hb)", value: "89", unit: "g/L", reportedValue: "8.9", reportedUnit: "g%" }
    expect(withLabEntry(imported, "90", "g/L")).toEqual({ ...imported, value: "90" })
  })

  it("is no longer unconverted once its value is confirmed in our unit, so it is flagged and read again", () => {
    const scanned = { test: "Potassium (K⁺)", value: "6.8", unit: "mm/x", reportedValue: "6.8", reportedUnit: "mm/x", unconverted: true as const }
    expect(withLabEntry(scanned, "6.8", "mmol/L"))
      .toEqual({ test: "Potassium (K⁺)", value: "6.8", unit: "mmol/L", reportedValue: "6.8", reportedUnit: "mm/x" })
  })
})
