"use client"

import { useLocale, useTranslations } from "next-intl"
import { displayApfelRisk, displayRcriRisk, displayStopBangRisk, type DisplayedRiskBand } from "@lospor/core/risk-band-display"
import { riskBandReady } from "@lospor/core/risk"
import { toClinicalLocale } from "@/lib/clinical-display"

/**
 * The three calculated preoperative risk scores.
 *
 * Each card carries how many of its criteria were actually answered, and only
 * when some were not. The calculators treat an unasked criterion as absent --
 * deliberately, and documented: a question nobody put to the patient must not
 * count toward a score. But a bare number and a colour band read identically
 * whether every criterion was answered "no" or never asked at all, which is the
 * one thing the card must not leave ambiguous.
 *
 * Until every criterion is answered the band is not shown (10.18.0): an empty
 * form read "low risk" beside the small print. The score stays, and so does a
 * band that is already high, which more answers can only confirm (Core
 * riskBandReady).
 *
 * Only criteria that can be "not asked" are counted. highRiskSurgery and
 * emergencySurgery are binary by design -- not emergent means elective -- and
 * BMI, age and sex are derived rather than asked.
 */

type Card = {
  titleKey: "preop.rcriShort" | "preop.apfelShort" | "preop.stopBangShort"
  score: number
  max: number
  label: string
  tone: string
  severity: DisplayedRiskBand["severity"]
  answered: number
  criteria: number
  unavailable: boolean
}

// The colour follows the band core gives the score, so it cannot disagree
// with the words beside it. Cut-offs kept here per card left Apfel 1 green
// after the PONV guideline made it medium.
const TONE: Record<DisplayedRiskBand["severity"], string> = {
  low: "text-emerald-600",
  mid: "text-amber-500",
  high: "text-red-500",
}

const shown = (band: DisplayedRiskBand) => ({ label: band.label, tone: TONE[band.severity], severity: band.severity })

export function RiskScoreCards({
  rcriScore, apfelScore, stopBangScore,
  rcriAnswered, apfelAnswered, stopBangAnswered,
  unavailable = {},
}: {
  rcriScore: number
  apfelScore: number
  stopBangScore: number
  rcriAnswered: number
  apfelAnswered: number
  stopBangAnswered: number
  /**
   * Scores with an input the hospital switched off. Shown as unavailable
   * rather than computed as if the missing answer were "no", which would
   * understate the risk.
   */
  unavailable?: Partial<Record<"rcri" | "apfel" | "stopBang", boolean>>
}) {
  const t = useTranslations()
  const bandLocale = toClinicalLocale(useLocale())

  const cards: Card[] = [
    {
      titleKey: "preop.rcriShort", score: rcriScore, max: 6,
      ...shown(displayRcriRisk(rcriScore, bandLocale)),
      answered: rcriAnswered, criteria: 5, unavailable: !!unavailable.rcri,
    },
    {
      titleKey: "preop.apfelShort", score: apfelScore, max: 4,
      ...shown(displayApfelRisk(apfelScore, bandLocale)),
      answered: apfelAnswered, criteria: 3, unavailable: !!unavailable.apfel,
    },
    {
      titleKey: "preop.stopBangShort", score: stopBangScore, max: 8,
      ...shown(displayStopBangRisk(stopBangScore, bandLocale)),
      answered: stopBangAnswered, criteria: 5, unavailable: !!unavailable.stopBang,
    },
  ]

  return (
    <div className="pt-1 border-t border-slate-100 dark:border-[#2a2a2a]">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
        {t("preop.calculatedRiskScores")}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {cards.map(card => (
          <div
            key={card.titleKey}
            className="rounded-xl border border-slate-200 dark:border-[#2e2e2e] bg-slate-50 dark:bg-[#181818] p-4"
          >
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
              {t(card.titleKey)}
            </p>
            {card.unavailable ? (
              <p className="text-xs text-slate-500" role="note">{t("preop.scoreUnavailable")}</p>
            ) : (<>
            <p className="text-3xl font-bold text-slate-700 dark:text-slate-100">
              {card.score}
              <span className="text-base font-normal text-slate-400">/{card.max}</span>
            </p>
            {riskBandReady(card, card.answered, card.criteria) && <p className={`text-xs font-semibold mt-1.5 ${card.tone}`}>{card.label}</p>}
            </>)}
            {!card.unavailable && card.answered < card.criteria && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1" role="note">
                {t("preop.criteriaAnswered", { answered: card.answered, total: card.criteria })}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
export { GuptaRiskCard } from "./GuptaRiskCard"
