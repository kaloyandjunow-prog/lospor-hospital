"use client"

import { useEffect } from "react"
import type { CaseSection } from "@lospor/core/sync"
import { SECTION_VALUES_EVENT, type SectionValues } from "@/lib/autosave-manager"
import { useLatestRef } from "@/hooks/useLatestRef"

/** An open form shows the values taken from the server (chosen in the conflict window, or the case ended elsewhere; 10.18.0), or it would save its own again. */
export function useSectionValues(section: CaseSection, caseId: string | null | undefined, setValue: (name: string, value: unknown) => void) {
  const setRef = useLatestRef(setValue)
  useEffect(() => {
    const onResolved = (event: Event) => {
      const detail = (event as CustomEvent<SectionValues>).detail
      if (!caseId || detail.caseId !== caseId || detail.section !== section) return
      for (const [key, value] of Object.entries(detail.values)) setRef.current(key, value)
    }
    window.addEventListener(SECTION_VALUES_EVENT, onResolved)
    return () => window.removeEventListener(SECTION_VALUES_EVENT, onResolved)
  }, [section, caseId, setRef])
}
