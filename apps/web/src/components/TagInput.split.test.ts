import { describe, expect, it } from "vitest"
import { splitFreeText } from "./TagInput"

describe("free text cut at its commas (10.9.0)", () => {
  it("makes an entry of each part, but keeps a decimal comma in its number", () => {
    expect(splitFreeText("хипертония, диабет, астма")).toEqual(["хипертония", " диабет", " астма"])
    expect(splitFreeText("Аспирин 0,5 g, Метформин 500 mg")).toEqual(["Аспирин 0,5 g", " Метформин 500 mg"])
    // Typed so far: a comma after a digit waits for the next character.
    expect(splitFreeText("Аспирин 0,")).toEqual(["Аспирин 0,"])
    expect(splitFreeText("Аспирин 0, ")).toEqual(["Аспирин 0", " "])
  })
})
