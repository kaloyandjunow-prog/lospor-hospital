// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { useForm, useWatch } from "react-hook-form"
import { describe, expect, it, vi } from "vitest"
import { PatientEgnField } from "./PatientEgnField"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "bg" }))

function Harness() {
  const { register, control } = useForm<{ patientNationalId?: string }>()
  const value = useWatch({ control, name: "patientNationalId" })
  return <PatientEgnField registration={register("patientNationalId")} value={value} />
}

describe("PatientEgnField", () => {
  it("shows a wrong ЕГН as it is typed, before the form is left", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" })
    fireEvent.change(input, { target: { value: "7503169260" } })
    expect(screen.getByRole("alert").textContent).toBe("egnInvalid")
    expect(input.getAttribute("aria-invalid")).toBe("true")
  })

  it("waits for the field to be left before calling a short ЕГН unfinished", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" })
    fireEvent.change(input, { target: { value: "750101" } })
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.blur(input)
    expect(screen.getByRole("alert").textContent).toBe("egnIncomplete")
    fireEvent.change(input, { target: { value: "7501010010" } })
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("does not take a digit that makes the month or day impossible, and says why", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    fireEvent.change(input, { target: { value: "751" } })
    fireEvent.change(input, { target: { value: "7513" } })          // month 13
    expect(input.value).toBe("751")
    expect(screen.getByTestId("egn-typing-refused").textContent).toBe("egnTypeMonth")
    fireEvent.change(input, { target: { value: "7512" } })          // month 12 is fine, and the message goes
    expect(input.value).toBe("7512")
    expect(screen.queryByTestId("egn-typing-refused")).toBeNull()
    fireEvent.change(input, { target: { value: "75124" } })         // a day starting with 4
    expect(input.value).toBe("7512")
    expect(screen.getByTestId("egn-typing-refused").textContent).toBe("egnTypeDay")
  })

  it("refuses month 53, a 31st of April and a 29th of February in a year that has none", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    fireEvent.change(input, { target: { value: "057" } })           // 2005 month 7x
    expect(input.value).toBe("05")
    fireEvent.change(input, { target: { value: "75043" } })
    fireEvent.change(input, { target: { value: "750431" } })
    expect(input.value).toBe("75043")
    expect(screen.getByTestId("egn-typing-refused").textContent).toBe("egnTypeDate")
    fireEvent.change(input, { target: { value: "" } })
    fireEvent.change(input, { target: { value: "97022" } })
    fireEvent.change(input, { target: { value: "970229" } })        // 1997 is not a leap year
    expect(input.value).toBe("97022")
  })

  it("keeps the rest of a number when a digit in the middle is corrected to something impossible", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    fireEvent.change(input, { target: { value: "7503169263" } })
    fireEvent.change(input, { target: { value: "7513169263" } })
    expect(input.value).toBe("7503169263")
  })

  it("switches to ЛНЧ: ЕГН is the default, and an ЛНЧ is judged by its own check digit, not the date rules", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    expect(screen.getByTestId("egn-kind-egn").getAttribute("aria-checked")).toBe("true")
    fireEvent.click(screen.getByTestId("egn-kind-lnch"))
    expect(screen.getByTestId("egn-kind-lnch").getAttribute("aria-checked")).toBe("true")
    expect(screen.getByTestId("lnch-no-age-sex").textContent).toBe("lnchNoAgeSex")
    // Month 13 would be refused in an ЕГН; here it is just a digit.
    fireEvent.change(input, { target: { value: "7113" } })
    expect(input.value).toBe("7113")
    expect(screen.queryByTestId("egn-typing-refused")).toBeNull()
    fireEvent.change(input, { target: { value: "7111042922" } })
    expect(screen.getByRole("alert").textContent).toBe("lnchInvalid")
    fireEvent.change(input, { target: { value: "7111042925" } })
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("reports the kind it is switched to, and goes back to the date rules for an ЕГН", () => {
    const seen: string[] = []
    function Controlled() {
      const { register, control } = useForm<{ patientNationalId?: string }>()
      const value = useWatch({ control, name: "patientNationalId" })
      return <PatientEgnField registration={register("patientNationalId")} value={value} onKindChange={kind => seen.push(kind)} />
    }
    render(<Controlled />)
    fireEvent.click(screen.getByTestId("egn-kind-lnch"))
    fireEvent.click(screen.getByTestId("egn-kind-egn"))
    expect(seen).toEqual(["LNCH", "EGN"])
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    fireEvent.change(input, { target: { value: "7513" } })
    expect(input.value).toBe("751")
  })

  it("says a number that is an ЛНЧ, not an ЕГН, is an ЛНЧ, and switches the mode on the button", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    // A whole ЛНЧ pasted into the ЕГН field is kept, not cut at its first impossible digit.
    fireEvent.change(input, { target: { value: "7111042925" } })
    expect(input.value).toBe("7111042925")
    expect(screen.getByTestId("egn-looks-other").textContent).toContain("egnLooksLnch")
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.click(screen.getByTestId("egn-switch-kind"))
    expect(screen.getByTestId("egn-kind-lnch").getAttribute("aria-checked")).toBe("true")
    expect(screen.queryByTestId("egn-looks-other")).toBeNull()
    expect(input.value).toBe("7111042925")
  })

  it("says the opposite for an ЕГН entered as an ЛНЧ", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    fireEvent.click(screen.getByTestId("egn-kind-lnch"))
    fireEvent.change(input, { target: { value: "7501020018" } })
    expect(screen.getByTestId("egn-looks-other").textContent).toContain("egnLooksEgn")
  })

  it("tells a clinician typing an ЛНЧ key by key, and refused at a month, to try the ЛНЧ mode", () => {
    render(<Harness />)
    const input = screen.getByLabelText("egnKindLabel", { selector: "input" }) as HTMLInputElement
    fireEvent.change(input, { target: { value: "751" } })
    fireEvent.change(input, { target: { value: "7513" } })
    expect(screen.getByTestId("egn-try-lnch").textContent).toBe("egnTypeTryLnch")
  })
})
