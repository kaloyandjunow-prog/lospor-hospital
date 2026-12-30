"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { centreField } from "@/lib/centre-field"

// `source` ("manual" | "ai-scan" | "import") is per-item provenance. TagInput
// itself never sets it — callers that add AI- or import-derived tags stamp it
// before/after onChange — but the type has to admit the field or it gets
// dropped on the next spread inside this component.
export type Tag = { label: string; sub?: string; code?: string; system?: string; labelEn?: string; labelBg?: string; inn?: string; atcCode?: string; group?: string; domain?: string; description?: string; domainBg?: string; descriptionBg?: string; sourceLabel?: string; sourceVocabulary?: string; suggestedCodes?: string[]; imported?: Record<string, unknown>; source?: "manual" | "ai-scan" | "import" }

interface Props<T> {
  value: Tag[]
  onChange: (tags: Tag[]) => void
  searchUrl: string
  renderSuggestion: (item: T) => Tag
  placeholder?: string
  disabled?: boolean
  /** The entries are shown elsewhere (the comorbidities, by body system): not here a second time. */
  hideTags?: boolean
  allowFreeText?: boolean
  minSearchLength?: number
  /** Suggestions known without asking the server, shown above its own (10.18.0: allergens that are not medicines). */
  extraSuggestions?: (query: string) => T[]
  /**
   * Offer what was typed as the dropdown's last row, so an entry that is not
   * in the list can be added as written (10.6.0, current medications). The
   * chip of such an entry carries `typedMark`. Implies free text.
   */
  freeTextRow?: { label: (typed: string) => string; typedMark: string; isTyped: (tag: Tag) => boolean }
}

// Module-level client cache — persists for the browser session
const clientCache = new Map<string, unknown[]>()

