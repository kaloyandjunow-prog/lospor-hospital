// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { centreField, installFieldCentring, isTextField } from "./centre-field"

/** jsdom has no layout: this gives a scrolling box and a field in it the positions a phone would. */
function layout(box: HTMLElement, field: HTMLElement, o: { content: number; client: number; fieldTop: number }) {
  Object.defineProperty(box, "clientHeight", { value: o.client, configurable: true })
  Object.defineProperty(box, "scrollHeight", { get: () => o.content + [...box.children].filter(c => c.getAttribute("aria-hidden") === "true").reduce((sum, c) => sum + (parseFloat((c as HTMLElement).style.height) || 0), 0), configurable: true })
  // Scrolling is limited to the content, as in a browser.
  let top = 0
  Object.defineProperty(box, "scrollTop", {
    get: () => top,
    set: value => { top = Math.max(0, Math.min(value, (box.scrollHeight as number) - o.client)) },
    configurable: true,
  })
  field.getBoundingClientRect = () => ({ top: o.fieldTop - top, height: 40, bottom: 0, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
}

function setViewport(height: number) {
  Object.defineProperty(window, "innerHeight", { value: 800, configurable: true })
  Object.defineProperty(window, "visualViewport", { value: { height, offsetTop: 0, addEventListener() {}, removeEventListener() {} }, configurable: true })
  window.matchMedia = ((query: string) => ({ matches: query.includes("coarse"), media: query, addEventListener() {}, removeEventListener() {} })) as never
}

describe("a field going to the middle above the keyboard (10.9.0)", () => {
  let box: HTMLDivElement
  let field: HTMLInputElement
  beforeEach(() => {
    document.body.innerHTML = ""
    box = document.createElement("div")
    box.style.overflowY = "auto"
    field = document.createElement("input")
    box.appendChild(field)
    document.body.appendChild(box)
    setViewport(400)
  })
  afterEach(() => { document.body.innerHTML = "" })

  it("knows which elements are text fields", () => {
    expect(isTextField(field)).toBe(true)
    const check = document.createElement("input"); check.type = "checkbox"
    expect(isTextField(check)).toBe(false)
    expect(isTextField(document.createElement("textarea"))).toBe(true)
    expect(isTextField(document.createElement("div"))).toBeFalsy()
  })

  it("scrolls the nearest scrolling container until the field is in the middle of what is visible", () => {
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    centreField(field)
    // Visible middle is 200 (a 400 px viewport); the field's middle is 1020 - scrollTop.
    expect(box.scrollTop).toBe(820)
  })

  it("adds room below a field near the end of its container, and takes it away when the field is left", () => {
    layout(box, field, { content: 1200, client: 800, fieldTop: 1100 })
    const stop = installFieldCentring()
    field.focus()
    expect(box.scrollTop).toBeGreaterThan(400)
    expect(box.querySelector("[aria-hidden=true]")).not.toBeNull()
    field.blur()
    return new Promise<void>(resolve => setTimeout(() => {
      expect(box.querySelector("[aria-hidden=true]")).toBeNull()
      stop()
      resolve()
    }, 20))
  })

  it("places a search field together with its results: centred while they fit, at the top of what is visible when they do not", () => {
    const group = document.createElement("div")
    group.setAttribute("data-search-field", "true")
    box.removeChild(field)
    group.appendChild(field)
    box.appendChild(group)
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    let height = 60
    const groupTop = 1000
    group.getBoundingClientRect = () => ({ top: groupTop - box.scrollTop, height, bottom: 0, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    // Just the field (60 px): the box is centred in the 400 px that are visible, as a plain field is.
    centreField(field)
    expect(groupTop - box.scrollTop).toBe((400 - 60) / 2)
    // Results under it (300 px): the box is placed again, higher, so that all of it is visible above the keyboard.
    height = 300
    centreField(field)
    expect(groupTop - box.scrollTop).toBe((400 - 300) / 2)
    // Taller than the room: its top goes to the top of what is visible, with a small margin.
    height = 520
    centreField(field)
    expect(groupTop - box.scrollTop).toBe(8)
  })

  it("counts results drawn elsewhere on the page (a portal) as part of the search box", () => {
    const group = document.createElement("div")
    group.setAttribute("data-search-field", "true")
    group.setAttribute("data-search-results", "results-portal")
    box.removeChild(field)
    group.appendChild(field)
    box.appendChild(group)
    const portal = document.createElement("div")
    portal.id = "results-portal"
    document.body.appendChild(portal)
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    group.getBoundingClientRect = () => ({ top: 1000 - box.scrollTop, height: 60, bottom: 0, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    // The list ends 300 px under the top of the box: box and list together are 300 px, placed at (400 - 300) / 2.
    portal.getBoundingClientRect = () => ({ top: 0, height: 0, bottom: 1000 + 300 - box.scrollTop, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    centreField(field)
    expect(1000 - box.scrollTop).toBe((400 - 300) / 2)
  })

  it("does nothing with a mouse and a full-size viewport, nor for a field marked data-no-centre", () => {
    setViewport(800)
    window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as never
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    centreField(field)
    expect(box.scrollTop).toBe(0)
    setViewport(400)
    field.setAttribute("data-no-centre", "")
    centreField(field)
    expect(box.scrollTop).toBe(0)
  })

  it("moves what scrolls inside a fixed sheet, and never the page container behind the sheet", () => {
    const page = document.createElement("div")
    page.style.overflowY = "auto"
    const sheet = document.createElement("div")
    sheet.style.position = "fixed"
    sheet.style.overflowY = "auto"
    const input = document.createElement("input")
    sheet.appendChild(input)
    page.appendChild(sheet)
    document.body.appendChild(page)
    layout(sheet, input, { content: 2000, client: 800, fieldTop: 1000 })
    layout(page, input, { content: 4000, client: 800, fieldTop: 1000 })
    // The field sits in the sheet: the sheet scrolls it to the middle, the page behind stays where it was.
    let pageTop = 0
    Object.defineProperty(page, "scrollTop", { get: () => pageTop, set: value => { pageTop = value }, configurable: true })
    let sheetTop = 0
    Object.defineProperty(sheet, "scrollTop", { get: () => sheetTop, set: value => { sheetTop = Math.max(0, Math.min(value, 1200)) }, configurable: true })
    input.getBoundingClientRect = () => ({ top: 1000 - sheetTop - pageTop, height: 40, bottom: 0, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    centreField(input)
    expect(sheetTop).toBe(820)
    expect(pageTop).toBe(0)
  })
})
