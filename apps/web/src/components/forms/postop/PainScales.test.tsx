// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FLACC_ITEMS, PAED_ITEMS } from "@lospor/core/postop-pain"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "bg" }))

import { FLACC_POINT_TONE, ItemScale } from "./PainScales"

describe("FLACC answers by colour", () => {
  it("is green for 0, yellow for 1 and red for 2 once picked, and not blue", () => {
    const item = FLACC_ITEMS[0]!
    const values = { [item.key]: 0 }
    const { rerender } = render(<ItemScale items={[item]} values={values} onChange={vi.fn()} language="bg" testId="flacc" pointTone={FLACC_POINT_TONE} />)
    const picked = () => screen.getAllByRole("button").find(button => button.getAttribute("aria-pressed") === "true")!
    expect(picked().className).toContain("bg-emerald-600")
    expect(picked().className).not.toContain("bg-blue-600")
    rerender(<ItemScale items={[item]} values={{ [item.key]: 1 }} onChange={vi.fn()} language="bg" testId="flacc" pointTone={FLACC_POINT_TONE} />)
    expect(picked().className).toContain("bg-amber-500")
    rerender(<ItemScale items={[item]} values={{ [item.key]: 2 }} onChange={vi.fn()} language="bg" testId="flacc" pointTone={FLACC_POINT_TONE} />)
    expect(picked().className).toContain("bg-red-600")
  })

  it("keeps the other scales blue", () => {
    const item = PAED_ITEMS[3]!
    render(<ItemScale items={[item]} values={{ [item.key]: 2 }} onChange={vi.fn()} language="bg" testId="paed" />)
    expect(screen.getAllByRole("button").find(button => button.getAttribute("aria-pressed") === "true")!.className).toContain("bg-blue-600")
  })
})

describe("the PAED items in Bulgarian (10.9.0)", () => {
  it("say 'Не' for the first answer and ask the questions plainly", () => {
    render(<ItemScale items={PAED_ITEMS} values={{}} onChange={vi.fn()} language="bg" testId="paed" />)
    const text = document.body.textContent ?? ""
    expect(text).toContain("Целенасочено движение на крайниците")
    expect(text).toContain("Осъществява зрителен контакт")
    expect(text).not.toContain("Осъществява зрителен контакт с")
    expect(text).toContain("Неспокойство?")
    expect(text).toContain("Неутешимо ли е детето?")
    expect(text).not.toContain("Изобщо не")
    const first = PAED_ITEMS[0]!.choices[0]!
    fireEvent.click(screen.getAllByRole("button")[0]!)
    expect(first.labelBg).toBe("Не")
  })
})
