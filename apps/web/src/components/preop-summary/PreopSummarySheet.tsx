import {
  CONSENT_FALLBACK_TECHNIQUE,
  CONSENT_TECHNIQUE_LABELS,
  CONSENT_TECHNIQUES,
  type ConsentTechnique,
  type PreopDocumentLayout,
} from "@lospor/core/preop-documents"
import { summaryFacts, type PreopSummaryData, type SummaryFacts } from "./facts"
import { Box, ConsultationFooter, NameIdLines, Section, SignerLines } from "./parts"
import { ReportSections } from "./ReportSections"
import { ReportSidebar } from "./ReportSidebar"

export type { PreopSummaryData } from "./facts"

/** Layout C: the techniques ticked before printing; the consent describes these. */
function PlannedTechniques({ facts, techniques }: { facts: SummaryFacts; techniques: readonly ConsentTechnique[] }) {
  const labels = CONSENT_TECHNIQUE_LABELS[facts.lang]
  return (
    <Section title={facts.L.plannedAnaesthesia} hint={facts.L.plannedHint}>
      <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-[11.5px]" data-testid="preop-summary-techniques">
        {CONSENT_TECHNIQUES.map(technique => (
          <span key={technique}>
            <Box ticked={technique === CONSENT_FALLBACK_TECHNIQUE || techniques.includes(technique)} />{labels[technique]}
            {technique === CONSENT_FALLBACK_TECHNIQUE ? <span className="text-slate-500"> ({facts.L.fallback})</span> : null}
          </span>
        ))}
      </div>
    </Section>
  )
}

/**
 * The first page of the preop summary for layouts B, C, D and E (2026-12-11):
 * a side column with what is read at a glance in theatre -- the allergy, the
 * patient, ASA, the airway, fasting, the scores, the vital signs -- and the
 * findings as a report in numbered sections. Every preop field that was
 * filled in prints; a section with nothing in it (switched off in Status, or
 * left empty) prints no heading. D adds the emergency frame and the denser
 * questionnaire; C the techniques the consent will describe; E is the
 * hospital's copy, signed for the information the patient takes home.
 * Patient name and ID are blank lines for the pen: they are never stored.
 */
export function PreopSummarySheet({ data, locale, printedAt, layout = "B", techniques = [] }: {
  data: PreopSummaryData
  locale: string
  printedAt: Date
  layout?: Exclude<PreopDocumentLayout, "A">
  techniques?: readonly ConsentTechnique[]
}) {
  const facts = summaryFacts(data, locale, printedAt)
  const { L, p } = facts
  const dense = layout === "D"
  const consent = data.preopDocuments?.consentEnabled === true

  return (
    <div className="preop-summary-page bg-white text-slate-900 flex items-stretch min-h-[268mm] text-[12px] leading-snug" data-testid="preop-summary-sheet" data-layout={layout}>
      <ReportSidebar facts={facts} caseCode={data.caseCode} locale={locale} />
      <div className="min-w-0 flex-1 pl-[5mm] flex flex-col gap-2.5">
        <header className="border-b border-slate-900 pb-1.5">
          <h2 className="font-serif text-[19px] font-bold leading-tight">{L.title}</h2>
          {layout === "E" ? <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-600">{L.hospitalCopy}</div> : null}
          <div className="mt-1"><NameIdLines L={L} /></div>
        </header>

        {dense && p?.emergencySurgery ? (
          <div className="border-2 border-slate-900 px-2 py-1 text-[12px] font-bold" data-testid="preop-summary-emergency"><Box ticked />{L.emergencyBanner}</div>
        ) : null}

        <ReportSections facts={facts} dense={dense} />

        {layout === "C" && consent ? <PlannedTechniques facts={facts} techniques={techniques} /> : null}

        {layout === "E" && consent ? (
          <Section title={L.consentTitle}>
            <p className="text-[12px] leading-snug" data-testid="preop-summary-acknowledgement">{facts.child ? L.acknowledgementChild : L.acknowledgementAdult}</p>
            <SignerLines ageYears={facts.ageYears} locale={locale} L={L} />
          </Section>
        ) : null}

        <ConsultationFooter facts={facts} caseCode={data.caseCode} note={dense ? L.frontOfSheet : undefined} />
      </div>
    </div>
  )
}
