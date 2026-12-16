/**
 * Colour palettes for Status (1.23). A palette changes the accent (menu,
 * links, buttons) and the tint of the greys, in light and dark. The clinical
 * colours (green working, amber warning, red fault) are the same in every
 * palette, so no palette has a green, orange or red accent.
 *
 * Blue is the palette Status always had: it adds no rules. Every other one
 * is drawn from a neutral hue and saturation and two accents, and is checked
 * for contrast in palettes.test.ts.
 */

export const STATUS_PALETTES = [
  "blue", "navy", "sky", "denim", "indigo", "violet", "plum", "lavender",
  "teal", "ocean", "petrol", "slate", "stone", "chart-paper", "midnight", "high-contrast",
] as const
export type StatusPalette = typeof STATUS_PALETTES[number]
export const DEFAULT_PALETTE: StatusPalette = "blue"

type PaletteSpec = {
  en: string
  bg: string
  /** Hue and saturation (%) of the greys. */
  hue: number
  sat: number
  accentLight: string
  accentDark: string
  /** Pure black behind the dark theme. */
  black?: boolean
  /** Black or white backgrounds, darker grey text and firmer lines. */
  strong?: boolean
}

export const PALETTES: Record<StatusPalette, PaletteSpec> = {
  "blue": { en: "Blue", bg: "Синя", hue: 220, sat: 25, accentLight: "#3a5bd9", accentDark: "#8ea8ff" },
  "navy": { en: "Navy", bg: "Тъмносиня", hue: 222, sat: 30, accentLight: "#1e3a8a", accentDark: "#93b4fd" },
  "sky": { en: "Sky", bg: "Небесна", hue: 205, sat: 30, accentLight: "#0369a1", accentDark: "#7dd3fc" },
  "denim": { en: "Denim", bg: "Деним", hue: 215, sat: 15, accentLight: "#3e5f8a", accentDark: "#a3bde0" },
  "indigo": { en: "Indigo", bg: "Индиго", hue: 240, sat: 25, accentLight: "#4338ca", accentDark: "#a5b4fc" },
  "violet": { en: "Violet", bg: "Виолетова", hue: 265, sat: 25, accentLight: "#6d28d9", accentDark: "#c4b5fd" },
  "plum": { en: "Plum", bg: "Сливова", hue: 300, sat: 18, accentLight: "#86307a", accentDark: "#eaa6de" },
  "lavender": { en: "Lavender", bg: "Лавандула", hue: 255, sat: 20, accentLight: "#5f53bd", accentDark: "#bdb4f5" },
  "teal": { en: "Teal", bg: "Синьо-зелена", hue: 180, sat: 20, accentLight: "#0f766e", accentDark: "#5eead4" },
  "ocean": { en: "Ocean", bg: "Океан", hue: 192, sat: 25, accentLight: "#0e7490", accentDark: "#67e8f9" },
  "petrol": { en: "Petrol", bg: "Петролена", hue: 195, sat: 15, accentLight: "#1d5c6e", accentDark: "#8cc9da" },
  "slate": { en: "Slate", bg: "Графит", hue: 215, sat: 12, accentLight: "#334155", accentDark: "#cbd5e1" },
  "stone": { en: "Stone", bg: "Камък", hue: 30, sat: 8, accentLight: "#57534e", accentDark: "#e7e5e4" },
  "chart-paper": { en: "Chart paper", bg: "Хартия", hue: 40, sat: 30, accentLight: "#2b4a7a", accentDark: "#9fb8e0" },
  "midnight": { en: "Midnight", bg: "Полунощ", hue: 220, sat: 10, accentLight: "#2457d6", accentDark: "#60a5fa", black: true },
  "high-contrast": { en: "High contrast", bg: "Висок контраст", hue: 0, sat: 0, accentLight: "#000000", accentDark: "#ffffff", black: true, strong: true },
}

export function parsePalette(value: unknown): StatusPalette | null {
  return typeof value === "string" && (STATUS_PALETTES as readonly string[]).includes(value) ? value as StatusPalette : null
}

/** #rrggbb from hue (degrees), saturation and lightness (%). */
export function hslHex(hue: number, sat: number, light: number): string {
  const s = sat / 100
  const l = light / 100
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0")
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

/** `share` of `colour` over `base`, both #rrggbb. */
export function mixHex(colour: string, base: string, share: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16)
  return `#${[0, 1, 2].map(i => Math.round(part(colour, i) * share + part(base, i) * (1 - share)).toString(16).padStart(2, "0")).join("")}`
}

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [0, 1, 2].map(i => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255)
      .map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

export type PaletteTokens = Record<string, string>

/** The colour tokens a palette sets, light and dark. */
export function paletteTokens(id: StatusPalette): { light: PaletteTokens; dark: PaletteTokens } {
  const { hue, sat, accentLight, accentDark, black, strong } = PALETTES[id]
  const grey = (light: number, cap = sat) => hslHex(hue, Math.min(sat, cap), light)
  const lightCard = "#ffffff"
  const darkPaper = black ? "#000000" : grey(5)
  const darkCard = black ? "#0b0c0f" : grey(9)
  const light: PaletteTokens = {
    "--ink": strong ? "#000000" : grey(13, 30), "--muted": grey(strong ? 25 : 40, 12), "--line": grey(strong ? 55 : 89), "--paper": strong ? "#ffffff" : grey(97), "--card": lightCard,
    "--sunk": grey(95), "--off-s": grey(94), "--node": lightCard, "--wire": grey(80), "--field": grey(98), "--field-line": grey(strong ? 45 : 84),
    "--day-off": grey(89), "--accent": accentLight, "--info": accentLight, "--accent-fg": "#ffffff",
    "--btn-bg": accentLight, "--btn-fg": "#ffffff", "--glow": mixHex(accentLight, lightCard, 0.11),
  }
  const dark: PaletteTokens = {
    "--ink": strong ? "#ffffff" : grey(93, 30), "--muted": grey(strong ? 80 : 64, 12), "--line": grey(strong ? 45 : black ? 14 : 18), "--paper": darkPaper, "--card": darkCard,
    "--sunk": black ? "#050506" : grey(7), "--off-s": grey(black ? 8 : 12), "--node": black ? "#101114" : grey(12),
    "--wire": grey(black ? 22 : 25), "--field": grey(black ? 4 : 7), "--field-line": grey(strong ? 55 : 26), "--day-off": grey(black ? 14 : 18),
    "--accent": accentDark, "--info": accentDark, "--accent-fg": darkPaper,
    "--btn-bg": accentDark, "--btn-fg": darkPaper, "--glow": mixHex(accentDark, darkCard, 0.16),
  }
  return { light, dark }
}

/**
 * The rules of one palette, for the page being drawn. They outrank the
 * layout's own colours: light at one attribute more, dark at one more again,
 * so the computer's or the chosen dark theme still wins over light.
 */
export function paletteStyle(id: StatusPalette): string {
  if (id === DEFAULT_PALETTE) return ""
  const { light, dark } = paletteTokens(id)
  const body = (tokens: PaletteTokens) => Object.entries(tokens).map(([name, value]) => `${name}:${value}`).join(";")
  const root = `:root[data-skin][data-palette="${id}"]`
  return `${root}{${body(light)}}`
    + `@media (prefers-color-scheme:dark){${root}:not([data-theme="light"]){${body(dark)};color-scheme:dark}}`
    + `${root}[data-theme="dark"]{${body(dark)};color-scheme:dark}`
}
