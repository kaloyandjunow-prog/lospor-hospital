import { describe, expect, it } from "vitest"
import en from "../../../messages/en.json"
import bg from "../../../messages/bg.json"
import { INTRAOP_ISSUE_KEYS } from "./intraop-issue-copy"

const lookup = (messages: unknown, path: string) => path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], messages)

describe("what blocks leaving intraop is said in words, in both languages (10.9.0)", () => {
  it("names an unconfirmed stop, an entry after the end and something still running", () => {
    for (const code of ["unconfirmed_stops", "entries_after_case_end", "running_at_case_end"] as const) {
      const key = INTRAOP_ISSUE_KEYS[code]
      expect(key, code).toBeTruthy()
      expect(typeof lookup(en, key!), `en ${code}`).toBe("string")
      expect(typeof lookup(bg, key!), `bg ${code}`).toBe("string")
    }
  })
})
