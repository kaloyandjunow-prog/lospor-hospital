import type { ReactNode } from "react"
import type { SummaryFacts } from "./facts"
import { PenLine } from "./parts"
import { Questionnaire } from "./Questionnaire"

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]

type Part = { key: string; title: string; body: ReactNode; framed?: boolean }

/**
 * The report layout's numbered sections. A section with nothing recorded is
 * not printed, and the numbers close up behind it: a section the hospital
 * switched off in Status, or one left empty, leaves no heading behind.
 */
export function ReportSections({ facts, dense }: { facts: SummaryFacts; dense: boolean }) {
  const parts = reportParts(facts, dense)
  return (
    <>
      {parts.map((part, index) => (
        <section key={part.key} className={`break-inside-avoid ${part.framed ? "border-[1.5px] border-slate-900 rounded px-3 py-2" : ""}`} data-section={part.key}>
          <h3 className="font-serif text-[14.5px] font-bold leading-tight mb-1">{ROMAN[index] ?? index + 1}. {part.title}</h3>
          {part.body}
        </section>
      ))}
    </>
  )
}

function Row({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return (
    <div className="grid grid-cols-[34mm_1fr] gap-x-3 text-[12px] leading-snug">
      <span className="text-slate-600">{label}</span>
      <span data-testid={testId}>{children}</span>
    </div>
  )
}

function reportParts(facts: SummaryFacts, dense: boolean): Part[] {
  const { L, R, p } = facts
  const parts: Part[] = []

  if (facts.diagnosisText || facts.procedureText) parts.push({
    key: "case", title: R.secCase, body: (
      <div className="space-y-0.5">
        {facts.diagnosisText ? <Row label={L.diagnosis}><b>{facts.diagnosisText}</b></Row> : null}
        {facts.procedureText ? <Row label={L.operation}><b>{[facts.procedureText, facts.urgencyText, p?.highRiskSurgery ? L.highRisk : null].filter(Boolean).join(" · ")}</b></Row> : null}
        {p?.procedureUndetermined ? <Row label="">{R.procedureUndetermined}</Row> : null}
      </div>
    ),
  })

  const familyDetails = p?.familyAnesthesiaProblems === true && p.familyAnesthesiaDetails ? p.familyAnesthesiaDetails : null
  if (facts.questionnaire.length > 0 || familyDetails) parts.push({
    key: "history", title: L.questionnaire, body: (
      <div className="space-y-1">
        <Questionnaire items={facts.questionnaire} lang={facts.lang} L={L} variant={dense ? "compact" : "list"} />
        {familyDetails ? <Row label={R.familyDetails}>{familyDetails}</Row> : null}
      </div>
    ),
  })

  if (facts.comorbidities.length > 0 || facts.medications.length > 0) parts.push({
    key: "conditions", title: R.secConditions, body: (
      <div className="space-y-0.5">
        {facts.comorbidities.length > 0 ? (
          <Row label={L.comorbidities} testId="preop-summary-conditions">
            {facts.comorbidities.map(tag => [tag.code, tag.label].filter(Boolean).join(" ")).join("; ")}
          </Row>
        ) : null}
        {facts.medications.length > 0 ? <Row label={L.medications}>{facts.medications.map(tag => tag.label).join("; ")}</Row> : null}
      </div>
    ),
  })

  if (facts.examReport) parts.push({
    key: "exam", title: R.secExam, body: <p className="text-[12px] leading-snug whitespace-pre-line">{facts.examReport}</p>,
  })

  if (facts.labRows.length > 0) parts.push({
    key: "labs", title: facts.labDrawnAt ? `${R.secLabs} · ${R.takenAt} ${facts.labDrawnAt}` : R.secLabs, body: <LabTable facts={facts} />,
  })

  const ward = wardRows(facts)
  if (ward.length > 0) parts.push({ key: "ward", title: R.secWard, framed: true, body: <div className="space-y-0.5">{ward}</div> })

  parts.push({
    key: "conclusion", title: R.secConclusion, body: (
      <div className="space-y-0.5">
        {facts.plannedText ? <Row label={L.plannedAnaesthesia}><b>{facts.plannedText}</b></Row> : <PenLine label={L.plannedAnaesthesia} width="34mm" />}
        {facts.notes ? <Row label={R.notes}><span className="whitespace-pre-line">{facts.notes}</span></Row> : null}
        <PenLine label={L.conclusion} width="34mm" />
      </div>
    ),
  })
  return parts
}

/** What the ward does before theatre: the patient's own drugs, premedication, and the orders. */
function wardRows(facts: SummaryFacts): ReactNode[] {
  const { R, medicationOrders, premedication, orders } = facts
  const rows: ReactNode[] = []
  if (medicationOrders.all.length > 0) rows.push(
    <Row key="meds" label={R.medications} testId="preop-summary-medication-instructions">
      <ul>{medicationOrders.all.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </Row>,
  )
  if (premedication.night.length + premedication.morning.length > 0) rows.push(
    <Row key="premed" label={R.premed} testId="preop-summary-premedication">
      <ul>
        {premedication.night.length > 0 ? <li>{facts.L.premedEvening}: <b>{premedication.night.join(", ")}</b></li> : null}
        {premedication.morning.length > 0 ? <li>{facts.L.premedMorning}: <b>{premedication.morning.join(", ")}</b></li> : null}
      </ul>
    </Row>,
  )
  // A planned case's nil-by-mouth order leads the ward orders, in words (10.14.0).
  if (orders.all.length > 0 || facts.fastingOrder) rows.push(
    <Row key="orders" label={R.orders} testId="preop-summary-ward-orders">
      <ul>
        {facts.fastingOrder ? <li data-testid="preop-summary-fasting-order"><b>{facts.L.npo}: {facts.fastingOrder}</b></li> : null}
        {orders.all.map(line => <li key={line}>{line}</li>)}
      </ul>
    </Row>,
  )
  return rows
}

function LabTable({ facts }: { facts: SummaryFacts }) {
  const { R } = facts
  const flagText = (flag: string | null) => flag === "high" ? `↑ ${R.labHigh}` : flag === "low" ? `↓ ${R.labLow}` : flag === "critical" ? `‼ ${R.labCritical}` : ""
  const cell = "px-1.5 py-[1px] border-b border-slate-300 text-left align-top"
  return (
    <table className="w-full border-separate border-spacing-0 text-[11.5px] leading-snug" data-testid="preop-summary-labs">
      <thead>
        <tr>
          <th scope="col" className={`${cell} border-slate-900 font-bold text-slate-700 w-[40%]`}>{R.labTest}</th>
          <th scope="col" className={`${cell} border-slate-900 font-bold text-slate-700 text-right w-[16%]`}>{R.labValue}</th>
          <th scope="col" className={`${cell} border-slate-900 font-bold text-slate-700 w-[16%]`}>{R.labUnit}</th>
          <th scope="col" className={`${cell} border-slate-900 font-bold text-slate-700`}>{facts.labsDrawnApart ? `${R.labFlag} · ${R.takenAt}` : R.labFlag}</th>
        </tr>
      </thead>
      <tbody>
        {facts.labRows.map((row, index) => (
          <tr key={index} data-flag={row.flag ?? "none"}>
            <th scope="row" className={`${cell} font-normal`}>{row.test}</th>
            <td className={`${cell} text-right ${row.flag ? "font-bold" : ""}`}>{row.value}</td>
            <td className={cell}>{row.unit}</td>
            <td className={`${cell} ${row.flag ? "font-bold" : ""}`}>{[flagText(row.flag), facts.labsDrawnApart ? facts.labTime(row.takenAt) : ""].filter(Boolean).join(" · ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
