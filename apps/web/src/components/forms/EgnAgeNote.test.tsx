// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { PreopData } from "./preopSchema"
import { EgnAgeNote } from "./EgnAgeNote"

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => (values ? `${key}:${Object.values(values).join("|")}` : key),
  useLocale: () => "en",
}))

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

// "Now" is fixed: the age is today's, so the tests must not depend on the day they run.
const NOW = new Date(Date.UTC(2026, 10, 24, 12))

type Api = { setValue: (field: keyof PreopData, value: unknown) => void; values: () => Partial<PreopData> }
function Harness({ defaults, onApi }: { defaults?: Partial<PreopData>; onApi: (api: Api) => void }) {
  const { control, setValue, getValues } = useForm<PreopData>({ defaultValues: defaults as PreopData })
  useEffect(() => { onApi({ setValue: (field, value) => setValue(field, value as never), values: () => getValues() }) })
  return <EgnAgeNote control={control} setValue={setValue} />
}

function mount(defaults?: Partial<PreopData>) {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(NOW)
  const api: { current: Api | null } = { current: null }
  render(<Harness defaults={defaults} onApi={value => { api.current = value }} />)
  return api
}
const type = (api: { current: Api | null }, field: keyof PreopData, value: unknown) => act(() => api.current!.setValue(field, value))

