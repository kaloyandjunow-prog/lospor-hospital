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

  it("adds an ЛНЧ with its kind, judged by the ЛНЧ check digit and not the date rules", async () => {
    const onAddEgn = vi.fn(async () => {})
    const tree = render(<PatientReferencePanel reference={{ id: "link-1", maskedIdentifier: "HO•••11" }} language="en" onRelink={vi.fn()} onAddEgn={onAddEgn} />)
    const input = () => tree.root.findByProps({ testID: "add-patient-egn" })
    act(() => tree.root.findByProps({ testID: "add-egn-kind-lnch" }).props.onPress())
    // Month 13 would be refused in an ЕГН; in an ЛНЧ it is only a digit.
    act(() => input().props.onChangeText("7113"))
    expect(input().props.value).toBe("7113")
    act(() => input().props.onChangeText("7111042922"))
    expect(getByText(tree, "This is not a valid ЛНЧ. Check the digits.")).toBeTruthy()
    await act(async () => { pressByText(tree, "Add ЕГН/ЛНЧ") })
    expect(onAddEgn).not.toHaveBeenCalled()
    act(() => input().props.onChangeText("7111042925"))
    await act(async () => { pressByText(tree, "Add ЕГН/ЛНЧ") })
    expect(onAddEgn).toHaveBeenCalledWith("7111042925", "LNCH")
  })

  it("labels the recorded number with its kind", () => {
    const lnch = render(<PatientReferencePanel reference={{ id: "l", maskedIdentifier: "HO•••11", personMaskedIdentifier: "71******25", personIdentifierType: "LNCH" }} language="en" onRelink={vi.fn()} />)
    expect(lnch.root.findByProps({ testID: "patient-egn-masked" }).props.children.join("")).toBe("ЛНЧ 71******25")
    const egn = render(<PatientReferencePanel reference={{ id: "l", maskedIdentifier: "HO•••11", personMaskedIdentifier: "75******18", personIdentifierType: "EGN" }} language="en" onRelink={vi.fn()} />)
    expect(egn.root.findByProps({ testID: "patient-egn-masked" }).props.children.join("")).toBe("ЕГН 75******18")
  })

  it("does not take a digit that makes the date of birth impossible, and says why", () => {
    const tree = render(
      <PatientReferencePanel
        reference={{ id: "link-1", maskedIdentifier: "HO•••11" }}
        language="en"
        onRelink={vi.fn()}
        onAddEgn={vi.fn(async () => {})}
      />,
    )
    const input = () => tree.root.findByProps({ testID: "add-patient-egn" })
    act(() => input().props.onChangeText("751"))
    act(() => input().props.onChangeText("7513"))                       // month 13
    expect(input().props.value).toBe("751")
    expect(getByText(tree, "No such month: the month digits are 01-12, 21-32 or 41-52.")).toBeTruthy()
    act(() => input().props.onChangeText("7512"))
    expect(input().props.value).toBe("7512")
    expect(() => getByText(tree, "No such month: the month digits are 01-12, 21-32 or 41-52.")).toThrow()
    act(() => input().props.onChangeText("75124"))                      // a day starting with 4
    expect(input().props.value).toBe("7512")
    expect(getByText(tree, "No such day in that month.")).toBeTruthy()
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

  it("says an ЛНЧ entered as an ЕГН is an ЛНЧ, with a switch, and does not call it a wrong ЕГН", async () => {
    const onAddEgn = vi.fn(async () => {})
    const tree = render(<PatientReferencePanel reference={{ id: "link-1", maskedIdentifier: "HO•••11" }} language="bg" onRelink={vi.fn()} onAddEgn={onAddEgn} />)
    act(() => tree.root.findByProps({ testID: "add-patient-egn" }).props.onChangeText("7111042925"))
    expect(getByText(tree, "Идентификационният номер е с вид на ЛНЧ, смени режима.")).toBeTruthy()
    expect(() => getByText(tree, "Това не е валидно ЕГН. Проверете цифрите.")).toThrow()
    act(() => tree.root.findByProps({ testID: "add-patient-egn-switch-kind" }).props.onPress())
    await act(async () => { pressByText(tree, "Добави ЕГН/ЛНЧ") })
    expect(onAddEgn).toHaveBeenCalledWith("7111042925", "LNCH")
  })
})
