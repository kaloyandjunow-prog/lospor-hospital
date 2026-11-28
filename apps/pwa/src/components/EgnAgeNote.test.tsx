import React from "react"
import { act, type ReactTestRenderer } from "react-test-renderer"
import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { render } from "@/test/render"
import { EgnAgeNote } from "./EgnAgeNote"

// A valid ЕГН for a date of birth: the first six digits, a serial, and the check digit by the official weights.
function egnFor(year: number, month: number, day: number): string {
  const yy = String(year % 100).padStart(2, "0")
  const nine = `${yy}${String(month + (year >= 2000 ? 40 : 0)).padStart(2, "0")}${String(day).padStart(2, "0")}000`
  const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6]
  const sum = nine.split("").reduce((total, digit, index) => total + Number(digit) * weights[index]!, 0)
  return `${nine}${sum % 11 === 10 ? 0 : sum % 11}`
}


// A valid ЕГН of a man (even ninth digit) or a woman (odd), born 1975-03-16.
function egnOf(sex: "MALE" | "FEMALE"): string {
  const nine = `75031690${sex === "MALE" ? 2 : 1}`
  const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6]
  const sum = nine.split("").reduce((total, digit, index) => total + Number(digit) * weights[index]!, 0)
  return `${nine}${sum % 11 === 10 ? 0 : sum % 11}`
}

type Api = { setValue: (field: keyof PreopFormInput, value: unknown) => void; values: () => Partial<PreopFormInput> }
function Harness({ defaults, onApi, language, onSwitchMode, discard }: { defaults?: Partial<PreopFormInput>; onApi: (api: Api) => void; language: string; onSwitchMode?: (mode: "ADULT" | "PEDIATRIC") => void; discard?: boolean }) {
  const { control, setValue, getValues } = useForm<PreopFormInput>({ defaultValues: defaults as PreopFormInput })
  useEffect(() => { onApi({ setValue: (field, value) => setValue(field, value as never), values: () => getValues() }) })
  return <EgnAgeNote control={control} setValue={setValue} language={language} onSwitchMode={onSwitchMode} modeSwitchWouldDiscard={() => discard === true} />
}

function mount(defaults?: Partial<PreopFormInput>, language = "en", extra: { onSwitchMode?: (mode: "ADULT" | "PEDIATRIC") => void; discard?: boolean } = {}) {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(Date.UTC(2026, 10, 24, 12)))
  const api: { current: Api | null } = { current: null }
  const tree: ReactTestRenderer = render(<Harness defaults={defaults} onApi={value => { api.current = value }} language={language} {...extra} />)
  return { api, tree }
}
const type = (api: { current: Api | null }, field: keyof PreopFormInput, value: unknown) => act(() => api.current!.setValue(field, value))
const has = (tree: ReactTestRenderer, testID: string) => tree.root.findAll(node => node.props.testID === testID).length > 0

