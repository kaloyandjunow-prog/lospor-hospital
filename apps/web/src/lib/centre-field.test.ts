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

  it("moves a field up even when its container has nothing to scroll yet, as on a centred login form (10.16)", () => {
    setViewport(400)
    layout(box, field, { content: 800, client: 800, fieldTop: 560 })
    centreField(field)
    // Room is added below and the field reaches the middle of the 400 px left above the keyboard.
    expect(field.getBoundingClientRect().top + 20).toBeCloseTo(200, -1)
    expect(box.querySelector('[aria-hidden="true"]')).not.toBeNull()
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

  it("keeps a search box inside the list of a sheet, below the sheet's title, not at the top of the screen (10.16)", () => {
    const group = document.createElement("div")
    group.setAttribute("data-search-field", "true")
    box.removeChild(field)
    group.appendChild(field)
    box.appendChild(group)
    layout(box, field, { content: 2000, client: 250, fieldTop: 400 })
    // The sheet's list shows from 150 to 400 px; its title sits above 150.
    box.getBoundingClientRect = () => ({ top: 150, bottom: 400, height: 250, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    group.getBoundingClientRect = () => ({ top: 400 - box.scrollTop, height: 520, bottom: 0, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    centreField(field)
    expect(400 - box.scrollTop).toBe(150 + 8)
  })

  it("puts any field with the Search key at the top of what is visible, leaving the room below for its results (10.16)", () => {
    field.setAttribute("enterkeyhint", "search")
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    centreField(field)
    expect(field.getBoundingClientRect().top).toBe(8)
  })

  it("steps back from something drawn over the field where it landed, such as a list's scroll-up arrow (10.16)", () => {
    field.setAttribute("enterkeyhint", "search")
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    const arrow = document.createElement("div")
    arrow.getBoundingClientRect = () => ({ top: 0, bottom: 44, height: 44, left: 0, right: 100, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    document.elementFromPoint = ((_x: number, y: number) => (y < 44 ? arrow : field)) as typeof document.elementFromPoint
    try {
      centreField(field)
      // At the top (8 px) it was under the 44 px arrow: moved down to clear it.
      expect(field.getBoundingClientRect().top).toBe(44 + 8)
    } finally {
      delete (document as { elementFromPoint?: unknown }).elementFromPoint
    }
  })

  it("leaves a field that is already well inside what is visible where it is, so Next through a form does not jump (10.16)", () => {
    layout(box, field, { content: 2000, client: 800, fieldTop: 150 })
    centreField(field)
    expect(box.scrollTop).toBe(0)
    // Near the bottom edge of the 400 px left above the keyboard: brought to the middle.
    layout(box, field, { content: 2000, client: 800, fieldTop: 350 })
    centreField(field)
    expect(field.getBoundingClientRect().top + 20).toBe(200)
  })

  it("glides to the next field when coming from another one, instead of jumping (10.16)", () => {
    layout(box, field, { content: 2000, client: 800, fieldTop: 1000 })
    const calls: ScrollToOptions[] = []
    const native = Element.prototype.scrollTo
    Element.prototype.scrollTo = function (this: Element, options?: ScrollToOptions | number) { if (this === box) calls.push(options as ScrollToOptions) } as typeof native
    // A scrollTo of its own on the node, as react-native-web adds, is not the one used.
    box.scrollTo = (() => { throw new Error("the list's own scrollTo") }) as typeof box.scrollTo
    try {
      centreField(field, { glide: true })
    } finally {
      Element.prototype.scrollTo = native
    }
    expect(calls).toEqual([{ top: 1000 + 20 - 200, behavior: "smooth" }])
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
