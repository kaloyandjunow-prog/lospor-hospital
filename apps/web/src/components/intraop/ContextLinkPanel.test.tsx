// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { contextLinkSuggestions } from "@lospor/core/intraop-suggestions"
import { DEFAULT_INTRAOP_AUTOMATION } from "@lospor/core/intraop-automation"

vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) => key }))
vi.mock("@/components/time/CaseTimeWheel", () => ({ CaseTimeWheel: () => null }))

import { ContextLinkPanel } from "./ContextLinkPanel"

const NOW = "2026-12-19T09:30:00.000Z"
const airwayLink = (startedAt: string | null) => {
  const link = contextLinkSuggestions(
    [{ id: "aw1", ts: "2026-12-19T09:20:00.000Z", type: "clinical_event", label: "Intubated" }],
    { settings: DEFAULT_INTRAOP_AUTOMATION, techniques: [], startedAt, timeZone: "Europe/Sofia", now: NOW },
  ).find(item => item.kind === "airway")
  if (!link) throw new Error("no airway link")
  return link
}

function renderPanel(startedAt: string | null) {
  const applyOps = vi.fn()
  const onClose = vi.fn()
  const link = airwayLink(startedAt)
  const entry = { key: link.key, suggestion: { item: { type: "context", link } } } as never
  render(<ContextLinkPanel entry={entry} attention={{ applyOps, answer: vi.fn() } as never} sheets={{ nowIso: () => NOW }} onClose={onClose} />)
  const sedation = link.techniqueChoices.find(choice => choice.value.startsWith("SEDATION_"))!
  fireEvent.click(screen.getByText("contextSedation"))
  fireEvent.click(screen.getByText(sedation.label))
  return { applyOps, onClose }
}

describe("ContextLinkPanel: an airway without a technique", () => {
  it("records the technique when the anaesthesia start is documented", () => {
    const { applyOps, onClose } = renderPanel("2026-12-19T09:00:00.000Z")
    expect(applyOps).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalled()
  })

  it("asks for the time instead of doing nothing when the anaesthesia start is not documented", () => {
    const { applyOps, onClose } = renderPanel(null)
    expect(applyOps).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId("context-link-confirm-time-save"))
    expect(applyOps).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalled()
  })
})
