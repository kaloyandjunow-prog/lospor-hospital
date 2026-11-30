import { Text, TouchableOpacity, View } from "react-native"
import { STRINGS } from "@/i18n/strings"
import type { NationalIdKind } from "@/lib/lnch"
import { colors, useShade } from "@/theme/colors"

/**
 * ЕГН or ЛНЧ, chosen by the clinician and never guessed from the digits (two 44 px buttons). The same switch sits at
 * creation and beside "Add" on a saved case.
 */
export function NationalIdKindSwitch({ kind, onChange, language, testID = "national-id-kind", disabled = false }: {
  kind: NationalIdKind
  onChange: (kind: NationalIdKind) => void
  language: string
  testID?: string
  disabled?: boolean
}) {
  const shade = useShade()
  const s = STRINGS[language as "en" | "bg"]
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={s.patientNationalIdLabel} testID={testID}
      style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 12, backgroundColor: colors.surface, alignSelf: "flex-start" }}>
      {(["EGN", "LNCH"] as const).map(option => {
        const selected = kind === option
        return (
          <TouchableOpacity key={option} testID={`${testID}-${option.toLowerCase()}`} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
            disabled={disabled} onPress={() => onChange(option)}
            style={{ minHeight: 44, minWidth: 88, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: selected ? colors.primary : "transparent" }}>
            <Text style={{ color: selected ? shade("#fff") : colors.textSecondary, fontSize: 14, fontWeight: "800" }}>
              {option === "EGN" ? s.patientKindEgn : s.patientKindLnch}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}
