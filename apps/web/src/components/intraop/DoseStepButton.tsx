"use client"

import type { LucideIcon } from "lucide-react"
import { HoldRepeatButton } from "@/components/HoldRepeatButton"

/** + or - beside the dose; held down, it repeats. */
export function DoseStepButton({ onStep, icon: Icon }: { onStep: () => void; icon: LucideIcon }) {
  return (
    <HoldRepeatButton
      onStep={onStep}
      className="flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 dark:border-[#3a3a3a] bg-white dark:bg-[#2a2a2a] text-slate-600 dark:text-[#c0c0c0] hover:bg-slate-50 dark:hover:bg-[#333] transition-colors">
      <Icon className="h-3 w-3" />
    </HoldRepeatButton>
  )
}
