"use client"

import { useEffect } from "react"
import { useLatestRef } from "@/hooks/useLatestRef"

/**
 * Hands the form's values to the page when its step is left, so coming back shows them. The page used to keep only
 * what it had loaded or submitted: a step left by the stage strip or Back reopened with the older values, and the
 * next edit there saved those over the newer ones.
 */
export function useKeepOnLeave<T>(getValues: () => T, onLeave?: (values: T) => void) {
  const getRef = useLatestRef(getValues)
  const leaveRef = useLatestRef(onLeave)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the newest functions are wanted, at the moment of leaving
  useEffect(() => () => { leaveRef.current?.(getRef.current()) }, [])
}
