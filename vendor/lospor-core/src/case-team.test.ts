import { describe, expect, it } from "vitest"
import { caseTeamLabel } from "./case-team"

describe("who is on a case, on the dashboard row (10.9.0)", () => {
  it("names the doctor, then the nurses", () => {
    expect(caseTeamLabel("Иван Иванов", ["Мария Петрова"], "bg")).toBe("Иван Иванов · сестра Мария Петрова")
    expect(caseTeamLabel("Ivan Ivanov", ["A", "B"], "en")).toBe("Ivan Ivanov · nurses A, B")
  })
  it("leaves out whoever is not there", () => {
    expect(caseTeamLabel("Иван Иванов", [], "bg")).toBe("Иван Иванов")
    expect(caseTeamLabel(null, ["Мария"], "bg")).toBe("сестра Мария")
    expect(caseTeamLabel(" ", [null, ""], "en")).toBe("")
  })
})
