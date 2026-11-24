import { useCallback, useLayoutEffect, useMemo, useRef } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { displayPediatricAge } from "@lospor/core/pediatric"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { validEgnOrNull } from "@/lib/egn-field"
import { egnAgePlan, formHasNoAge, formHoldsEgnAge, type EgnAgePlan } from "@/lib/egn-age"
import { colors } from "@/theme/colors"

type SetPlan = Extract<EgnAgePlan, { kind: "set" }>

// Kept out of the JSX, like the rest of the Hospital's identity text: it is the appliance's own wording.
const COPY = {
  en: {
    applied: (age: string) => `Age set from the ЕГН: ${age}.`,
    differs: (egn: string, entered: string) => `The ЕГН gives ${egn}, but the age entered is ${entered}.`,
    use: "Use the ЕГН's age",
    child: (age: string) => `The ЕГН gives ${age}: this is a child. Switch the case to Paediatric to use it.`,
    adult: (age: string) => `The ЕГН gives ${age}: this is an adult. Switch the case to Adult to use it.`,
  },
  bg: {
    applied: (age: string) => `Възрастта е взета от ЕГН: ${age}.`,
    differs: (egn: string, entered: string) => `ЕГН дава ${egn}, но въведената възраст е ${entered}.`,
    use: "Използвай възрастта от ЕГН",
    child: (age: string) => `ЕГН дава ${age}: това е дете. Превключете случая на Педиатричен, за да се използва.`,
    adult: (age: string) => `ЕГН дава ${age}: това е възрастен. Превключете случая на Възрастен, за да се използва.`,
  },
} as const

/**
 * The age a valid ЕГН gives, written into the form and said (2026-11-24), as on the web: no hospital information system is
 * needed, the ЕГН is the date of birth. Filled when there is no age or the one there is the one this note wrote (a corrected
 * ЕГН); a typed age is never overwritten without being asked; the case's mode is never changed, only named.
 */
export function EgnAgeNote({ control, setValue, language }: { control: Control<PreopFormInput>; setValue: UseFormSetValue<PreopFormInput>; language: string }) {
  const bg = language === "bg"
  const copy = bg ? COPY.bg : COPY.en
  const [egn, mode, ageYears, ageValue, ageUnit] = useWatch({ control, name: ["patientNationalId", "clinicalMode", "ageYears", "ageValue", "ageUnit"] })
  const plan = useMemo(() => egnAgePlan(validEgnOrNull(egn), mode ?? "ADULT"), [egn, mode])
  const current = { ageYears, ageValue, ageUnit }
  const lastWritten = useRef<SetPlan | null>(null)
  const handled = useRef<EgnAgePlan | null>(null)

  const write = useCallback((next: SetPlan) => {
    for (const [field, value] of Object.entries(next.patch)) setValue(field as never, value as never, { shouldDirty: true })
    lastWritten.current = next
  }, [setValue])

  // Before paint, so a filled age never shows the "differs" note for a frame first. Acted on when the ЕГН or the mode
  // changes (a new plan), not on every edit of the age.
  useLayoutEffect(() => {
    if (handled.current === plan) return
    handled.current = plan
    if (plan?.kind !== "set") return
    const now = { ageYears, ageValue, ageUnit }
    if (formHoldsEgnAge(plan, now)) return
    const heldLast = lastWritten.current ? formHoldsEgnAge(lastWritten.current, now) : false
    if (formHasNoAge(now) || heldLast) write(plan)
  }, [plan, ageYears, ageValue, ageUnit, write])

  if (!plan) return null
  const shown = (age: { value: number; unit: "DAYS" | "MONTHS" | "YEARS" }) => displayPediatricAge(age, bg ? "bg" : "en")
  const line = { fontSize: 12, lineHeight: 16, marginTop: 6 } as const

  if (plan.kind === "other-mode") {
    return (
      <Text testID="egn-age-other-mode" accessibilityRole="alert" style={{ ...line, color: colors.warning, fontWeight: "700" }}>
        {plan.mode === "PEDIATRIC" ? copy.child(shown(plan.age)) : copy.adult(shown(plan.age))}
      </Text>
    )
  }
  if (formHoldsEgnAge(plan, current)) {
    return <Text testID="egn-age-applied" style={{ ...line, color: colors.textMuted }}>{copy.applied(shown(plan.age))}</Text>
  }
  const entered = ageValue != null && ageUnit ? { value: ageValue, unit: ageUnit } : ageYears != null ? { value: ageYears, unit: "YEARS" as const } : null
  return (
    <View testID="egn-age-differs" style={{ marginTop: 6 }}>
      <Text style={{ ...line, marginTop: 0, color: colors.warning, fontWeight: "700" }}>
        {copy.differs(shown(plan.age), entered ? shown(entered) : "—")}
      </Text>
      <TouchableOpacity testID="egn-age-use" accessibilityRole="button" onPress={() => write(plan)}
        style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 12, marginTop: 4, borderRadius: 10, borderWidth: 1, borderColor: colors.warning }}>
        <Text style={{ color: colors.warning, fontSize: 14, fontWeight: "800" }}>{copy.use}</Text>
      </TouchableOpacity>
    </View>
  )
}