describe("the age a valid ЕГН gives, on the phone", () => {
  afterEach(() => vi.useRealTimers())

  it("fills an empty adult age and says so", () => {
    const { api, tree } = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(api.current!.values().ageYears).toBe(51)
    expect(has(tree, "egn-age-applied")).toBe(true)
  })

  it("fills a paediatric age in months", () => {
    const { api } = mount({ clinicalMode: "PEDIATRIC" })
    type(api, "patientNationalId", egnFor(2025, 6, 1))
    expect(api.current!.values()).toMatchObject({ ageValue: 17, ageUnit: "MONTHS" })
  })

  it("never overwrites a typed age: it offers the ЕГН's", () => {
    const { api, tree } = mount({ clinicalMode: "ADULT", ageYears: 40 })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(api.current!.values().ageYears).toBe(40)
    expect(has(tree, "egn-age-differs")).toBe(true)
    act(() => tree.root.findByProps({ testID: "egn-age-use" }).props.onPress())
    expect(api.current!.values().ageYears).toBe(51)
  })

  it("never changes the mode: a child's ЕГН in an adult case only says so", () => {
    const { api, tree } = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnFor(2018, 3, 1))
    expect(api.current!.values().ageYears).toBeUndefined()
    expect(has(tree, "egn-age-other-mode")).toBe(true)
  })

  it("shows nothing for a wrong ЕГН", () => {
    const { api, tree } = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", "7523169264")
    expect(has(tree, "egn-age-applied") || has(tree, "egn-age-differs") || has(tree, "egn-age-other-mode")).toBe(false)
    expect(api.current!.values().ageYears).toBeUndefined()
  })

  it("fills an empty sex from the ЕГН and offers the ЕГН's when another was chosen", () => {
    const { api, tree } = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnOf("FEMALE"))
    expect(api.current!.values().sex).toBe("FEMALE")
    expect(has(tree, "egn-sex-applied")).toBe(true)
    const chosen = mount({ clinicalMode: "ADULT", sex: "MALE" })
    type(chosen.api, "patientNationalId", egnOf("FEMALE"))
    expect(chosen.api.current!.values().sex).toBe("MALE")
    act(() => chosen.tree.root.findByProps({ testID: "egn-sex-use" }).props.onPress())
    expect(chosen.api.current!.values().sex).toBe("FEMALE")
  })

  it("sets the child's age and the unit together", () => {
    const { api } = mount({ clinicalMode: "PEDIATRIC" })
    type(api, "patientNationalId", egnFor(2026, 11, 1))
    expect(api.current!.values()).toMatchObject({ ageValue: 23, ageUnit: "DAYS" })
  })

  it("reads nothing from an ЛНЧ, even one whose digits happen to pass the ЕГН check", () => {
    const { api, tree } = mount({ clinicalMode: "ADULT", patientNationalIdType: "LNCH" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(api.current!.values().ageYears).toBeUndefined()
    expect(api.current!.values().sex).toBeUndefined()
    expect(has(tree, "egn-age-applied") || has(tree, "egn-sex-applied")).toBe(false)
  })

  it("takes back the age and sex it read from digits when the number is switched to ЛНЧ, but keeps what the clinician typed", () => {
    const { api } = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnOf("FEMALE"))
    expect(api.current!.values()).toMatchObject({ ageYears: 51, sex: "FEMALE" })
    type(api, "patientNationalIdType", "LNCH")
    expect(api.current!.values().ageYears).toBeUndefined()
    expect(api.current!.values().sex).toBeUndefined()
    const typed = mount({ clinicalMode: "ADULT", ageYears: 40, sex: "MALE" })
    type(typed.api, "patientNationalId", egnOf("FEMALE"))
    type(typed.api, "patientNationalIdType", "LNCH")
    expect(typed.api.current!.values()).toMatchObject({ ageYears: 40, sex: "MALE" })
  })

  it("switches the case to the other mode by itself when the ЕГН says so and nothing entered would be lost", () => {
    const onSwitchMode = vi.fn()
    const { api } = mount({ clinicalMode: "ADULT" }, "en", { onSwitchMode })
    type(api, "patientNationalId", egnFor(2018, 3, 1))
    expect(onSwitchMode).toHaveBeenCalledWith("PEDIATRIC")
    expect(onSwitchMode).toHaveBeenCalledTimes(1)
  })

  it("asks instead of switching when that would discard entered values, and switches on the button", () => {
    const onSwitchMode = vi.fn()
    const { api, tree } = mount({ clinicalMode: "ADULT" }, "en", { onSwitchMode, discard: true })
    type(api, "patientNationalId", egnFor(2018, 3, 1))
    expect(onSwitchMode).not.toHaveBeenCalled()
    expect(has(tree, "egn-age-other-mode")).toBe(true)
    act(() => tree.root.findByProps({ testID: "egn-switch-mode" }).props.onPress())
    expect(onSwitchMode).toHaveBeenCalledWith("PEDIATRIC")
  })

  it("never switches the mode for an ЛНЧ", () => {
    const onSwitchMode = vi.fn()
    const { api } = mount({ clinicalMode: "ADULT", patientNationalIdType: "LNCH" }, "en", { onSwitchMode })
    type(api, "patientNationalId", egnFor(2018, 3, 1))
    expect(onSwitchMode).not.toHaveBeenCalled()
  })
})
