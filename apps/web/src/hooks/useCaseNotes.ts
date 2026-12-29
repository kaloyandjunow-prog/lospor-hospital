"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { mergeNoteText } from "@lospor/core/edit-conflict"

const NOTES_MAX = 1000

/** Notes changed on another device while they were edited here: the text saved there, to choose from. */
export type NotesQuestion = { theirs: string }

/**
 * The case's notes, saved a moment after typing stops. One text for the whole case, so before it is written it is
 * compared with what the server holds (10.21.1): what each side added stays, and where both changed the same text the
 * person is asked. Saved as it stood, this page put its old copy back over a colleague's note.
 */
export function useCaseNotes(caseId: string, initial: string) {
  const [notes, setNotes] = useState(initial)
  const [saveFailed, setSaveFailed] = useState(false)
  const [question, setQuestion] = useState<NotesQuestion | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The last edit the debounce is still holding, so that leaving the page can send it instead of dropping it.
  const pendingRef = useRef<string | null>(null)
  const textRef = useRef(initial)
  const knownRef = useRef(initial.trim())
  const show = useCallback((value: string) => { textRef.current = value; setNotes(value) }, [])

  const read = useCallback(async (): Promise<string | null> => {
    const response = await fetch(`/api/cases/${caseId}`, { cache: "no-store" })
    if (!response.ok) throw new Error(String(response.status))
    const record = await response.json() as { notes?: string | null }
    return record.notes ?? ""
  }, [caseId])

  const write = useCallback(async (value: string, keepalive = false) => {
    const response = await fetch(`/api/cases/${caseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: value }),
      keepalive,
    })
    // A refusal (the case is being edited elsewhere, or was handed on) is as much a failure as a dropped
    // connection: the note on screen is not the note on the server, and nothing used to say so.
    if (!response.ok) throw new Error(String(response.status))
  }, [caseId])

  const save = useCallback(async (value: string) => {
    try {
      const stored = await read() ?? ""
      // Typed on while it was read: the newer text has its own save coming.
      if (textRef.current !== value) return
      const kept = mergeNoteText({ known: knownRef.current, mine: value, stored, max: NOTES_MAX })
      if (kept === null) { setQuestion({ theirs: stored }); return }
      if (kept !== stored) await write(kept)
      setSaveFailed(false)
      // Typed on while it was saved: the next save compares with the copy that text was made on.
      if (kept !== value && textRef.current !== value) return
      knownRef.current = kept.trim()
      if (kept !== value) show(kept)
    } catch {
      setSaveFailed(true)
    }
  }, [read, show, write])

  const change = useCallback((value: string) => {
    show(value)
    if (timerRef.current) clearTimeout(timerRef.current)
    pendingRef.current = value
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      pendingRef.current = null
      void save(value)
    }, 800)
  }, [save, show])

  /** The box is opened: it shows the notes as they are now, not as they were when the page was. */
  const refresh = useCallback(() => {
    const before = textRef.current
    void read().then(stored => {
      if (stored === null || pendingRef.current !== null || textRef.current !== before || before.trim() !== knownRef.current) return
      knownRef.current = stored.trim()
      show(stored)
    }).catch(() => {})
  }, [read, show])

  const answer = useCallback((keepTheirs: boolean) => {
    if (!question) return
    setQuestion(null)
    knownRef.current = question.theirs.trim()
    if (keepTheirs) { show(question.theirs); setSaveFailed(false) }
    else void save(textRef.current)
  }, [question, save, show])

  // Send an edit still waiting out its delay when the component goes away (another case, another page) or the
  // tab is closed. keepalive lets the request finish after the page is gone.
  useEffect(() => {
    const flush = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
      const value = pendingRef.current
      pendingRef.current = null
      if (value !== null) void write(value, true).then(() => { setSaveFailed(false) }, () => { setSaveFailed(true) })
    }
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [write])

  return { notes, change, refresh, saveFailed, question, answer }
}
