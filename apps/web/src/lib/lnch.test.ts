import { describe, expect, it } from "vitest"
import { acceptLnchTyping, acceptNationalIdTyping, isValidLnchChecksum, lnchFieldIssue, looksLikeOtherKind } from "./lnch"
import { nationalIdForCreate, validNationalIdOrNull } from "./egn-field"

// 7111042925 is the example python-stdnum (bg.pnf) accepts as a valid ЛНЧ; 7501020018 is a valid ЕГН.
describe("ЛНЧ check digit", () => {
  it("accepts a well-formed ЛНЧ and refuses a wrong digit, length or letters", () => {
    expect(isValidLnchChecksum("7111042925")).toBe(true)
    expect(isValidLnchChecksum("711104 2925")).toBe(true)
    expect(isValidLnchChecksum("4123456786")).toBe(true)
    expect(isValidLnchChecksum("7111042922")).toBe(false)
    expect(isValidLnchChecksum("711104292")).toBe(false)
    expect(isValidLnchChecksum("ABCDEFGHIJ")).toBe(false)
  })
  it("is not the ЕГН check: a valid ЕГН is not a valid ЛНЧ, and the other way round", () => {
    expect(isValidLnchChecksum("7501020018")).toBe(false)
  })
})

describe("what is wrong with an ЛНЧ while it is typed", () => {
  it("says nothing until ten digits, then judges the check digit; incomplete only once the field is left", () => {
    expect(lnchFieldIssue("", true)).toBeNull()
    expect(lnchFieldIssue("71110", false)).toBeNull()
    expect(lnchFieldIssue("71110", true)).toBe("incomplete")
    expect(lnchFieldIssue("7111042925", true)).toBeNull()
    expect(lnchFieldIssue("7111042922", false)).toBe("invalid")
    expect(lnchFieldIssue("71110429A5", false)).toBe("invalid")
  })
  it("takes digits only, ten at most, and refuses nothing for a date: there is none in it", () => {
    expect(acceptLnchTyping("71a1 10-42925999")).toBe("7111042925")
    // Month digits that an ЕГН would refuse (13, 53) are ordinary in an ЛНЧ.
    expect(acceptLnchTyping("7513")).toBe("7513")
    expect(acceptLnchTyping("7553")).toBe("7553")
  })
})

describe("the number a new case is created with", () => {
  it("sends an ЛНЧ valid for the kind chosen, and says which kind", () => {
    expect(nationalIdForCreate("7111042925", "LNCH")).toEqual({ send: "7111042925", kind: "LNCH", dropped: false })
    expect(nationalIdForCreate("7501020018")).toEqual({ send: "7501020018", kind: "EGN", dropped: false })
  })
  it("never sends a number valid only for the other kind: it is dropped, and the field has said why", () => {
    expect(nationalIdForCreate("7501020018", "LNCH")).toEqual({ send: undefined, kind: "LNCH", dropped: true })
    expect(nationalIdForCreate("7111042925", "EGN")).toEqual({ send: undefined, kind: "EGN", dropped: true })
    expect(validNationalIdOrNull("7111042925", "EGN")).toBeNull()
    expect(validNationalIdOrNull("7111042925", "LNCH")).toBe("7111042925")
  })
})

describe("telling an ЕГН from an ЛНЧ", () => {
  it("says an ЛНЧ entered as an ЕГН is an ЛНЧ, and an ЕГН entered as an ЛНЧ is an ЕГН", () => {
    expect(looksLikeOtherKind("7111042925", "EGN")).toBe("LNCH")
    expect(looksLikeOtherKind("7501020018", "LNCH")).toBe("EGN")
  })
  it("says nothing for a number that is right for its kind, unfinished, or wrong as both", () => {
    expect(looksLikeOtherKind("7501020018", "EGN")).toBeNull()      // valid as an ЕГН only
    expect(looksLikeOtherKind("7111042925", "LNCH")).toBeNull()     // valid as an ЛНЧ only
    expect(looksLikeOtherKind("71110", "EGN")).toBeNull()
    expect(looksLikeOtherKind("7111042922", "EGN")).toBeNull()
    expect(looksLikeOtherKind("", "LNCH")).toBeNull()
  })
  it("never refuses a digit: the kind is not chosen up front, so a number that cannot be an ЕГН may be an ЛНЧ", () => {
    expect(acceptNationalIdTyping("EGN", "", "4123456786")).toEqual({ value: "4123456786", reason: "old" })
    expect(acceptNationalIdTyping("EGN", "751", "7513")).toEqual({ value: "7513", reason: "month" })
    expect(acceptNationalIdTyping("EGN", "75", "751")).toEqual({ value: "751", reason: null })
    // Digits only and ten at most, for either kind.
    expect(acceptNationalIdTyping("EGN", "", "75a03 169263999").value).toBe("7503169263")
    expect(acceptNationalIdTyping("LNCH", "", "7513").reason).toBeNull()
  })


  it("gives the hint to a number valid as both, in either mode: nothing in the digits can tell", () => {
    expect(looksLikeOtherKind("7501020070", "EGN")).toBe("LNCH")
    expect(looksLikeOtherKind("7501020070", "LNCH")).toBe("EGN")
  })
})
