import { createCipheriv, randomBytes } from "node:crypto"
import { describe, expect, it } from "vitest"
import {
  caseExportPseudonym,
  decryptPatientIdentifier,
  encryptPatientIdentifier,
  identifierYearFor,
  maskPatientIdentifier,
  normalizePatientIdentifier,
  patientExportPseudonym,
  patientIdentifierHash,
} from "./patient-identity"

const identityKey = randomBytes(32).toString("base64")
const pseudonymKey = randomBytes(32).toString("base64")

/**
 * A version 1 ciphertext: AES-256-GCM with no additional authenticated data,
 * exactly as rows already on an appliance were written. Reproduced here rather
 * than kept as a code path, so nothing can accidentally write one again.
 */
function legacyEncrypt(value: string, keyBase64: string) {
  const nonce = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(keyBase64, "base64"), nonce)
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return {
    ciphertext: ciphertext.toString("base64"),
    nonce: nonce.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
  }
}

describe("hospital patient identity", () => {
  it("normalizes equivalent identifiers without removing leading zeroes", () => {
    expect(normalizePatientIdentifier("  00 ab  12 ")).toBe("00 AB 12")
    expect(normalizePatientIdentifier("００ab")).toBe("00AB")
  })

  it("links equal identifiers only inside the same institution", () => {
    const normalized = normalizePatientIdentifier("000123-A")
    expect(patientIdentifierHash("hospital-a", normalized, {}, identityKey))
      .toBe(patientIdentifierHash("hospital-a", "000123-A", {}, identityKey))
    expect(patientIdentifierHash("hospital-a", normalized, {}, identityKey))
      .not.toBe(patientIdentifierHash("hospital-b", normalized, {}, identityKey))
  })

  it("keeps the two numbering spaces apart", () => {
    // A record number and a national identifier can be the same digits. Under
    // one digest they would be one row, and two patients would become one.
    const digits = "8001015555"
    expect(patientIdentifierHash("hospital-a", digits, { identifierType: "IZ" }, identityKey))
      .not.toBe(patientIdentifierHash("hospital-a", digits, { identifierType: "EGN" }, identityKey))
  })

  it("keeps the same record number in different years apart", () => {
    // ИЗ № restarts at 1 every January, so last year's 42 and this year's 42 are
    // different admissions. Unlike the type collision this one is certain: some
    // number collides every year.
    const number = "42"
    expect(patientIdentifierHash("hospital-a", number, { identifierType: "IZ", identifierYear: 2025 }, identityKey))
      .not.toBe(patientIdentifierHash("hospital-a", number, { identifierType: "IZ", identifierYear: 2026 }, identityKey))
  })

  it("gives a national identifier no year, because it is issued once for life", () => {
    expect(identifierYearFor("EGN", new Date("2026-03-04T00:00:00Z"))).toBe(0)
    expect(identifierYearFor("IZ", new Date("2026-03-04T00:00:00Z"))).toBe(2026)
  })

  it("still reproduces a version 1 digest for rows written before the type existed", () => {
    // Those rows are not rehashed -- doing so would mean decrypting every
    // stored identifier -- so the lookup has to be able to recompute what they
    // were keyed by.
    const digits = "000123-A"
    const v1 = patientIdentifierHash("hospital-a", digits, { hashVersion: 1 }, identityKey)

    expect(v1).not.toBe(patientIdentifierHash("hospital-a", digits, {}, identityKey))
    // Version 1 ignores the type entirely, which is why those rows can only
    // ever have been record numbers.
    expect(v1).toBe(
      patientIdentifierHash("hospital-a", digits, { identifierType: "EGN", hashVersion: 1 }, identityKey),
    )
  })

  const binding = { institutionId: "hospital-a", identifierHash: "hash-a" }

  it("encrypts identifiers with authenticated encryption", () => {
    const encrypted = encryptPatientIdentifier("000123-A", binding, identityKey)
    expect(encrypted.ciphertext).not.toContain("000123-A")
    expect(decryptPatientIdentifier(encrypted, { binding }, identityKey)).toBe("000123-A")
    expect(() => decryptPatientIdentifier(
      { ...encrypted, authTag: randomBytes(16).toString("base64") },
      { binding },
      identityKey,
    )).toThrow()
  })

  it("refuses a ciphertext moved onto another institution's link", () => {
    // GCM authenticates the ciphertext but not where it is stored, so without
    // this binding one row's encrypted identifier could be copied onto another
    // institution's row and would decrypt cleanly under the wrong identity.
    const encrypted = encryptPatientIdentifier("000123-A", binding, identityKey)
    expect(() => decryptPatientIdentifier(
      encrypted,
      { binding: { ...binding, institutionId: "hospital-b" } },
      identityKey,
    )).toThrow()
    expect(() => decryptPatientIdentifier(
      encrypted,
      { binding: { ...binding, identifierHash: "hash-b" } },
      identityKey,
    )).toThrow()
  })

  it("still reads rows written before the binding existed", () => {
    // Re-encrypting them would mean decrypting every patient identifier on the
    // appliance in order to write it back, which is a larger exposure than the
    // one the binding closes. Old rows keep keyVersion 1 and keep working.
    const legacy = legacyEncrypt("000123-A", identityKey)
    expect(decryptPatientIdentifier(legacy, { keyVersion: 1 }, identityKey))
      .toBe("000123-A")
  })

  it("will not read a bound row without being told the binding", () => {
    const encrypted = encryptPatientIdentifier("000123-A", binding, identityKey)
    expect(() => decryptPatientIdentifier(encrypted, { keyVersion: 2 }, identityKey))
      .toThrow(/binding is required/)
  })

  it("uses separate stable person and case pseudonym namespaces", () => {
    const person = patientExportPseudonym("hospital-a", "hash", pseudonymKey)
    expect(person).toHaveLength(64)
    expect(person).not.toBe(caseExportPseudonym("hospital-a", "hash", pseudonymKey))
  })

  it("returns a useful masked reference", () => {
    expect(maskPatientIdentifier("00012345")).toBe("00****45")
  })
})

