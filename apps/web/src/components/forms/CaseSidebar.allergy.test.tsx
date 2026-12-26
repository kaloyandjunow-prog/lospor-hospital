import { expect, it } from "vitest"
import { sidebarPatientOf } from "./CaseSidebar"

it("reads allergies stored as a list or as text (10.18.0)", () => {
  const names = (allergyDetails: unknown) => sidebarPatientOf({ allergies: true, allergyDetails } as never, "bg")?.allergyDetails
  expect(names([{ label: "Хепарин" }])).toEqual(["Хепарин"])
  expect(names("[{\"label\":\"Хепарин\",\"atcCode\":\"B01AB01\"}]")).toEqual(["Хепарин"])
  expect(names("пеницилин")).toEqual(["пеницилин"])
  expect(names(null)).toEqual([])
})
