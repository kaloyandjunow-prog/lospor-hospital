import { randomBytes } from "node:crypto"
import { beforeAll, describe, expect, it } from "vitest"
import { EHR_NATIONAL_ID_ITEM_KEY, fhirNationalId, maskedImportNationalId, openImportNationalId, sealImportNationalId, sexFromEgn } from "./ehr-national-id"

beforeAll(() => {
  process.env.HOSPITAL_PATIENT_HMAC_KEY = randomBytes(32).toString("base64")
  process.env.HOSPITAL_PATIENT_ENCRYPTION_KEY = randomBytes(32).toString("base64")
})

const SYSTEM = "https://his.example/ids/egn"
// A man (ninth digit 0) and a woman (ninth digit 1), both valid.
const MAN = "7503169269"
const WOMAN = "7501020018"

describe("the ЕГН in a hospital system's patient", () => {
  it("is read from the identifier under the configured system, when it is a valid ЕГН", () => {
    const patient = { identifier: [{ system: "https://his.example/ids/iz", value: "123" }, { system: SYSTEM, value: " 7503169269 " }] }
    expect(fhirNationalId(patient, SYSTEM)).toBe(MAN)
  })

  it("is not guessed: another system, an invalid number, no system configured or no identifiers give nothing", () => {
    expect(fhirNationalId({ identifier: [{ system: "https://other", value: MAN }] }, SYSTEM)).toBeNull()
    expect(fhirNationalId({ identifier: [{ system: SYSTEM, value: "7501020019" }] }, SYSTEM)).toBeNull()
    expect(fhirNationalId({ identifier: [{ system: SYSTEM, value: MAN }] }, null)).toBeNull()
    expect(fhirNationalId({}, SYSTEM)).toBeNull()
    expect(fhirNationalId(null, SYSTEM)).toBeNull()
  })
})

describe("the sex an ЕГН records", () => {
  it("is a man for an even ninth digit and a woman for an odd one, and nothing for an invalid number", () => {
    expect(sexFromEgn(MAN)).toBe("MALE")
    expect(sexFromEgn(WOMAN)).toBe("FEMALE")
    expect(sexFromEgn("7501020019")).toBeNull()
    expect(sexFromEgn(null)).toBeNull()
  })
})

describe("a staged ЕГН", () => {
  it("is sealed: opens only for its institution and shows only its masked form", () => {
    const sealed = sealImportNationalId("inst-1", MAN)!
    expect(JSON.stringify(sealed)).not.toContain(MAN)
    expect(maskedImportNationalId(sealed)).toMatch(/^75\*+69$/)
    expect(openImportNationalId("inst-1", sealed)).toBe(MAN)
    expect(openImportNationalId("inst-2", sealed)).toBeNull()
  })

  it("refuses to seal what is not an ЕГН, and to open what was altered", () => {
    expect(sealImportNationalId("inst-1", "7501020019")).toBeNull()
    const sealed = sealImportNationalId("inst-1", MAN)!
    expect(openImportNationalId("inst-1", { ...sealed, ciphertext: Buffer.from("tampered").toString("base64") })).toBeNull()
    expect(openImportNationalId("inst-1", null)).toBeNull()
    expect(openImportNationalId("inst-1", { masked: "75****18" })).toBeNull()
  })

  it("is its own item of the import, so accepting or declining it is recorded like any other", () => {
    expect(EHR_NATIONAL_ID_ITEM_KEY).toBe("identity:nationalId")
  })
})
