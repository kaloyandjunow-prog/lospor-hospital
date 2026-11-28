// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { HospitalPatientReference } from "./HospitalPatientReference"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }))

describe("HospitalPatientReference", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows only the masked server identifier", () => {
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={vi.fn()} />)
    expect(screen.getByTestId("masked-patient-identifier").textContent).toBe("00****45")
    expect(document.body.textContent).not.toContain("00012345")
  })

  it("requires a review and explicit confirmation before relinking", async () => {
    const onRelink = vi.fn(async () => ({ ok: true as const }))
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={onRelink} />)

    fireEvent.click(screen.getByRole("button", { name: "correct" }))
    fireEvent.change(screen.getByLabelText("newNumber"), { target: { value: "NEW-00099" } })
    fireEvent.change(screen.getByLabelText("repeatNumber"), { target: { value: "NEW-00099" } })
    fireEvent.click(screen.getByRole("button", { name: "review" }))

    expect(onRelink).not.toHaveBeenCalled()
    expect(screen.getByRole("alertdialog")).toBeTruthy()
    // Confirmation deliberately does not echo the raw number.
    expect(screen.getByRole("alertdialog").textContent).not.toContain("NEW-00099")

    fireEvent.change(screen.getByLabelText("reason"), { target: { value: "wrong ward list" } })
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "confirm" })) })
    expect(onRelink).toHaveBeenCalledWith("NEW-00099", "wrong ward list")
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })

  it("keeps the correction available for retry when relinking fails", async () => {
    const onRelink = vi.fn(async () => ({ ok: false as const, error: "retry safely" }))
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={onRelink} />)

    fireEvent.click(screen.getByRole("button", { name: "correct" }))
    fireEvent.change(screen.getByLabelText("newNumber"), { target: { value: "NEW-00099" } })
    fireEvent.change(screen.getByLabelText("repeatNumber"), { target: { value: "NEW-00099" } })
    fireEvent.click(screen.getByRole("button", { name: "review" }))
    fireEvent.change(screen.getByLabelText("reason"), { target: { value: "wrong ward list" } })
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "confirm" })) })

    expect(screen.getByRole("alert").textContent).toBe("retry safely")
    expect(screen.getByRole("alertdialog")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "back" }))
    expect((screen.getByLabelText("newNumber") as HTMLInputElement).value).toBe("NEW-00099")
  })

  it("does not offer confirmation or call PATCH when the two entries differ", () => {
    const onRelink = vi.fn()
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={onRelink} />)
    fireEvent.click(screen.getByRole("button", { name: "correct" }))
    fireEvent.change(screen.getByLabelText("newNumber"), { target: { value: "NEW-00099" } })
    fireEvent.change(screen.getByLabelText("repeatNumber"), { target: { value: "NEW-00098" } })
    fireEvent.click(screen.getByRole("button", { name: "review" }))

    expect(screen.getByRole("alert").textContent).toBe("mismatch")
    expect(screen.queryByRole("alertdialog")).toBeNull()
    expect(onRelink).not.toHaveBeenCalled()
  })

  it("says a mistyped ЕГН is wrong while it is typed and never sends it", async () => {
    const onAddEgn = vi.fn(async () => ({ ok: true as const }))
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={vi.fn()} onAddEgn={onAddEgn} />)
    const input = screen.getByTestId("add-patient-egn")

    fireEvent.change(input, { target: { value: "750101" } })
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.change(input, { target: { value: "7503169260" } })
    expect(screen.getByRole("alert").textContent).toBe("egnInvalid")
    expect((screen.getByRole("button", { name: "egnAdd" }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(input, { target: { value: "750101" } })
    fireEvent.blur(input)
    expect(screen.getByRole("alert").textContent).toBe("egnIncomplete")
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "egnAdd" })) })
    expect(onAddEgn).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: "7501010010" } })
    expect(screen.queryByRole("alert")).toBeNull()
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "egnAdd" })) })
    expect(onAddEgn).toHaveBeenCalledWith("7501010010", "EGN")
  })

  it("warns that the number does not look like an ЕГН, but never refuses a digit: it may be an ЛНЧ", () => {
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={vi.fn()} onAddEgn={vi.fn(async () => ({ ok: true as const }))} />)
    const input = screen.getByTestId("add-patient-egn") as HTMLInputElement
    fireEvent.change(input, { target: { value: "7513" } })
    expect(input.value).toBe("7513")
    expect(screen.getByTestId("egn-typing-refused").textContent).toBe("egnTypeMonth")
    fireEvent.change(input, { target: { value: "" } })
    fireEvent.change(input, { target: { value: "75124" } })          // a day starting with 4
    expect(input.value).toBe("75124")
    expect(screen.getByTestId("egn-typing-refused").textContent).toBe("egnTypeDay")
    fireEvent.change(input, { target: { value: "7512" } })
    expect(screen.queryByTestId("egn-typing-refused")).toBeNull()
    // Nothing about ЕГН/ЛНЧ is offered for an ordinary number.
    expect(screen.queryByTestId("add-egn-kind")).toBeNull()
  })

    it("adds an ЛНЧ with its kind: the switch appears only when the number looks like one", async () => {
    const onAddEgn = vi.fn(async () => ({ ok: true as const }))
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={vi.fn()} onAddEgn={onAddEgn} />)
    const input = screen.getByTestId("add-patient-egn") as HTMLInputElement
    fireEvent.change(input, { target: { value: "7111042922" } })        // wrong as both: no switch, just invalid
    expect(screen.queryByTestId("add-egn-kind")).toBeNull()
    expect(screen.getByRole("alert").textContent).toBe("egnInvalid")
    fireEvent.change(input, { target: { value: "7111042925" } })        // a valid ЛНЧ, not an ЕГН
    expect(screen.getByTestId("egn-looks-other").textContent).toContain("egnLooksLnchHint")
    expect(screen.getByTestId("add-egn-kind")).toBeTruthy()
    expect(screen.queryByRole("alert")).toBeNull()
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "egnAdd" })) })
    expect(onAddEgn).not.toHaveBeenCalled()                             // still an ЕГН until the clinician says otherwise
    fireEvent.click(screen.getByTestId("add-egn-kind-lnch"))
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "egnAdd" })) })
    expect(onAddEgn).toHaveBeenCalledWith("7111042925", "LNCH")
  })

    it("adds an ЕГН as an ЕГН by default", async () => {
    const onAddEgn = vi.fn(async () => ({ ok: true as const }))
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={vi.fn()} onAddEgn={onAddEgn} />)
    fireEvent.change(screen.getByTestId("add-patient-egn"), { target: { value: "7501010010" } })
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "egnAdd" })) })
    expect(onAddEgn).toHaveBeenCalledWith("7501010010", "EGN")
  })

  it("labels the person's recorded number with its kind", () => {
    const { rerender } = render(<HospitalPatientReference maskedIdentifier="00****45" personMaskedIdentifier="71******25" personIdentifierType="LNCH" onRelink={vi.fn()} />)
    expect(screen.getByTestId("patient-person-kind").textContent).toBe("egnKindLnch")
    rerender(<HospitalPatientReference maskedIdentifier="00****45" personMaskedIdentifier="75******18" personIdentifierType="EGN" onRelink={vi.fn()} />)
    expect(screen.getByTestId("patient-person-kind").textContent).toBe("egnKindEgn")
  })

  it("can go back to ЕГН once ЛНЧ is chosen, and says when the number is really an ЕГН", () => {
    render(<HospitalPatientReference maskedIdentifier="00****45" onRelink={vi.fn()} onAddEgn={vi.fn(async () => ({ ok: true as const }))} />)
    fireEvent.change(screen.getByTestId("add-patient-egn"), { target: { value: "7111042925" } })
    fireEvent.click(screen.getByTestId("add-egn-kind-lnch"))
    expect(screen.getByTestId("add-egn-kind-lnch").getAttribute("aria-checked")).toBe("true")
    fireEvent.change(screen.getByTestId("add-patient-egn"), { target: { value: "7501020018" } })
    expect(screen.getByTestId("egn-looks-other").textContent).toContain("egnLooksEgn")
    fireEvent.click(screen.getByTestId("egn-switch-kind"))
    expect(screen.queryByTestId("add-egn-kind")).toBeNull()          // an ordinary ЕГН again: nothing to choose
  })

})
