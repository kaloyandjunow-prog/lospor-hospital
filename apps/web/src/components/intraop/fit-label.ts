/**
 * The words of a bar's label that fit in the room it has (10.19.2). A short bar used to show half a word ("er's a…",
 * "10 …"); now it shows whole words, or nothing, and the full text is read by resting on the bar or in its menu.
 * The width is estimated from the length: the text is 12 px bold, and a wide letter must not end up cut.
 */
const CHAR_PX = 7.2

export const labelWidth = (text: string): number => [...text].length * CHAR_PX

export function fitWords(text: string, room: number): string {
  if (labelWidth(text) <= room) return text
  const words = text.split(" ")
  for (let count = words.length - 1; count > 0; count--) {
    let part = words.slice(0, count).join(" ")
    // Not a bracket left open, nor a separator with nothing after it.
    if (part.lastIndexOf("(") > part.lastIndexOf(")")) part = part.slice(0, part.lastIndexOf("("))
    part = part.replace(/[\s·,/(–-]+$/u, "")
    if (part && labelWidth(part) <= room) return part
  }
  return ""
}

const VOWEL = /[aeiouyаеиоуъюя]/i
/**
 * Where a long word may break in a narrow cell, with a hyphen: "Rocuro-nium", never "Rocuroni" / "um". Browsers only
 * hyphenate languages they have a dictionary for, so the places are marked here with soft hyphens.
 */
export function softBreaks(text: string): string {
  return text.replace(/\p{L}{9,}/gu, word => {
    let out = "", since = 0
    for (let i = 0; i < word.length; i++) {
      out += word[i]
      since++
      if (since >= 2 && i >= 3 && word.length - i - 1 >= 3 && VOWEL.test(word[i]!) && !VOWEL.test(word[i + 1]!) && VOWEL.test(word[i + 2]!)) { out += "\u00AD"; since = 0 }
    }
    return out
  })
}

/**
 * The room for a label that starts in column `col`: to the next change of the bar or to its end in this row, less what
 * the bar's real start and stop take off inside their columns.
 */
export function labelRoom({ col, lastCol, changes = [], colW, left = 0, right = 0 }: { col: number; lastCol: number; changes?: readonly number[]; colW: number; left?: number; right?: number }): number {
  const next = Math.min(...changes.filter(change => change > col), lastCol + 1)
  return (next - col) * colW - left - (next === lastCol + 1 ? right : 0)
}
