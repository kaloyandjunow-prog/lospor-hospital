"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import { useTranslations } from "next-intl"
import { currentFluidRate } from "@/lib/fluid-entry-ui"
import { portalHost } from "@/lib/portal-host"
import { useIntraopUiCopy } from "./ui-copy"
import { NumberStepper } from "@/components/NumberStepper"
import type { TimetableFluid } from "@/types/timetable"

export type FluidStopState = { id: string; volInput: string; rect: DOMRect; fullBag: boolean | null; /** The menu's stop, which writes the stop at the cell's time with the volume. */ finish?: (extra?: Record<string, unknown>) => void }

/**
 * What a stopped fluid gave: by rate, the calculated volume to correct; a bag, whether it all ran or how much.
 * Asked by the menu's Stop and by the end grip; it hands the volume back and the host writes the stop.
 */
export function FluidStopDialog({ fluid, name, state, onChange, onCancel, onConfirm }: {
  fluid: TimetableFluid
  name: string
  state: FluidStopState
  onChange: (patch: Partial<Pick<FluidStopState, "volInput" | "fullBag">>) => void
  onCancel: () => void
  onConfirm: (amount: number) => void
}) {
  const uiCopy = useIntraopUiCopy()
  const t = useTranslations("intraop.timetable")
  const isRate = fluid.fluidEntryMode === "RATE"
  const bagVol = Number(fluid.bagVolumeMl ?? fluid.volume) || 500
  const curAmt = Number(state.volInput) || 0
  // An amount outside the range is on screen and not in volInput: Confirm waits, or it would record another one.
  const [invalid, setInvalid] = useState(false)
  const rect = state.rect
  return createPortal(
    <div className="fixed z-50 bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-[#3a3a3a] rounded-xl shadow-xl p-3 space-y-2"
          style={{ top: rect.bottom + 6, left: Math.min(rect.right - 200, window.innerWidth - 210), width: 200 }}
          onClick={e => e.stopPropagation()}>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            {name}{isRate
              ? ` · ${currentFluidRate(fluid) ?? fluid.rate ?? ""} mL/h`
              : bagVol ? ` · ${uiCopy.timetable.bagSuffix(bagVol)}` : ""}
          </p>
          {isRate ? (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {uiCopy.endCase.calculatedVolume}
              </p>
              {/* 10.13.2: +/- in 10 mL, as every other amount; it was a bare typed box. */}
              <NumberStepper ariaLabel={uiCopy.timetable.actualFluidVolumeAria} value={state.volInput === "" ? null : Number(state.volInput)}
                onChange={next => onChange({ volInput: next == null ? "" : String(next) })} min={0} max={5000} stepFn={() => 10} unit="mL" onInvalid={setInvalid} />
            </div>
          ) : (
            <>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-100 mb-2">{t("wasFullBagInfused")}</p>
              <div className="flex gap-2 mb-2">
                <button type="button"
                  onClick={() => onChange({ fullBag: true, volInput: String(bagVol) })}
                  className={`flex-1 text-xs font-semibold py-1.5 rounded-lg border-2 transition-colors ${state.fullBag === true ? "bg-teal-500 border-teal-500 text-white" : "border-teal-300 dark:border-teal-700 text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20"}`}>
                  ✓ {uiCopy.timetable.fullBagYes}
                </button>
                <button type="button"
                  onClick={() => onChange({ fullBag: false, volInput: "0" })}
                  className={`flex-1 text-xs font-semibold py-1.5 rounded-lg border-2 transition-colors ${state.fullBag === false ? "bg-amber-500 border-amber-500 text-white" : "border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"}`}>
                  {uiCopy.timetable.partialNo}
                </button>
              </div>
            </>
          )}
          {!isRate && state.fullBag === false && (
            <div className="space-y-1.5 mb-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">{t("amountLabel")}</span>
              {/* 10.13.2: +/- in 10 mL and the slider, as every other amount; it was a bare typed box. */}
              <NumberStepper ariaLabel={uiCopy.timetable.partialBagVolumeAria} value={curAmt}
                onChange={next => onChange({ volInput: next == null ? "" : String(next) })} min={0} max={bagVol} stepFn={() => 10} unit="mL" showSlider onInvalid={setInvalid} />
            </div>
          )}
          <div className="flex gap-1.5 justify-end pt-1">
            <button type="button" onClick={() => onCancel()}
              className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-[#2a2a2a]">
              {uiCopy.cancel}
            </button>
            <button type="button"
              disabled={invalid || (!isRate && state.fullBag === null)}
              onClick={() => onConfirm(curAmt)}
              className="text-xs font-bold bg-red-500 text-white px-2.5 py-1 rounded-lg hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed">
              {uiCopy.timetable.confirmDiscontinue}
            </button>
          </div>
        </div>,
    portalHost(),
  )
}
