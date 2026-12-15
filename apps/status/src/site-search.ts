import { localize, type StatusLocale } from "./locale.js"
import { escapeHtml } from "./util.js"
import { EXTRA_PAGES, NAV_GROUPS, type NavGroup, type NavItem, type NavSection, type NavTab, type StatusAudience } from "./ui-shell.js"

/**
 * Search across Status (Hospital 1.23.0).
 *
 * Pages, their tabs and their sections come from the site's list in
 * ui-shell.ts, with the words people use for them. Fields are not listed by
 * hand: they are read from the pages themselves, as this hospital's Status
 * shows them now, so a renamed label or a new question is found without anyone
 * remembering to add it anywhere.
 */

/** One page or tab as it is shown, and the sections a field on it can belong to. */
export type SearchPage = {
  group: NavGroup | null
  item: NavItem
  tab: NavTab | null
  path: string
  sections: readonly NavSection[]
}

/** A labelled field found on a page, and the section it sits in. */
export type SearchField = {
  path: string
  label: string
  section: string | null
  /** The id of the box the label names, so a result opens the page right at it. */
  target: string | null
}

/** The id of the box a label names: its for="…", or a box inside it, or the label's own. */
export function labelTarget(label: string): string | null {
  const forId = /^<label\b[^>]*\bfor="([^"]+)"/.exec(label)?.[1]
  if (forId) return forId
  return /<(?:input|select|textarea)\b[^>]*\bid="([^"]+)"/.exec(label)?.[1]
    ?? /^<label\b[^>]*\bid="([^"]+)"/.exec(label)?.[1]
    ?? null
}

const fnv = (text: string) => {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193)
  return (hash >>> 0).toString(36)
}

/**
 * Gives every label that names no box with an id (most tick boxes) an address
 * of its own, made from its text, so a search result can open the page right
 * at it. The same label on the same page always gets the same address.
 */
export function withFieldAddresses(html: string): string {
  const seen = new Map<string, number>()
  return html.replace(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi, (label, attributes: string, inner: string) => {
    if (labelTarget(label)) return label
    const text = visibleText(inner)
    if (text.length < 2) return label
    const count = seen.get(text) ?? 0
    seen.set(text, count + 1)
    return `<label id="f-${fnv(`${text}\u0000${count}`)}"${attributes}>${inner}</label>`
  })
}

export type SearchHit = {
  kind: "page" | "tab" | "section" | "field"
  href: string
  title: string
  trail: string
}

const label = (locale: StatusLocale, entry: { en: string; bg: string }) => locale === "bg" ? entry.bg : entry.en

/** Every page and tab the audience may open, each once, in menu order. */
export function searchPages(audience: StatusAudience): SearchPage[] {
  const pages: SearchPage[] = []
  const add = (group: NavGroup | null, item: NavItem) => {
    if (!item.audiences.includes(audience)) return
    if (item.tabs?.length) {
      for (const tab of item.tabs) pages.push({ group, item, tab, path: tab.path, sections: tab.sections ?? [] })
    } else {
      pages.push({ group, item, tab: null, path: item.path, sections: item.sections ?? [] })
    }
  }
  for (const group of NAV_GROUPS) for (const item of group.items) add(group, item)
  for (const item of EXTRA_PAGES) if (item.id !== "search") add(null, item)
  return pages
}

const BLOCKS = /<(script|style|select|textarea|svg)\b[\s\S]*?<\/\1>/gi

/** Text as a reader sees it: tags dropped, entities decoded, spaces folded. */
export function visibleText(html: string): string {
  return html
    .replace(BLOCKS, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
}

/** Where each of the page's sections starts, by its anchor. */
export function sectionStarts(html: string, sections: readonly NavSection[]): { id: string; at: number }[] {
  return sections
    .map(section => ({ id: section.id, at: html.indexOf(`id="${section.id}"`) }))
    .filter(start => start.at >= 0)
    .sort((a, b) => a.at - b.at)
}

/**
 * The labelled fields of one rendered page. Only the page's own content
 * (<main>) is read, so the menus and the header are not fields.
 */
export function fieldsOf(html: string, page: Pick<SearchPage, "path" | "sections">): SearchField[] {
  const start = html.indexOf("<main")
  const end = html.lastIndexOf("</main>")
  if (start < 0 || end < start) return []
  const main = html.slice(start, end)
  const starts = sectionStarts(main, page.sections)
  const fields: SearchField[] = []
  const seen = new Set<string>()
  for (const match of main.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const text = visibleText(match[1]!).slice(0, 140)
    const target = labelTarget(match[0])
    if (text.length < 2) continue
    const at = match.index ?? 0
    const section = starts.filter(entry => entry.at <= at).at(-1)?.id ?? null
    const key = `${section}\u0000${text}`
    if (seen.has(key)) continue
    seen.add(key)
    fields.push({ path: page.path, label: text, section, target: target && main.includes(`id="${target}"`) ? target : null })
  }
  return fields
}

/**
 * Labels that every form carries (the administrator password, the reason for a
 * change) say nothing about where a setting is. A label found on this many
 * pages or more is left out of the results.
 */
const COMMON_LABEL_PAGES = 4

export function withoutCommonLabels(fields: readonly SearchField[]): SearchField[] {
  // "Administrator password (transport lock)" is the same label as "Administrator password".
  const base = (label: string) => label.replace(/\s*\([^)]*\)\s*$/, "")
  const pagesWith = new Map<string, Set<string>>()
  for (const field of fields) {
    const pages = pagesWith.get(base(field.label)) ?? new Set<string>()
    pages.add(field.path)
    pagesWith.set(base(field.label), pages)
  }
  return fields.filter(field => (pagesWith.get(base(field.label))?.size ?? 0) < COMMON_LABEL_PAGES)
}

