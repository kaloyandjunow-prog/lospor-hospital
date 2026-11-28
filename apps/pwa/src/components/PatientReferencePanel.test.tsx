import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import { TextInput } from "react-native"
import { getByText, pressByText, render } from "@/test/render"
import { PatientReferencePanel } from "./PatientReferencePanel"
import { departmentYear } from "@/lib/iz-year"

// The year suggestion is asked of the server only in January and February.
vi.mock("@/lib/api", () => ({ apiFetch: vi.fn(async () => ({ ok: false, json: async () => null })) }))

describe("PatientReferencePanel", () => {
  it("shows only the masked reference until a deliberate correction", () => {
    const tree = render(
      <PatientReferencePanel
        reference={{ id: "link-1", maskedIdentifier: "HO•••11" }}
        language="en"
        onRelink={vi.fn()}
      />,
    )
    expect(getByText(tree, "HO•••11")).toBeTruthy()
    expect(JSON.stringify(tree.toJSON())).not.toContain("HOSP-RAW")
  })

  it("keeps correction unavailable for a finalised case", () => {
    const tree = render(
      <PatientReferencePanel
        reference={{ id: "link-1", maskedIdentifier: "HO•••11" }}
        language="en"
        allowCorrection={false}
        onRelink={vi.fn()}
      />,
    )
    expect(getByText(tree, "HO•••11")).toBeTruthy()
    expect(() => getByText(tree, "Correct patient link")).toThrow()
  })

  it("does not call the API callback unless both protected entries match", async () => {
    const onRelink = vi.fn(async () => {})
    const tree = render(
      <PatientReferencePanel
        reference={{ id: "link-1", maskedIdentifier: "HO•••11" }}
        language="en"
        onRelink={onRelink}
      />,
    )
    pressByText(tree, "Correct patient link")
    const inputs = tree.root.findAllByType(TextInput)
    // Two protected number entries and a reason. The reason is deliberately not
    // secureTextEntry: it is recorded in the audit log and is not a secret.
    expect(inputs).toHaveLength(3)
    expect(inputs.slice(0, 2).every(input => input.props.secureTextEntry === true)).toBe(true)
    expect(inputs[2].props.secureTextEntry).toBeUndefined()
    act(() => {
      inputs[0].props.onChangeText("HOSP-NEW-1")
      inputs[1].props.onChangeText("HOSP-NEW-2")
      inputs[2].props.onChangeText("admitted under the wrong number")
    })
    pressByText(tree, "Confirm change")
    expect(onRelink).not.toHaveBeenCalled()
    expect(getByText(tree, "The two hospital patient numbers do not match.")).toBeTruthy()

    act(() => inputs[1].props.onChangeText("HOSP-NEW-1"))
    await act(async () => { pressByText(tree, "Confirm change") })
    expect(onRelink).toHaveBeenCalledOnce()
    expect(onRelink).toHaveBeenCalledWith("HOSP-NEW-1", "admitted under the wrong number")
  })
  it("says a mistyped ЕГН is wrong while it is typed and never sends it", async () => {
    const onAddEgn = vi.fn(async () => {})
    const tree = render(
      <PatientReferencePanel
        reference={{ id: "link-1", maskedIdentifier: "HO•••11" }}
        language="bg"
        onRelink={vi.fn()}
        onAddEgn={onAddEgn}
      />,
    )
    const input = () => tree.root.findByProps({ testID: "add-patient-egn" })
    act(() => input().props.onChangeText("750101"))
    expect(() => getByText(tree, "ЕГН има 10 цифри.")).toThrow()
    act(() => input().props.onChangeText("7503169260"))
    expect(getByText(tree, "Това не е валидно ЕГН. Проверете цифрите.")).toBeTruthy()
    await act(async () => { pressByText(tree, "Добави ЕГН/ЛНЧ") })
    expect(onAddEgn).not.toHaveBeenCalled()
    act(() => { input().props.onChangeText("750101"); input().props.onBlur() })
    expect(getByText(tree, "ЕГН има 10 цифри.")).toBeTruthy()
    act(() => input().props.onChangeText("7501010010"))
    await act(async () => { pressByText(tree, "Добави ЕГН/ЛНЧ") })
    expect(onAddEgn).toHaveBeenCalledWith("7501010010", "EGN")
  })

  it("adds an ЛНЧ with its kind: the switch appears only when the number looks like one", async () => {
    const onAddEgn = vi.fn(async () => {})
    const tree = render(<PatientReferencePanel reference={{ id: "link-1", maskedIdentifier: "HO•••11" }} language="en" onRelink={vi.fn()} onAddEgn={onAddEgn} />)
    const input = () => tree.root.findByProps({ testID: "add-patient-egn" })
    const has = (testID: string) => tree.root.findAll(node => node.props.testID === testID).length > 0
    act(() => input().props.onChangeText("7111042922"))                   // wrong as both: no switch
    expect(has("add-egn-kind")).toBe(false)
    expect(getByText(tree, "This is not a valid ЕГН. Check the digits.")).toBeTruthy()
    act(() => input().props.onChangeText("7111042925"))                   // a valid ЛНЧ, not an ЕГН
    expect(getByText(tree, "This might be an ЛНЧ number and not an ЕГН.")).toBeTruthy()
    expect(has("add-egn-kind")).toBe(true)
    await act(async () => { pressByText(tree, "Add ЕГН/ЛНЧ") })
    expect(onAddEgn).not.toHaveBeenCalled()                               // still an ЕГН until the clinician says otherwise
    act(() => tree.root.findByProps({ testID: "add-egn-kind-lnch" }).props.onPress())
    await act(async () => { pressByText(tree, "Add ЕГН/ЛНЧ") })
    expect(onAddEgn).toHaveBeenCalledWith("7111042925", "LNCH")
  })

    it("labels the recorded number with its kind", () => {
    const lnch = render(<PatientReferencePanel reference={{ id: "l", maskedIdentifier: "HO•••11", personMaskedIdentifier: "71******25", personIdentifierType: "LNCH" }} language="en" onRelink={vi.fn()} />)
    expect(lnch.root.findByProps({ testID: "patient-egn-masked" }).props.children.join("")).toBe("ЛНЧ 71******25")
    const egn = render(<PatientReferencePanel reference={{ id: "l", maskedIdentifier: "HO•••11", personMaskedIdentifier: "75******18", personIdentifierType: "EGN" }} language="en" onRelink={vi.fn()} />)
    expect(egn.root.findByProps({ testID: "patient-egn-masked" }).props.children.join("")).toBe("ЕГН 75******18")
  })

  it("warns that the number does not look like an ЕГН, but never refuses a digit: it may be an ЛНЧ", () => {
    const tree = render(<PatientReferencePanel reference={{ id: "link-1", maskedIdentifier: "HO•••11" }} language="en" onRelink={vi.fn()} onAddEgn={vi.fn(async () => {})} />)
    const input = () => tree.root.findByProps({ testID: "add-patient-egn" })
    act(() => input().props.onChangeText("7513"))
    expect(input().props.value).toBe("7513")
    expect(getByText(tree, "No such month: the month digits are 01-12, 21-32 or 41-52.")).toBeTruthy()
    act(() => input().props.onChangeText("7512"))
    expect(() => getByText(tree, "No such month: the month digits are 01-12, 21-32 or 41-52.")).toThrow()
  })

    it("offers last year for the corrected number, and sends it only when chosen", async () => {
    const onRelink = vi.fn(async () => {})
    const tree = render(
      <PatientReferencePanel reference={{ id: "link-1", maskedIdentifier: "HO•••11" }} language="en" onRelink={onRelink} />,
    )
    pressByText(tree, "Correct patient link")
    const inputs = tree.root.findAllByType(TextInput)
    expect(tree.root.findAllByProps({ testID: "iz-year-choice" })).toHaveLength(0)
    act(() => {
      inputs[0].props.onChangeText("43233")
      inputs[1].props.onChangeText("43233")
      inputs[2].props.onChangeText("filed under the wrong year")
    })
    const lastYear = departmentYear() - 1
    act(() => tree.root.findByProps({ testID: `iz-year-${lastYear}` }).props.onPress())
    await act(async () => { pressByText(tree, "Confirm change") })
    expect(onRelink).toHaveBeenCalledWith("43233", "filed under the wrong year", lastYear)
  })

  it("says when a number chosen as ЛНЧ is really an ЕГН, and goes back", () => {
    const tree = render(<PatientReferencePanel reference={{ id: "link-1", maskedIdentifier: "HO•••11" }} language="bg" onRelink={vi.fn()} onAddEgn={vi.fn(async () => {})} />)
    const input = () => tree.root.findByProps({ testID: "add-patient-egn" })
    act(() => input().props.onChangeText("7111042925"))
    act(() => tree.root.findByProps({ testID: "add-egn-kind-lnch" }).props.onPress())
    act(() => input().props.onChangeText("7501020018"))
    expect(getByText(tree, "Идентификационният номер е с вид на ЕГН, смени режима.")).toBeTruthy()
    act(() => tree.root.findByProps({ testID: "add-patient-egn-switch-kind" }).props.onPress())
    expect(tree.root.findAll(node => node.props.testID === "add-egn-kind").length).toBe(0)
  })

})
