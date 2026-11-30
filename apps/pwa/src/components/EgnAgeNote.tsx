import { useCallback, useLayoutEffect, useMemo, useRef } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { displayPediatricAge } from "@lospor/core/pediatric"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { validEgnOrNull } from "@/lib/egn-field"
import { egnAgePlan, egnSex, formHasNoAge, formHoldsEgnAge, type EgnAgePlan, type EgnSex } from "@/lib/egn-age"
import { colors } from "@/theme/colors"
import { STRINGS } from "@/i18n/strings"
import { notify } from "@/lib/notify"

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
type NoteProps = { control: Control<PreopFormInput>; setValue: UseFormSetValue<PreopFormInput>; language: string }
type ModeProps = {
  /** Switches the case's clinical mode (what the Adult / Paediatric toggle does); absent where the mode cannot be changed. */
  onSwitchMode?: (mode: "ADULT" | "PEDIATRIC") => void
  /** True when switching now would discard entered vitals, scores, a fasting plan or the AI consent. */
  modeSwitchWouldDiscard?: () => boolean
}

export function EgnAgeNote(props: NoteProps & ModeProps) {
  return (
    <>
      <EgnAgeOnly {...props} />
      <EgnSexNote {...props} />
    </>
  )
}

function EgnAgeOnly({ control, setValue, language, onSwitchMode, modeSwitchWouldDiscard }: NoteProps & ModeProps) {
  const bg = language === "bg"
  const copy = bg ? COPY.bg : COPY.en
  const [egn, mode, ageYears, ageValue, ageUnit, kind] = useWatch({ control, name: ["patientNationalId", "clinicalMode", "ageYears", "ageValue", "ageUnit", "patientNationalIdType"] })
  // An ЛНЧ has no date of birth: nothing is read from it, even when its digits happen to pass the ЕГН check.
  const plan = useMemo(() => egnAgePlan(kind === "LNCH" ? null : validEgnOrNull(egn), mode ?? "ADULT"), [egn, mode, kind])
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

  // The ЕГН says the patient belongs to the other mode: the case is switched, as the Adult / Paediatric toggle does, when
  // that discards nothing the clinician entered. Otherwise the note below says so and offers the switch. Once per plan.
  // Remembered by the number, not by the plan (a new object whenever the mode changes): once the ЕГН has switched the case,
  // the clinician's own choice of mode for it stands, and pressing the other mode does not flip it straight back (review 1.15).
  const switchedFor = useRef<string | null>(null)
  useLayoutEffect(() => {
    const number = validEgnOrNull(egn)
    if (plan?.kind !== "other-mode" || !onSwitchMode || !number || switchedFor.current === number) return
    if (modeSwitchWouldDiscard?.()) return
    switchedFor.current = number
    onSwitchMode(plan.mode)
    const s = STRINGS[bg ? "bg" : "en"]
    notify("ЕГН", s.patientModeSwitched
      .replace("{mode}", plan.mode === "PEDIATRIC" ? s.patientModePediatric : s.patientModeAdult)
      .replace("{age}", displayPediatricAge(plan.age, bg ? "bg" : "en")))
  }, [plan, egn, onSwitchMode, modeSwitchWouldDiscard, bg])

  // Switched to ЛНЧ: the age this note read from the digits is not the patient's (the number was never an ЕГН), so it
  // goes, but only while the form still holds exactly what was written. An age the clinician typed or changed stays.
  const previousKind = useRef(kind)
  useLayoutEffect(() => {
    if (previousKind.current === kind) return
    previousKind.current = kind
    const written = lastWritten.current
    if (kind !== "LNCH" || !written) return
    if (formHoldsEgnAge(written, { ageYears, ageValue, ageUnit })) {
      for (const field of Object.keys(written.patch)) setValue(field as never, undefined as never, { shouldDirty: true })
    }
    lastWritten.current = null
  }, [kind, ageYears, ageValue, ageUnit, setValue])

  if (!plan) return null
  const shown = (age: { value: number; unit: "DAYS" | "MONTHS" | "YEARS" }) => displayPediatricAge(age, bg ? "bg" : "en")
  const line = { fontSize: 12, lineHeight: 16, marginTop: 6 } as const

  if (plan.kind === "other-mode") {
    const s = STRINGS[bg ? "bg" : "en"]
    return (
      <View>
        <Text testID="egn-age-other-mode" accessibilityRole="alert" style={{ ...line, color: colors.warning, fontWeight: "700" }}>
          {plan.mode === "PEDIATRIC" ? copy.child(shown(plan.age)) : copy.adult(shown(plan.age))}
        </Text>
        {onSwitchMode ? (
          <TouchableOpacity testID="egn-switch-mode" accessibilityRole="button" onPress={() => onSwitchMode(plan.mode)}
            style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 12, marginTop: 4, borderRadius: 10, borderWidth: 1, borderColor: colors.warning }}>
            <Text style={{ color: colors.warning, fontSize: 14, fontWeight: "800" }}>
              {s.patientSwitchModeButton.replace("{mode}", plan.mode === "PEDIATRIC" ? s.patientModePediatric : s.patientModeAdult)}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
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

const SEX_COPY = {
  en: {
    male: "male", female: "female", other: "other / unknown", use: "Use the ЕГН's sex",
    applied: (sex: string) => `Sex set from the ЕГН: ${sex}.`,
    differs: (egn: string, entered: string) => `The ЕГН gives ${egn}, but the sex entered is ${entered}.`,
  },
  bg: {
    male: "мъж", female: "жена", other: "друг / неизвестен", use: "Използвай пола от ЕГН",
    applied: (sex: string) => `Полът е взет от ЕГН: ${sex}.`,
    differs: (egn: string, entered: string) => `ЕГН дава ${egn}, но въведеният пол е ${entered}.`,
  },
} as const

/** The sex the ЕГН records, as on the web: filled when empty or still the one this note wrote, offered when another was chosen. */
function EgnSexNote({ control, setValue, language }: NoteProps) {
  const copy = language === "bg" ? SEX_COPY.bg : SEX_COPY.en
  const [egn, sex, kind] = useWatch({ control, name: ["patientNationalId", "sex", "patientNationalIdType"] })
  const fromEgn = useMemo(() => egnSex(kind === "LNCH" ? null : validEgnOrNull(egn)), [egn, kind])
  const lastWritten = useRef<EgnSex | null>(null)
  const handled = useRef<EgnSex | null>(null)

  const write = useCallback((next: EgnSex) => {
    setValue("sex", next, { shouldDirty: true })
    lastWritten.current = next
  }, [setValue])

  useLayoutEffect(() => {
    if (handled.current === fromEgn) return
    handled.current = fromEgn
    if (!fromEgn || sex === fromEgn) return
    if (!sex || sex === lastWritten.current) write(fromEgn)
  }, [fromEgn, sex, write])

  // Switched to ЛНЧ: clear the sex this note read from the digits, unless the clinician has chosen another.
  const previousKind = useRef(kind)
  useLayoutEffect(() => {
    if (previousKind.current === kind) return
    previousKind.current = kind
    if (kind !== "LNCH") return
    if (lastWritten.current && sex === lastWritten.current) setValue("sex", undefined as never, { shouldDirty: true })
    lastWritten.current = null
  }, [kind, sex, setValue])

  if (!fromEgn) return null
  const name = (value: string | null | undefined) => value === "MALE" ? copy.male : value === "FEMALE" ? copy.female : value ? copy.other : "—"
  if (sex === fromEgn) return <Text testID="egn-sex-applied" style={{ fontSize: 12, lineHeight: 16, marginTop: 6, color: colors.textMuted }}>{copy.applied(name(fromEgn))}</Text>
  if (!sex) return null
  return (
    <View testID="egn-sex-differs" style={{ marginTop: 6 }}>
      <Text style={{ fontSize: 12, lineHeight: 16, color: colors.warning, fontWeight: "700" }}>{copy.differs(name(fromEgn), name(sex))}</Text>
      <TouchableOpacity testID="egn-sex-use" accessibilityRole="button" onPress={() => write(fromEgn)}
        style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 12, marginTop: 4, borderRadius: 10, borderWidth: 1, borderColor: colors.warning }}>
        <Text style={{ color: colors.warning, fontSize: 14, fontWeight: "800" }}>{copy.use}</Text>
      </TouchableOpacity>
    </View>
  )
}