/** Lower case, one space, no quotation marks: "Вероятно сега" finds „Вероятно сега“. */
export function normalizeSearch(text: string): string {
  return text.toLocaleLowerCase("bg").replace(/[„“”"'«»]/g, "").replace(/\s+/g, " ").trim()
}

const matchesAll = (words: readonly string[], text: string) => words.every(word => text.includes(word))

function scoreOf(words: readonly string[], names: string, extra: string): number {
  if (!matchesAll(words, `${names} ${extra}`)) return 0
  const query = words.join(" ")
  if (names.split(" | ").includes(query)) return 100
  if (names.split(" | ").some(name => name.startsWith(query))) return 80
  if (matchesAll(words, names)) return 60
  return 30
}

const KIND_WEIGHT: Record<SearchHit["kind"], number> = { page: 4, tab: 3, section: 2, field: 1 }

/**
 * Pages, tabs, sections and fields that contain every word of the query, best
 * first. A page is found by its names, its description and its search words; a
 * field by its label as the page shows it in the reader's language.
 */
export function searchSite(
  query: string,
  pages: readonly SearchPage[],
  fields: readonly SearchField[],
  locale: StatusLocale,
  limit = 40,
): SearchHit[] {
  const words = normalizeSearch(query).split(" ").filter(Boolean)
  if (!words.length) return []
  const scored: (SearchHit & { score: number })[] = []
  const both = (entry: { en: string; bg: string }) => normalizeSearch(`${entry.en} | ${entry.bg}`)
  const pageTrail = (page: SearchPage) => [page.group && page.group.items.length > 1 ? label(locale, page.group) : null, label(locale, page.item), page.tab ? label(locale, page.tab) : null]
    .filter((part): part is string => Boolean(part))
  const seenItems = new Set<string>()
  for (const page of pages) {
    if (!seenItems.has(page.item.id)) {
      seenItems.add(page.item.id)
      const score = scoreOf(words, both(page.item), normalizeSearch(`${page.item.kw ?? ""} ${page.item.descEn} ${page.item.descBg}`))
      if (score) {
        scored.push({
          kind: "page", href: page.item.path, title: label(locale, page.item),
          trail: page.group && page.group.items.length > 1 ? label(locale, page.group) : "",
          score: score * 10 + KIND_WEIGHT.page,
        })
      }
    }
    if (page.tab) {
      const score = scoreOf(words, both(page.tab), normalizeSearch(page.tab.kw ?? ""))
      if (score) scored.push({ kind: "tab", href: page.path, title: label(locale, page.tab), trail: pageTrail(page).slice(0, -1).join(" › "), score: score * 10 + KIND_WEIGHT.tab })
    }
    for (const section of page.sections) {
      const score = scoreOf(words, both(section), normalizeSearch(section.kw ?? ""))
      if (score) scored.push({ kind: "section", href: `${page.path}#${section.id}`, title: label(locale, section), trail: pageTrail(page).join(" › "), score: score * 10 + KIND_WEIGHT.section })
    }
  }
  const pageByPath = new Map(pages.map(page => [page.path, page]))
  for (const field of fields) {
    const page = pageByPath.get(field.path)
    if (!page) continue
    const score = scoreOf(words, normalizeSearch(field.label), "")
    if (!score) continue
    const section = page.sections.find(entry => entry.id === field.section)
    scored.push({
      kind: "field",
      href: field.target ? `${page.path}#${field.target}` : section ? `${page.path}#${section.id}` : page.path,
      title: field.label,
      trail: [...pageTrail(page), ...(section ? [label(locale, section)] : [])].filter((part, index, parts) => part !== parts[index - 1]).join(" › "),
      score: score * 10 + KIND_WEIGHT.field,
    })
  }
  const unique = new Map<string, SearchHit & { score: number }>()
  for (const hit of scored.sort((a, b) => b.score - a.score)) {
    const key = `${hit.kind}\u0000${hit.href}\u0000${hit.title}`
    if (!unique.has(key)) unique.set(key, hit)
  }
  return [...unique.values()].slice(0, limit).map(({ score: _score, ...hit }) => hit)
}

/**
 * Reads every page the audience may open and collects its fields. Each page
 * is fetched as the signed-in operator would see it; a page that cannot be
 * read is skipped rather than failing the search.
 */
export async function collectFields(pages: readonly SearchPage[], fetchPage: (path: string) => Promise<string | null>): Promise<SearchField[]> {
  const fields: SearchField[] = []
  const queue = [...pages]
  const worker = async () => {
    for (let page = queue.shift(); page; page = queue.shift()) {
      const html = await fetchPage(page.path).catch(() => null)
      if (html) fields.push(...fieldsOf(html, page))
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  const order = new Map(pages.map((page, index) => [page.path, index]))
  return withoutCommonLabels(fields.sort((a, b) => (order.get(a.path) ?? 0) - (order.get(b.path) ?? 0)))
}

const KIND_TEXT: Record<SearchHit["kind"], [string, string]> = {
  page: ["Page", "Страница"],
  tab: ["Tab", "Подстраница"],
  section: ["Section", "Раздел"],
  field: ["Setting", "Настройка"],
}

/** The search page's own content: the box again, and the results. */
export function searchBody(query: string, hits: readonly SearchHit[], locale: StatusLocale): string {
  const box = `<form class="search-page-form" role="search" method="get" action="/status/search"><label for="search-query">${localize(locale, "Search Status", "Търсене в Status")}</label><input type="search" id="search-query" name="q" value="${escapeHtml(query)}" maxlength="100" autocomplete="off"><button type="submit">${localize(locale, "Search", "Търсене")}</button></form>`
  if (!normalizeSearch(query)) {
    return `${box}<p class="search-hint">${localize(locale, "Type a page, a section or a setting, for example PIN, dantrolene or restart.", "Напишете страница, раздел или настройка, например ПИН, дантролен или рестартиране.")}</p>`
  }
  if (!hits.length) {
    return `${box}<p class="search-hint" role="status">${escapeHtml(localize(locale, `Nothing in Status matches "${query}".`, `Нищо в Status не отговаря на „${query}“.`))}</p>`
  }
  const rows = hits.map(hit => `<li><a href="${escapeHtml(hit.href)}"><span class="search-kind">${escapeHtml(localize(locale, KIND_TEXT[hit.kind][0], KIND_TEXT[hit.kind][1]))}</span><b>${escapeHtml(hit.title)}</b>${hit.trail ? `<small>${escapeHtml(hit.trail)}</small>` : ""}</a></li>`).join("")
  return `${box}<p class="search-hint" role="status">${localize(locale, `${hits.length} found`, `Намерени: ${hits.length}`)}</p><ol class="search-results">${rows}</ol>`
}

export const SEARCH_STYLE = `
.site-search{flex:1 1 220px;max-width:420px;margin:0}
.site-search input{margin:0;padding:.45rem .7rem;border-radius:10px}
.search-page-form{display:flex;flex-wrap:wrap;gap:.5rem;align-items:end;max-width:720px}
.search-page-form label{flex:1 0 100%;margin:0}
.search-page-form input{flex:1 1 260px;margin:0}
.search-page-form button{margin:0}
.search-hint{color:var(--muted)}
.search-results{list-style:none;padding:0;margin:0;display:grid;gap:.5rem;max-width:860px}
.search-results a{display:grid;grid-template-columns:auto 1fr;gap:.1rem .7rem;align-items:baseline;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:.65rem .85rem;text-decoration:none;color:var(--ink)}
.search-results a:hover,.search-results a:focus-visible{border-color:var(--accent,var(--info))}
.search-results small{grid-column:2;color:var(--muted)}
:is(input,select,textarea,label):target{scroll-margin-top:30vh;outline:3px solid var(--accent,var(--info));outline-offset:3px;animation:search-found 2.4s ease-out 1}
@keyframes search-found{0%,40%{box-shadow:0 0 0 8px color-mix(in srgb,var(--accent,var(--info)) 35%,transparent)}100%{box-shadow:none}}
@media (prefers-reduced-motion:reduce){:is(input,select,textarea,label):target{animation:none}}
.search-kind{grid-row:1/3;font-size:.75rem;font-weight:650;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;min-width:6.5rem}
`
