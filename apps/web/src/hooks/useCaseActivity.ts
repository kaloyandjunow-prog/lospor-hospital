"use client"

import { useCallback, useMemo } from "react"
import { useTranslations } from "next-intl"
import {
  CASE_ACTIVITY_PALETTE,
  caseActivityColourIndex,
  caseActivityColourIndexes,
  splitCaseActivitySection,
  type CaseActivityEntryAuthor,
  type CaseActivitySectionChange,
} from "@lospor/core/case-activity"
import type { CasePresencePerson } from "@lospor/core/case-presence"
import type { CaseActivitySnapshot } from "@/lib/case-activity-store"

export type ActivityPerson = CasePresencePerson & { userId: string }

/** The reader is always this blue; the others get the shared palette. */
export const ACTIVITY_YOU_COLOUR = "#3b82f6"

export type CaseActivityView = {
  enabled: boolean
  you: string | null
  others: ActivityPerson[]
  colourOf: (userId: string | null | undefined) => string
  nameOf: (userId: string | null | undefined) => string
  peopleAt: (section: string) => ActivityPerson[]
  entry: (id: string) => CaseActivityEntryAuthor | null
  section: (key: string) => CaseActivitySectionChange | null
  glow: CaseActivitySnapshot["glow"]
}

/** Editing cues ready to draw, from a store snapshot: colours, names, who is where. */
export function useCaseActivityView(snapshot: CaseActivitySnapshot): CaseActivityView {
  const { presence, activity, glow } = snapshot
  const enabled = presence?.activity === true
  const people = useMemo(() => (enabled ? presence?.people ?? [] : []).filter((person): person is ActivityPerson => !!person.userId), [enabled, presence])
  const you = people.find(person => person.you)?.userId ?? activity?.you ?? null
  const others = useMemo(() => people.filter(person => !person.you), [people])
  const assigned = useMemo(() => caseActivityColourIndexes(people.map(person => person.userId), you), [people, you])
  const colourOf = useCallback((userId: string | null | undefined) => {
    if (!userId) return "#94a3b8"
    if (userId === you) return ACTIVITY_YOU_COLOUR
    return CASE_ACTIVITY_PALETTE[caseActivityColourIndex(userId, assigned)]
  }, [assigned, you])
  const nameOf = useCallback((userId: string | null | undefined) => (
    userId ? activity?.names[userId] ?? people.find(person => person.userId === userId)?.name ?? "?" : "?"
  ), [activity, people])
  const peopleAt = useCallback((section: string) => others.filter(person => {
    if (!person.section) return false
    if (person.section === section) return true
    return !section.includes(":") && splitCaseActivitySection(person.section).part === section
  }), [others])
  // The same object while nothing it is made of changed: what draws from it must not start over on every render.
  return useMemo(() => ({
    enabled,
    you,
    others,
    colourOf,
    nameOf,
    peopleAt,
    entry: (id: string) => (enabled ? activity?.entries[id] ?? null : null),
    section: (key: string) => (enabled ? activity?.sections[key] ?? null : null),
    glow: enabled ? glow : NO_GLOW,
  }), [enabled, you, others, colourOf, nameOf, peopleAt, activity, glow])
}

const NO_GLOW: CaseActivitySnapshot["glow"] = { entries: {}, sections: {}, fields: {} }

/** "Дихателни пътища", "Медикаменти", "Постоперативно": where a person is, in words. */
export function useCaseActivitySectionLabel(): (section: string | null | undefined) => string {
  const t = useTranslations("caseActivity")
  return useCallback((section: string | null | undefined) => {
    const { part, section: key } = splitCaseActivitySection(section)
    if (!part) return ""
    const scoped = key ? `${part}.${key}` : null
    return scoped && t.has(scoped) ? t(scoped) : t(`parts.${part}`)
  }, [t])
}
