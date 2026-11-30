// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { useForm, useWatch } from "react-hook-form"
import { describe, expect, it, vi } from "vitest"
import type { PreopData } from "@/components/forms/preopSchema"
import { PediatricColdsCard } from "./PediatricColdsCard"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))

function Harness() {
  const { control, setValue } = useForm<PreopData>({ defaultValues: { coldsApplicable: false } as never })
  const applicable = useWatch({ control, name: "coldsApplicable" })
  return <><span data-testid="applicable">{String(applicable)}</span><PediatricColdsCard control={control} setValue={setValue} /></>
}

describe("the COLDS card (10.9.0)", () => {
  it("has a whole-card switch for whether COLDS applies, not a tick box beside a label", () => {
    render(<Harness />)
    const toggle = screen.getByTestId("colds-applicable")
    expect(toggle.getAttribute("role")).toBe("switch")
    expect(toggle.getAttribute("aria-checked")).toBe("false")
    expect(document.querySelector("input[type=checkbox], [role=checkbox]")).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByTestId("applicable").textContent).toBe("true")
    expect(screen.getByTestId("colds-applicable").getAttribute("aria-checked")).toBe("true")
  })
})
