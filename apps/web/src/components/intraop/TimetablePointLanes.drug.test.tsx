// @vitest-environment jsdom
import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { DrugLane } from "./TimetablePointLanes"

vi.mock("next-intl", () => ({ useLocale: () => "bg", useTranslations: () => (key: string) => key }))

describe("a dose on the chart (10.18.0)", () => {
  it("shows the strength beside a volume and the route in the tooltip", () => {
    const noop = () => {}
    const { container } = render(
      <DrugLane label="Drugs" labelWidth={90} rowLabelClass="" rowCols={[0, 1]} colW={74}
        drugs={[
          { eventId: "a", colIdx: 0, name: "Bupivacaine", dose: "2", unit: "mL", concentration: "0.5%", route: "IT" },
          { eventId: "b", colIdx: 1, name: "Propofol", dose: "100", unit: "mg", route: "IV" },
        ]}
        displayDrugName={name => name} sel={null} drag={{ dragOver: null } as never}
        onDragOver={noop} onDragLeave={noop} onDrop={noop} onOpenPicker={noop} onEditDose={noop} onRemove={noop} />,
    )
    expect(container.textContent).toContain("2 mL 0.5%")
    expect(container.querySelector('[title^="Bupivacaine"]')!.getAttribute("title")).toBe("Bupivacaine — 2 mL (0.5%, интратекално)")
    expect(container.querySelector('[title^="Propofol"]')!.getAttribute("title")).toBe("Propofol — 100 mg")
  })
})