export function TagInput<T>({
  value, onChange, searchUrl, renderSuggestion,
  placeholder = "Type to search…", disabled, hideTags,
  allowFreeText = true,
  minSearchLength = 3,
  extraSuggestions,
  freeTextRow,
}: Props<T>) {
  const freeText = allowFreeText || !!freeTextRow
  const [query, setQuery]             = useState("")
  const [found, setSuggestions]       = useState<T[]>([])
  const [open, setOpen]               = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 0 })
  const inputRef                      = useRef<HTMLInputElement>(null)
  const known = query.trim().length >= minSearchLength ? extraSuggestions?.(query.trim()) ?? [] : []
  const suggestions = known.length ? [...known, ...found] : found
  const containerRef                  = useRef<HTMLDivElement>(null)
  const debounceRef                   = useRef<ReturnType<typeof setTimeout> | null>(null)

  function updatePos() {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setDropdownPos({
      top:   rect.bottom + window.scrollY + 4,
      left:  rect.left   + window.scrollX,
      width: rect.width,
    })
  }

  const search = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (q.trim().length < minSearchLength) {
      setSuggestions([])
      return
    }
    const cacheKey = `${searchUrl}::${q.toLowerCase()}`
    if (clientCache.has(cacheKey)) {
      setSuggestions(clientCache.get(cacheKey)! as T[])
      return
    }
    debounceRef.current = setTimeout(async () => {
      try {
        const sep  = searchUrl.includes("?") ? "&" : "?"
        const res  = await fetch(`${searchUrl}${sep}q=${encodeURIComponent(q)}`)
        const data: T[] = await res.json()
        if (Array.isArray(data) && data.length > 0) clientCache.set(cacheKey, data)
        setSuggestions(data)
      } catch {
        setSuggestions([])
      }
    }, 150)
  }, [minSearchLength, searchUrl])

  function openDropdown() {
    updatePos()
    setOpen(true)
    setHighlighted(0)
  }

  function closeDropdown() {
    setOpen(false)
    setSuggestions([])
    if (debounceRef.current) clearTimeout(debounceRef.current)
  }

  function addTag(item: T) {
    const tag = renderSuggestion(item)
    if ((value ?? []).some(t => t.label === tag.label)) { closeDropdown(); return }
    onChange([...(value ?? []), tag])
    setQuery("")
    setSuggestions([])
    setOpen(false)
    inputRef.current?.focus()
  }

  function addFreeText(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    if ((value ?? []).some(t => t.label === trimmed)) { setQuery(""); setOpen(false); return }
    onChange([...(value ?? []), { label: trimmed }])
    setQuery("")
    setSuggestions([])
    setOpen(false)
    inputRef.current?.focus()
  }

  // Several typed entries at once (10.9.0): each part before a comma is its own pill, as written. Used for pasted text and for
  // virtual keyboards, where the comma arrives in the text and not as a key press.
  function addManyFreeText(texts: string[]) {
    const known = new Set((value ?? []).map(tag => tag.label))
    const added: Tag[] = []
    for (const text of texts) {
      const trimmed = text.trim()
      if (!trimmed || known.has(trimmed)) continue
      known.add(trimmed)
      added.push({ label: trimmed })
    }
    if (added.length > 0) onChange([...(value ?? []), ...added])
  }

  function removeTag(label: string) {
    onChange((value ?? []).filter(t => t.label !== label))
  }

  // The typed row sits after the suggestions and is reached like one of them.
  const typedRow = !!freeTextRow && query.trim().length >= minSearchLength
  const rowCount = suggestions.length + (typedRow ? 1 : 0)

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && open) { e.preventDefault(); setHighlighted(h => Math.min(h + 1, rowCount - 1)); return }
    if (e.key === "ArrowUp"   && open) { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)); return }
    if (e.key === "Escape") { e.preventDefault(); closeDropdown(); return }
    if (e.key === "Enter") {
      e.preventDefault()
      if (open && suggestions[highlighted]) addTag(suggestions[highlighted])
      else if (freeText && query.trim()) addFreeText(query)
      return
    }
    // A comma right after a digit may be a decimal comma ("0,5 g"): it is typed, and the text decides once the next character
    // comes (10.9.0). Any other comma ends the entry.
    if (e.key === "," && !/\d$/.test(query)) {
      e.preventDefault()
      if (freeText && query.trim()) addFreeText(query)
      return
    }
    if (e.key === "Backspace" && query === "" && !hideTags && (value ?? []).length > 0) {
      onChange((value ?? []).slice(0, -1))
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    let q = e.target.value
    if (freeText && q.includes(",")) {
      const parts = splitFreeText(q)
      if (parts.length > 1) {
        addManyFreeText(parts.slice(0, -1))
        q = (parts[parts.length - 1] ?? "").replace(/^\s+/, "")
      }
    }
    setQuery(q)
    if (q.trim().length >= minSearchLength) {
      openDropdown()
      search(q)
    } else {
      setSuggestions([])
      setOpen(false)
    }
  }

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      const target = e.target as Node
      if (containerRef.current?.contains(target)) return
      const portal = document.getElementById("tag-input-portal")
      if (portal?.contains(target)) return
      closeDropdown()
    }
    document.addEventListener("mousedown", handle)
    return () => document.removeEventListener("mousedown", handle)
  }, [])

  // Reposition on scroll/resize
  useEffect(() => {
    if (!open) return
    window.addEventListener("scroll", updatePos, true)
    window.addEventListener("resize", updatePos)
    return () => {
      window.removeEventListener("scroll", updatePos, true)
      window.removeEventListener("resize", updatePos)
    }
  }, [open])

  // The results arrive after the typing: the field and its list are placed again so all of it is above the keyboard
  // (touch and keyboard only; centreField does nothing with a mouse).
  useEffect(() => {
    if (!open || rowCount === 0) return
    const frame = requestAnimationFrame(() => { if (inputRef.current && document.activeElement === inputRef.current) centreField(inputRef.current) })
    return () => cancelAnimationFrame(frame)
  }, [open, rowCount])

  const dropdown = open && rowCount > 0 && typeof document !== "undefined"
    ? createPortal(
        <div
          id="tag-input-portal"
          style={{
            position: "absolute",
            top:   dropdownPos.top,
            left:  dropdownPos.left,
            width: dropdownPos.width,
            zIndex: 9999,
          }}
          className="bg-white dark:bg-[#1c1c1c] border border-slate-200 dark:border-[#2e2e2e] rounded-lg shadow-xl max-h-[32rem] overflow-y-auto"
        >
          {suggestions.map((item, idx) => {
            const tag = renderSuggestion(item)
            return (
              <button
                key={idx}
                type="button"
                className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                  idx === highlighted
                    ? "bg-blue-50 dark:bg-blue-900/40"
                    : "hover:bg-slate-50 dark:hover:bg-[#2a2a2a]"
                }`}
                onMouseEnter={() => setHighlighted(idx)}
                onMouseDown={e => { e.preventDefault(); addTag(item) }}
              >
                <span className="font-medium text-slate-800 dark:text-[#e5e5e5]">{tag.label}</span>
                {tag.sub && <span className="text-slate-400 dark:text-[#888] text-xs ml-2">{tag.sub}</span>}
              </button>
            )
          })}
          {typedRow && (
            <button
              type="button"
              data-testid="tag-input-typed-row"
              className={`w-full text-left px-3 py-2 text-sm italic border-t border-slate-100 dark:border-[#2e2e2e] transition-colors ${
                highlighted === suggestions.length
                  ? "bg-blue-50 dark:bg-blue-900/40"
                  : "hover:bg-slate-50 dark:hover:bg-[#2a2a2a]"
              }`}
              onMouseEnter={() => setHighlighted(suggestions.length)}
              onMouseDown={e => { e.preventDefault(); addFreeText(query) }}
            >
              {freeTextRow!.label(query.trim())}
            </button>
          )}
        </div>,
        document.body
      )
    : null

  return (
    <>
      {/* The field and its results (drawn in a portal): placed together above the on-screen keyboard (centre-field.ts). */}
      <div ref={containerRef} data-search-field="true" data-search-results="tag-input-portal">
        <div
          className="flex flex-wrap gap-1.5 min-h-[2.25rem] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-within:ring-1 focus-within:ring-ring cursor-text"
          onClick={() => inputRef.current?.focus()}
        >
          {!hideTags && (value ?? []).map(tag => (
            <span
              key={tag.label}
              className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 text-xs font-medium px-2 py-0.5 rounded-xl max-w-full"
            >
              <span className="min-w-0 break-words">{tag.label}</span>
              {tag.sub && <span className="shrink-0 max-w-[45%] break-words text-blue-400 text-xs"> ({tag.sub})</span>}
              {freeTextRow?.isTyped(tag) && <span className="text-blue-500 text-xs italic" data-testid="tag-input-typed-mark">· {freeTextRow.typedMark}</span>}
              {!disabled && (
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); removeTag(tag.label) }}
                  className="shrink-0 hover:text-blue-600"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
          <input
            ref={inputRef}
            value={query}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => { if (query.trim().length >= minSearchLength) { openDropdown(); search(query) } }}
            placeholder={(value ?? []).length === 0 ? placeholder : ""}
            disabled={disabled}
            className="flex-1 min-w-[140px] bg-transparent outline-none placeholder:text-muted-foreground text-sm"
          />
        </div>
      </div>
      {dropdown}
    </>
  )
}

/**
 * Typed or pasted text cut into entries at its commas (10.9.0), except a decimal comma: one between two digits ("Аспирин 0,5 g"),
 * or one right after a digit at the end of what is typed so far, which waits for the next character to tell.
 */
export function splitFreeText(text: string): string[] {
  const parts: string[] = []
  let current = ""
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!
    if (char === ",") {
      const before = /\d/.test(text[index - 1] ?? "")
      const after = text[index + 1]
      const decimal = before && (after === undefined || /\d/.test(after))
      if (!decimal) { parts.push(current); current = ""; continue }
    }
    current += char
  }
  parts.push(current)
  return parts
}