describe("ЕГН check digit", () => {
  it("accepts a well-formed ЕГН, with or without spaces, and refuses a wrong digit or length", async () => {
    const { isValidEgn } = await import("./patient-identity")
    expect(isValidEgn("7501020018")).toBe(true)
    expect(isValidEgn("8805151235")).toBe(true)
    expect(isValidEgn("750102 0018")).toBe(true)
    expect(isValidEgn("7501020019")).toBe(false)
    expect(isValidEgn("750102001")).toBe(false)
    expect(isValidEgn("ABCDEFGHIJ")).toBe(false)
  })
})

describe("ЛНЧ check digit", () => {
  // 7111042925 is the example python-stdnum (bg.pnf) accepts; the same number with a wrong last digit is refused there too.
  it("accepts a well-formed ЛНЧ, with or without spaces, and refuses a wrong digit or length", async () => {
    const { isValidLnch } = await import("./patient-identity")
    expect(isValidLnch("7111042925")).toBe(true)
    expect(isValidLnch("711104 2925")).toBe(true)
    expect(isValidLnch("4123456786")).toBe(true)
    expect(isValidLnch("7111042922")).toBe(false)
    expect(isValidLnch("711104292")).toBe(false)
    expect(isValidLnch("71110429251")).toBe(false)
    expect(isValidLnch("ABCDEFGHIJ")).toBe(false)
  })

  it("is judged by the kind the clinician names, never by guessing from the digits", async () => {
    const { isValidNationalId } = await import("./patient-identity")
    // A valid ЕГН is not a valid ЛНЧ (its check digit is computed another way) and the other way round.
    expect(isValidNationalId("7501020018", "EGN")).toBe(true)
    expect(isValidNationalId("7501020018", "LNCH")).toBe(false)
    expect(isValidNationalId("7111042925", "LNCH")).toBe(true)
    expect(isValidNationalId("7111042925", "EGN")).toBe(false)
  })

  it("keeps an ЛНЧ apart from an ЕГН or a record number with the same digits", async () => {
    const options = { identifierYear: 0 }
    const key = Buffer.alloc(32, 9).toString("base64")
    const egn = patientIdentifierHash("inst", "7111042925", { ...options, identifierType: "EGN" }, key)
    const lnch = patientIdentifierHash("inst", "7111042925", { ...options, identifierType: "LNCH" }, key)
    expect(lnch).not.toBe(egn)
    expect(lnch).not.toBe(patientIdentifierHash("inst", "7111042925", { identifierType: "IZ", identifierYear: 2026 }, key))
    expect(identifierYearFor("LNCH", new Date("2026-06-01T00:00:00Z"))).toBe(0)
  })
})
