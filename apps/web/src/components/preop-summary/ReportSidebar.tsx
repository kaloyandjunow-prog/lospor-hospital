import type { ReactNode } from "react"
import { displayClinicalCode } from "@/lib/clinical-display"
import type { SummaryFacts } from "./facts"
import { BroselowTag } from "./parts"

/**
 * The report layout's side column: what is read at a glance in theatre. The
 * allergy first, then the patient, ASA, the airway, the fasting hours, the
 * scores and the vital signs. A block with nothing recorded is left out;
 * fasting alone keeps a line for the pen, because the ward needs it.
 */
export function ReportSidebar({ facts, caseCode, locale }: { facts: SummaryFacts; caseCode?: string | null; locale: string }) {
  const { L, R, p } = facts
  const airwayRows = airwayLines(facts, locale)
  const sexText = p?.sex === "MALE" ? L.male : p?.sex === "FEMALE" ? L.female : null
  const headline = [facts.ageText, sexText].filter(Boolean).join(" · ")
  const measures = [p?.heightCm ? `${p.heightCm} cm` : null, p?.weightKg ? `${p.weightKg} kg` : null].filter(Boolean).join(" · ")
  const body = [p?.bmi ? `${L.bmi} ${Math.round(p.bmi * 10) / 10}` : null, facts.bsa ? `${L.bsa} ${facts.bsa} m²` : null].filter(Boolean).join(" · ")

  return (
    <aside className="w-[50mm] shrink-0 bg-slate-100 border-r border-slate-300 px-[4mm] py-[4mm] flex flex-col gap-3 text-[12px] leading-snug" data-testid="preop-summary-side">
      <div className="text-[11px] text-slate-600">
        {facts.institution ? <div>{facts.institution}</div> : null}
        {caseCode ? <div className="font-bold text-slate-900">{L.caseLbl} {caseCode}</div> : null}
        {facts.consultedAt ? <div>{facts.consultedAt}</div> : null}
      </div>

      {facts.hasAllergy ? (
        <div className="border-2 border-red-700 bg-white rounded px-2 py-1.5" data-testid="preop-summary-allergy">
          <div className="text-[10.5px] font-extrabold tracking-[0.06em] text-red-700">{L.allergy}<span className="sr-only">: </span></div>
          <div className="text-[13px] font-extrabold text-red-900">{facts.allergyLine}</div>
        </div>
      ) : p?.allergies === false ? <div className="text-[11.5px] font-semibold">{L.nkda}</div> : null}

      {headline || measures || body || facts.bloodGroup || facts.broselow ? (
        <Block title={R.patient}>
          {headline ? <div className="text-[20px] font-extrabold leading-tight">{headline}</div> : null}
          {measures ? <div>{measures}</div> : null}
          {body ? <div className="text-slate-700">{body}</div> : null}
          {facts.bloodGroup ? <div className="text-slate-700">{L.bloodGroup} {facts.bloodGroup}</div> : null}
          {facts.broselow ? <div className="mt-1"><BroselowTag facts={facts} /></div> : null}
        </Block>
      ) : null}

      {facts.asaText ? (
        <Block title="ASA"><div className="text-[28px] font-extrabold leading-none" data-testid="preop-summary-asa">{facts.asaText}</div></Block>
      ) : null}

      {airwayRows.length > 0 ? (
        <Block title={L.airway}>
          {airwayRows.map((row, index) => <div key={index} className={row.strong ? "font-extrabold" : undefined}>{row.text}</div>)}
        </Block>
      ) : null}

      <Block title={L.npo}>
        {facts.fullStomach.length > 0 ? (
          <div className="mb-1.5 border-2 border-black px-1.5 py-1" data-testid="preop-summary-full-stomach">
            <div className="text-[12px] font-extrabold uppercase leading-tight">{facts.R.fullStomach}</div>
            <div className="text-[10px] leading-snug">{facts.fullStomach.join(", ")}</div>
          </div>
        ) : null}
        {facts.intakeUnknown ? <div className="font-extrabold" data-testid="preop-summary-intake-unknown">{facts.R.intakeUnknown}</div> : null}
        {facts.fastedFrom.length > 0 ? (
          <div className="flex flex-col gap-1" data-testid="preop-summary-fasted-from">
            {facts.fastedFrom.map(row => (
              <div key={row.category} className="leading-tight">
                <span className="text-[11px] text-slate-700">{L.fastingCategories[row.category] ?? row.category}: {row.lastClock}</span>
                <div className="text-[12px] font-extrabold">{facts.R.fastedFrom} {row.fastedClock}{row.nextDay ? <span className="text-[10px] font-normal"> ({facts.R.nextDay})</span> : null}</div>
              </div>
            ))}
          </div>
        ) : facts.intakeUnknown ? null : facts.fasting.length > 0 ? (
          <div className="flex flex-col gap-1" data-testid="preop-summary-fasting">
            {facts.fasting.map(row => (
              <div key={row.category} className="flex items-baseline gap-2">
                <span className="text-[20px] font-extrabold leading-none w-[12mm] shrink-0">{row.hoursBefore} h</span>
                <span className="text-[11px] text-slate-700">{L.fastingCategories[row.category] ?? row.category}</span>
              </div>
            ))}
          </div>
        ) : <div className="h-[6mm] border-b border-dotted border-slate-500" data-testid="preop-summary-fasting-pen" />}
      </Block>

      {facts.otherScores.length > 0 ? (
        <Block title={L.scores}>
          <ul className="space-y-0.5" data-testid="preop-summary-scores">{facts.otherScores.map(score => <li key={score}>{score}</li>)}</ul>
        </Block>
      ) : null}

      {facts.vitalRows.length > 0 ? (
        <Block title={R.vitals}>
          {facts.vitalRows.map(row => <div key={row.label}><span className="text-slate-600">{row.label}</span> <b>{row.value}</b></div>)}
        </Block>
      ) : null}
    </aside>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h3 className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-600 mb-0.5">{title}</h3>
      {children}
    </section>
  )
}

