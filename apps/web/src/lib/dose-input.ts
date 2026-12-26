import { useState, type ChangeEvent, type KeyboardEvent } from "react"
import { useLocale } from "next-intl"
import { doseEntryRefusal } from "@lospor/core/dose-entry"

/**
 * A dose or rate box: numbers only, up to the most it takes (core dose-entry),
 * saying why it refuses. The message stays for as long as the box holds what it
 * held then; any change, from the slider or a pill too, clears it. `item` is what
 * the box is for, where one box serves several.
 */
export function useDoseBox({ value, unit, item, onAccept }: {
  value: string | number
  unit?: string
  item?: string | null
  onAccept: (text: string) => void
}) {
  const locale = useLocale()
  const [refused, setRefused] = useState<{ at: string; text: string } | null>(null)
  const at = JSON.stringify([item ?? "", value, unit ?? ""])
  const refuse = (text: string) => {
    const problem = doseEntryRefusal({ text, unit, locale })
    setRefused(problem ? { at, text: problem.text } : null)
    return !!problem
  }
  return {
    refusal: refused?.at === at ? refused.text : null,
    onChange: (event: ChangeEvent<HTMLInputElement>) => { if (!refuse(event.target.value)) onAccept(event.target.value) },
    // A number box itself also takes "e", "+" and "-". Shortcuts and editing keys pass.
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || /[\d.,]/.test(event.key)) return
      event.preventDefault()
      refuse(event.key)
    },
  }
}
