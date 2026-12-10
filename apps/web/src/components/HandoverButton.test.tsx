// @vitest-environment jsdom

import { render } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { describe, expect, it } from "vitest"
import enMessages from "../../messages/en.json"
import { HandoverButton, handoverMenuPosition } from "./HandoverButton"

function renderButton(caseStatus: string) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <HandoverButton caseId="case-1" caseOwnerId="owner-1" sessionUserId="owner-1" sessionRole="MEMBER" caseStatus={caseStatus} hasPendingTransfer={false} />
    </NextIntlClientProvider>,
  )
}

describe("handing a case over", () => {
  it("is offered on an open case", () => {
    expect(renderButton("IN_PROGRESS").container.textContent).toContain("Hand over")
  })

  it("is not offered where the server would refuse it: a finished case or a cancelled procedure (10.0.0)", () => {
    expect(renderButton("COMPLETE").container.textContent).toBe("")
    expect(renderButton("CANCELLED").container.textContent).toBe("")
  })
})

describe("handoverMenuPosition", () => {
  it("lines up with the button's right edge when it fits", () => {
    expect(handoverMenuPosition({ top: 600, bottom: 640, right: 700 }, 800, 1280)).toEqual({ bottom: 684, right: 100, maxHeight: 588 })
  })
  it("stays on screen when the button is near the left edge", () => {
    // The 8-inch tablet: the button at x 20-170, the 288 px menu used to run off the left.
    expect(handoverMenuPosition({ top: 600, bottom: 640, right: 170 }, 800, 1280).right).toBe(800 - 288 - 8)
  })
  it("opens below the button when there is no room above", () => {
    expect(handoverMenuPosition({ top: 200, bottom: 240, right: 700 }, 800, 1280)).toEqual({ top: 244, right: 100, maxHeight: 1028 })
  })
  it("on a short screen opens on the side with more room, and scrolls within it", () => {
    expect(handoverMenuPosition({ top: 250, bottom: 290, right: 300 }, 300, 400)).toEqual({ bottom: 154, right: 8, maxHeight: 238 })
  })
})
