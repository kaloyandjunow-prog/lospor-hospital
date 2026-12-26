import { isTypedMedication } from "./preop-orders"

/**
 * What patients are allergic to that is not a medicine (10.18.0).
 *
 * The allergy field searches the medicine list, so "яйца", "ядки" or "лепенки" found nothing, and on the phone could not
 * be recorded at all. This short list is offered above the medicines, the same on web and phone and with no network.
 * Anything else is added as written.
 *
 * Saved as its name alone, in the language it was picked in: no code is invented. A name must not hold a word the
 * drug check (./allergy-drug-check) reads as a medicine or as another allergy: "shellfish" would be taken for fish, and
 * warn against protamine.
 *
 * For the clinical lead to read and correct: nothing else needs to change.
 */
export type Allergen = { en: string; bg: string; words: readonly string[] }

export const COMMON_ALLERGENS: readonly Allergen[] = Object.freeze([
  { en: "Latex", bg: "Латекс", words: ["rubber", "gloves", "гума", "каучук", "ръкавици"] },
  { en: "Adhesive plaster", bg: "Лепенки", words: ["tape", "sticking plaster", "лепенка", "пластир", "лейкопласт"] },
  { en: "Eggs", bg: "Яйца", words: ["egg", "яйце", "яйчен белтък"] },
  { en: "Soya", bg: "Соя", words: ["soy", "soybean"] },
  { en: "Milk", bg: "Мляко", words: ["dairy", "casein", "млечни продукти", "казеин"] },
  { en: "Peanuts", bg: "Фъстъци", words: ["peanut", "фъстък"] },
  { en: "Tree nuts", bg: "Ядки", words: ["nuts", "walnut", "hazelnut", "almond", "орехи", "лешници", "бадеми", "кашу"] },
  { en: "Sesame", bg: "Сусам", words: ["tahini", "тахан"] },
  { en: "Wheat and gluten", bg: "Пшеница и глутен", words: ["брашно", "flour"] },
  { en: "Fish", bg: "Риба", words: [] },
  { en: "Seafood", bg: "Морски дарове", words: ["shellfish", "shrimp", "prawns", "mussels", "скариди", "миди", "раци"] },
  { en: "Banana, avocado or kiwi", bg: "Банан, авокадо или киви", words: ["fruit", "плодове"] },
  { en: "Strawberries", bg: "Ягоди", words: ["strawberry", "ягода"] },
  { en: "Honey and bee products", bg: "Мед и пчелни продукти", words: ["propolis", "прополис"] },
  { en: "Gelatine", bg: "Желатин", words: ["gelatin"] },
  { en: "Iodine", bg: "Йод", words: ["iodine antiseptic", "povidone", "betadine", "повидон", "бетадин", "браунол"] },
  { en: "Iodinated contrast", bg: "Йоден контраст", words: ["contrast media", "контрастно вещество", "контрастна материя"] },
  { en: "Chlorhexidine", bg: "Хлорхексидин", words: ["antiseptic", "антисептик"] },
  { en: "Nickel and metals", bg: "Никел и метали", words: ["jewellery", "бижута"] },
  { en: "Bee and wasp stings", bg: "Ужилване от пчела или оса", words: ["insect", "насекоми"] },
  { en: "Pollen", bg: "Полени", words: ["hay fever", "grass", "полен", "сенна хрема", "треви"] },
  { en: "House dust mites", bg: "Домашен прах и акари", words: ["dust"] },
  { en: "Animal hair", bg: "Животински косми", words: ["cat", "dog", "котка", "куче"] },
])

const plain = (text: string) => text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ")
const NAMES = new Set(COMMON_ALLERGENS.flatMap(item => [plain(item.en), plain(item.bg)]))

/** The allergens a typed text names, in the reader's language: a name or a word in either language that begins with it. */
export function searchAllergens(query: string, locale: string, limit = 5): string[] {
  const typed = plain(query)
  if (typed.length < 2) return []
  const begins = (text: string) => { const name = plain(text); return name.startsWith(typed) || name.includes(` ${typed}`) }
  const named = COMMON_ALLERGENS.filter(item => begins(item.en) || begins(item.bg))
  const meant = COMMON_ALLERGENS.filter(item => !named.includes(item) && item.words.some(begins))
  return [...named, ...meant].slice(0, limit).map(item => (locale === "bg" ? item.bg : item.en))
}

/** Whether a recorded allergy was written by hand: neither from the medicine list nor from the list above. */
export function isTypedAllergy(item: { label?: string; atcCode?: unknown; inn?: unknown } | null | undefined): boolean {
  return isTypedMedication(item) && !NAMES.has(plain(item?.label ?? ""))
}

/** Whether an allergy names latex, which has a question of its own (and a banner in theatre). */
export function namesLatex(label: string | null | undefined): boolean {
  return /латекс|latex/i.test(label ?? "")
}