describe("the age a valid ЕГН gives, with no hospital system", () => {
  afterEach(() => vi.useRealTimers())

  it("fills an empty adult age from the ЕГН and says so", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(api.current!.values().ageYears).toBe(51)
    expect(screen.getByTestId("egn-age-applied").textContent).toContain("egnAgeApplied")
  })

  it("fills a paediatric age in months, and writes nothing for an unfinished or wrong ЕГН", () => {
    const api = mount({ clinicalMode: "PEDIATRIC" })
    type(api, "patientNationalId", "2510")
    expect(api.current!.values().ageValue).toBeUndefined()
    type(api, "patientNationalId", "2506010000")
    expect(api.current!.values().ageValue).toBeUndefined()
    type(api, "patientNationalId", egnFor(2025, 6, 1))
    expect(api.current!.values()).toMatchObject({ ageValue: 17, ageUnit: "MONTHS" })
  })

  it("replaces the age it wrote when the ЕГН is corrected", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    type(api, "patientNationalId", egnFor(1980, 1, 5))
    expect(api.current!.values().ageYears).toBe(46)
  })

  it("never overwrites an age the clinician typed: it says the two differ and offers the ЕГН's", () => {
    const api = mount({ clinicalMode: "ADULT", ageYears: 40 })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(api.current!.values().ageYears).toBe(40)
    expect(screen.getByTestId("egn-age-differs").textContent).toContain("egnAgeDiffers:51 years|40 years")
    fireEvent.click(screen.getByTestId("egn-age-use"))
    expect(api.current!.values().ageYears).toBe(51)
    expect(screen.getByTestId("egn-age-applied")).toBeTruthy()
  })

  it("leaves an age edited after the ЕГН alone, and does not refill a cleared field", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    type(api, "ageYears", null)
    expect(api.current!.values().ageYears).toBeNull()
  })

  it("does not change the mode: a child's ЕГН in an adult case says to switch, and the age stays", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnFor(2018, 3, 1))
    expect(api.current!.values().ageYears).toBeUndefined()
    expect(screen.getByTestId("egn-age-other-mode").textContent).toContain("egnAgeChild")
  })

  it("says the opposite for an adult's ЕГН in a paediatric case", () => {
    const api = mount({ clinicalMode: "PEDIATRIC" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(screen.getByTestId("egn-age-other-mode").textContent).toContain("egnAgeAdult")
  })

  it("shows nothing without a valid ЕГН", () => {
    mount({ clinicalMode: "ADULT" })
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("fills an empty sex from the ЕГН and says so", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnOf("FEMALE"))
    expect(api.current!.values().sex).toBe("FEMALE")
    expect(screen.getByTestId("egn-sex-applied").textContent).toContain("egnSexApplied")
  })

  it("replaces the sex it wrote when the ЕГН is corrected, but never one the clinician chose: it offers it", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnOf("FEMALE"))
    type(api, "patientNationalId", egnOf("MALE"))
    expect(api.current!.values().sex).toBe("MALE")
    const chosen = mount({ clinicalMode: "ADULT", sex: "MALE" })
    type(chosen, "patientNationalId", egnOf("FEMALE"))
    expect(chosen.current!.values().sex).toBe("MALE")
    fireEvent.click(screen.getAllByTestId("egn-sex-use").at(-1)!)
    expect(chosen.current!.values().sex).toBe("FEMALE")
  })

  it("sets the child's age and the unit together, so the unit button is never left unchosen", () => {
    const api = mount({ clinicalMode: "PEDIATRIC" })
    type(api, "patientNationalId", egnFor(2026, 11, 1))
    expect(api.current!.values()).toMatchObject({ ageValue: 23, ageUnit: "DAYS" })
  })

  it("reads nothing from an ЛНЧ, even one whose digits happen to pass the ЕГН check", () => {
    const api = mount({ clinicalMode: "ADULT", patientNationalIdType: "LNCH" })
    type(api, "patientNationalId", egnFor(1975, 3, 16))
    expect(api.current!.values().ageYears).toBeUndefined()
    expect(api.current!.values().sex).toBeUndefined()
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("takes back the age and sex it read from digits when the number is switched to ЛНЧ", () => {
    const api = mount({ clinicalMode: "ADULT" })
    type(api, "patientNationalId", egnOf("FEMALE"))
    expect(api.current!.values()).toMatchObject({ ageYears: 51, sex: "FEMALE" })
    type(api, "patientNationalIdType", "LNCH")
    expect(api.current!.values().ageYears).toBeUndefined()
    expect(api.current!.values().sex).toBeUndefined()
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("keeps an age or sex the clinician typed or changed when the number is switched to ЛНЧ", () => {
    const typed = mount({ clinicalMode: "ADULT", ageYears: 40, sex: "MALE" })
    type(typed, "patientNationalId", egnOf("FEMALE"))
    type(typed, "patientNationalIdType", "LNCH")
    expect(typed.current!.values()).toMatchObject({ ageYears: 40, sex: "MALE" })
    const changed = mount({ clinicalMode: "ADULT" })
    type(changed, "patientNationalId", egnOf("FEMALE"))
    type(changed, "ageYears", 33)
    type(changed, "sex", "MALE")
    type(changed, "patientNationalIdType", "LNCH")
    expect(changed.current!.values()).toMatchObject({ ageYears: 33, sex: "MALE" })
  })

  describe("the clinical mode the ЕГН says", () => {
    function ModeHarness({ defaults, onSwitchMode, discard, onApi }: { defaults?: Partial<PreopData>; onSwitchMode: (mode: "ADULT" | "PEDIATRIC") => void; discard: boolean; onApi: (api: Api) => void }) {
      const { control, setValue, getValues } = useForm<PreopData>({ defaultValues: defaults as PreopData })
      useEffect(() => { onApi({ setValue: (field, value) => setValue(field, value as never), values: () => getValues() }) })
      return <EgnAgeNote control={control} setValue={setValue} onSwitchMode={onSwitchMode} modeSwitchWouldDiscard={() => discard} />
    }
    function modeMount(discard: boolean, defaults: Partial<PreopData> = { clinicalMode: "ADULT" }) {
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(NOW)
      const onSwitchMode = vi.fn()
      const api: { current: Api | null } = { current: null }
      render(<ModeHarness defaults={defaults} onSwitchMode={onSwitchMode} discard={discard} onApi={value => { api.current = value }} />)
      return { api, onSwitchMode }
    }

    it("switches a case to paediatric by itself when the ЕГН is a child's and nothing entered would be lost", () => {
      const { api, onSwitchMode } = modeMount(false)
      type(api, "patientNationalId", egnFor(2018, 3, 1))
      expect(onSwitchMode).toHaveBeenCalledWith("PEDIATRIC")
      expect(onSwitchMode).toHaveBeenCalledTimes(1)
    })

    it("switches to adult for an adult's ЕГН in a paediatric case", () => {
      const { api, onSwitchMode } = modeMount(false, { clinicalMode: "PEDIATRIC" })
      type(api, "patientNationalId", egnFor(1975, 3, 16))
      expect(onSwitchMode).toHaveBeenCalledWith("ADULT")
    })

    it("does not switch by itself when that would discard entered vitals, scores, fasting or the AI consent: it says so and offers the switch", () => {
      const { api, onSwitchMode } = modeMount(true)
      type(api, "patientNationalId", egnFor(2018, 3, 1))
      expect(onSwitchMode).not.toHaveBeenCalled()
      expect(screen.getByTestId("egn-age-other-mode").textContent).toContain("egnAgeChild")
      fireEvent.click(screen.getByTestId("egn-switch-mode"))
      expect(onSwitchMode).toHaveBeenCalledWith("PEDIATRIC")
    })

    it("switches once for an ЕГН: the clinician who switches back keeps their choice (review 1.15)", () => {
      const { api, onSwitchMode } = modeMount(false)
      type(api, "patientNationalId", egnFor(2018, 3, 1))
      expect(onSwitchMode).toHaveBeenCalledTimes(1)
      // The case was made paediatric; the clinician presses Adult again.
      type(api, "clinicalMode", "PEDIATRIC")
      type(api, "clinicalMode", "ADULT")
      expect(onSwitchMode).toHaveBeenCalledTimes(1)
    })

    it("never switches for an ЛНЧ, or for a number that is not a valid ЕГН", () => {
      const lnch = modeMount(false, { clinicalMode: "ADULT", patientNationalIdType: "LNCH" })
      type(lnch.api, "patientNationalId", egnFor(2018, 3, 1))
      expect(lnch.onSwitchMode).not.toHaveBeenCalled()
      const bad = modeMount(false)
      type(bad.api, "patientNationalId", "2503010000")
      expect(bad.onSwitchMode).not.toHaveBeenCalled()
    })
  })
})
