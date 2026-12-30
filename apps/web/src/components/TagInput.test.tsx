// @vitest-environment jsdom

import { searchAllergens } from "@lospor/core/allergens"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { isTypedMedication } from "@lospor/core/preop-orders"
import { TagInput, type Tag } from "./TagInput"
import { diagnosisFreeTextRow } from "@/components/forms/diagnosis-free-text"

/**
 * A current medication not in the list, typed as written (10.6.0). Where the
 * hospital allows it the dropdown always ends with a row that adds the typed
 * text; the drug list stays the first choice, so Enter still picks a hit.
 */
type Drug = { name: string; inn: string; atc: string }

const freeTextRow = {
  label: (typed: string) => `Add "${typed}" as written`,
  typedMark: "typed",
  isTyped: isTypedMedication,
}

function renderInput(value: Tag[], onChange: (tags: Tag[]) => void, withRow: boolean) {
  return render(
    <TagInput<Drug>
      value={value}
      onChange={onChange}
      searchUrl="/api/search/drugs"
      renderSuggestion={item => ({ label: item.name, inn: item.inn, atcCode: item.atc })}
      allowFreeText={false}
      freeTextRow={withRow ? freeTextRow : undefined}
    />,
  )
}

async function type(text: string) {
  const input = screen.getByRole("textbox")
  fireEvent.change(input, { target: { value: text } })
  // The search is debounced by 150 ms.
  await act(async () => { await vi.advanceTimersByTimeAsync(200) })
  return input
}

describe("typing a medication that is not in the list", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("adds the typed text from the last row, and marks the chip", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => [] })))
    const onChange = vi.fn()
    renderInput([], onChange, true)
    await type("Билков чай")
    fireEvent.mouseDown(screen.getByTestId("tag-input-typed-row"))
    expect(onChange).toHaveBeenCalledWith([{ label: "Билков чай" }])

    renderInput([{ label: "Билков чай" }, { label: "Bisoprolol", inn: "bisoprolol", atcCode: "C07AB07" }], () => {}, true)
    expect(screen.getAllByTestId("tag-input-typed-mark")).toHaveLength(1)
  })

  it("keeps Enter on the first drug found", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => [{ name: "Bisoprolol 5 mg", inn: "bisoprolol", atc: "C07AB07" }] })))
    const onChange = vi.fn()
    renderInput([], onChange, true)
    const input = await type("bisop")
    fireEvent.keyDown(input, { key: "Enter" })
    expect(onChange).toHaveBeenCalledWith([{ label: "Bisoprolol 5 mg", inn: "bisoprolol", atcCode: "C07AB07" }])
  })

  it("offers no typed row, and adds nothing on Enter, where the hospital has not allowed it", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => [] })))
    const onChange = vi.fn()
    renderInput([], onChange, false)
    const input = await type("Билков чай")
    expect(screen.queryByTestId("tag-input-typed-row")).toBeNull()
    fireEvent.keyDown(input, { key: "Enter" })
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("suggestions known without the server (10.18.0)", () => {
  it("are there at once, first, and Enter takes the first of them", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => [] })))
    const onChange = vi.fn()
    render(<TagInput<Drug> value={[]} onChange={onChange} searchUrl="/api/search/drugs" renderSuggestion={item => ({ label: item.name })}
      extraSuggestions={query => searchAllergens(query, "bg").map(name => ({ name }) as Drug)} freeTextRow={freeTextRow} />)
    const input = screen.getByRole("textbox")
    fireEvent.change(input, { target: { value: "яйце" } })
    expect(screen.getByText("Яйца")).toBeTruthy()
    expect(screen.getByTestId("tag-input-typed-row")).toBeTruthy()
    fireEvent.keyDown(input, { key: "Enter" })
    expect(onChange).toHaveBeenCalledWith([{ label: "Яйца" }])
    // A drug group is offered before the medicines (10.22.0).
    fireEvent.change(input, { target: { value: "пеницилин" } })
    fireEvent.keyDown(input, { key: "Enter" })
    expect(onChange).toHaveBeenLastCalledWith([{ label: "Пеницилини" }])
    vi.unstubAllGlobals()
  })
})

describe("several entries typed or pasted with commas (10.9.0)", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  function free(onChange: (tags: Tag[]) => void, value: Tag[] = []) {
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => [] })))
    return render(<TagInput<Drug> value={value} onChange={onChange} searchUrl="/api/search/drugs" renderSuggestion={item => ({ label: item.name })} allowFreeText />)
  }

  it("makes each part before a comma its own pill, as written, and keeps the last part to finish", () => {
    const onChange = vi.fn()
    free(onChange)
    const input = screen.getByRole("textbox") as HTMLInputElement
    fireEvent.change(input, { target: { value: "Хипертония, Диабет тип 2,  астма" } })
    expect(onChange).toHaveBeenCalledWith([{ label: "Хипертония" }, { label: "Диабет тип 2" }])
    expect(input.value).toBe("астма")
  })

  it("skips empty parts and what is already there", () => {
    const onChange = vi.fn()
    free(onChange, [{ label: "Астма" }])
    fireEvent.change(screen.getByRole("textbox"), { target: { value: ",, Астма, Ново, " } })
    expect(onChange).toHaveBeenCalledWith([{ label: "Астма" }, { label: "Ново" }])
  })

  it("does nothing with a comma where free text is not allowed", () => {
    const onChange = vi.fn()
    render(<TagInput<Drug> value={[]} onChange={onChange} searchUrl="/api/search/icd10" renderSuggestion={item => ({ label: item.name })} allowFreeText={false} />)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "I10, E11" } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("splits at commas where the field has the typed-as-written row too: drugs and diagnoses, coded lists that the hospital opened", () => {
    const onChange = vi.fn()
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => [] })))
    render(<TagInput<Drug> value={[]} onChange={onChange} searchUrl="/api/search/icd10" renderSuggestion={item => ({ label: item.name })} allowFreeText={false} freeTextRow={diagnosisFreeTextRow(key => key)} />)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "I10 plus, rare syndrome, " } })
    expect(onChange).toHaveBeenCalledWith([{ label: "I10 plus" }, { label: "rare syndrome" }])
  })
})