/** The airway, a line each: Mallampati large, then the measurements, then what makes it harder. */
function airwayLines(facts: SummaryFacts, locale: string): { text: string; strong?: boolean }[] {
  const { L, R, p } = facts
  if (!p) return []
  const rows: { text: string; strong?: boolean }[] = []
  if (p.airwayUnobtainable) rows.push({ text: R.airwayNotAssessed, strong: true })
  if (p.mallampati) rows.push({ text: `Mallampati ${displayClinicalCode("option:MALLAMPATI", p.mallampati, locale)}`, strong: true })
  if (p.mouthOpeningCm) rows.push({ text: `${L.mouthOpening} ${p.mouthOpeningCm} cm` })
  if (p.thyromental) rows.push({ text: `${L.thyromental} ${p.thyromental} cm` })
  if (p.neckMobility) rows.push({ text: `${L.neck}: ${displayClinicalCode("option:NECK_MOBILITY", p.neckMobility, locale)}` })
  if (p.upperLipBiteTest) rows.push({ text: `ULBT ${displayClinicalCode("option:UPPER_LIP_BITE", p.upperLipBiteTest, locale)}` })
  if (p.cormackLehane) rows.push({ text: `${R.cormackLehane}: ${p.cormackLehane}` })
  if (p.retrognathia === true) rows.push({ text: R.retrognathia })
  if (p.prominentIncisors === true) rows.push({ text: R.prominentIncisors })
  if (p.facialHair === true) rows.push({ text: R.facialHair })
  if (p.difficultAirwayHistory === true) rows.push({ text: `${L.difficultAirway}${p.difficultAirwayNotes ? `: ${p.difficultAirwayNotes}` : ""}`, strong: true })
  if (p.anticipatedDifficultAirway === true) rows.push({ text: L.anticipatedDifficultAirway, strong: true })
  return rows
}
