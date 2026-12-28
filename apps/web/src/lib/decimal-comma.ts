/**
 * A decimal comma in a number box, for the whole web app (10.19.2). A browser set to a language that writes 1.5 drops the
 * comma from `<input type="number">` without a word: 1,5 mg became 15 and 0,05 became 5. The comma is put in as a point,
 * typed or pasted, in every browser language; what the box shows is then what was meant.
 */
export function installDecimalComma(doc: Document = document): () => void {
  const onBeforeInput = (event: InputEvent) => {
    const box = event.target
    if (!(box instanceof HTMLInputElement) || box.type !== "number" || !event.data?.includes(",") || !event.cancelable) return
    event.preventDefault()
    doc.execCommand("insertText", false, event.data.replace(/,/g, "."))
  }
  doc.addEventListener("beforeinput", onBeforeInput, true)
  return () => doc.removeEventListener("beforeinput", onBeforeInput, true)
}
