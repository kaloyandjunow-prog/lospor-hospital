// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { expect, it, vi } from "vitest"
import bgMessages from "../../messages/bg.json"
import { ConflictModal } from "./ConflictModal"

it("asks about the given fields by their Bulgarian names and returns only what was taken from the other side (10.18.0)", () => {
  const onResolve = vi.fn()
  render(
    <NextIntlClientProvider locale="bg" messages={bgMessages}>
      <ConflictModal open onClose={vi.fn()} onResolve={onResolve} keys={["airwayNotes", "bloodLossMl"]}
        localValues={{ airwayNotes: "мои", bloodLossMl: 400, techniques: ["GENERAL"] }}
        serverValues={{ airwayNotes: "чужди", bloodLossMl: 300, techniques: [], id: "x" }} />
    </NextIntlClientProvider>,
  )
  expect(screen.getByText("Бележки за дихателните пътища")).toBeTruthy()
  expect(screen.getByText("Кръвозагуба (mL)")).toBeTruthy()
  expect(screen.getByText(/^2 конфликтни полета/)).toBeTruthy()
  fireEvent.click(screen.getByText("чужди"))
  fireEvent.click(screen.getByText("Запази решената версия"))
  expect(onResolve).toHaveBeenCalledWith({ airwayNotes: "чужди" })
})
