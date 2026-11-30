import { describe, expect, it } from "vitest"
import bg from "../../messages/bg.json"
import en from "../../messages/en.json"

type Messages = { preop: { historySection: string; historyCardTitle: string } }

describe("the names of the two history cards (10.9.0)", () => {
  it("are Comorbidities and Anamnesis, in both languages", () => {
    expect((en as unknown as Messages).preop.historySection).toBe("Comorbidities")
    expect((en as unknown as Messages).preop.historyCardTitle).toBe("Anamnesis")
    expect((bg as unknown as Messages).preop.historySection).toBe("Придружаващи заболявания")
    expect((bg as unknown as Messages).preop.historyCardTitle).toBe("Анамнеза")
  })
})
