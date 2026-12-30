import { isTypedMedication } from "./preop-orders"

/**
 * What patients are allergic to that is not a medicine (10.18.0).
 *
 * The allergy field searches the medicine list, so "яйца", "ядки" or "лепенки" found nothing, and on the phone could not
 * be recorded at all. This short list is offered above the medicines, the same on web and phone and with no network.
 * Anything else is added as written.
 *
 * Saved as its name, in the language it was picked in. `code` is what the name means in either language: the server
 * stores it beside the name and the research export turns it into a standard concept, so "Ядки" and "Tree nuts" are
 * counted together. A code is permanent: a name may be corrected, its code never changes and is never used again.
 *
 * The groups at the end (penicillins and the like) are what patients report when they do not know the product. The drug
 * check (./allergy-drug-check) reads their names; any other name must not hold a word it reads as a medicine or as
 * another allergy: "shellfish" would be taken for fish, and warn against protamine.
 *
 * `words` find an entry in the search; `same` are other ways to write exactly that entry, read as it when typed by hand.
 *
 * For the clinical lead to read and correct: nothing else needs to change.
 */
export type Allergen = { code: string; en: string; bg: string; words: readonly string[]; same?: readonly string[]; drugGroup?: true }

export const COMMON_ALLERGENS: readonly Allergen[] = Object.freeze([
  { code: "LATEX", en: "Latex", bg: "Латекс", words: ["rubber", "gloves", "гума", "каучук", "ръкавици"] },
  { code: "ADHESIVE_PLASTER", en: "Adhesive plaster", bg: "Лепенки", words: ["tape", "sticking plaster", "лепенка", "пластир", "лейкопласт"], same: ["plaster", "лепенка", "лейкопласт"] },
  { code: "EGGS", en: "Eggs", bg: "Яйца", words: ["egg", "яйце", "яйчен белтък"], same: ["egg", "яйце"] },
  { code: "SOYA", en: "Soya", bg: "Соя", words: ["soy", "soybean"], same: ["soy"] },
  { code: "MILK", en: "Milk", bg: "Мляко", words: ["dairy", "casein", "млечни продукти", "казеин"] },
  { code: "PEANUTS", en: "Peanuts", bg: "Фъстъци", words: ["peanut", "фъстък"], same: ["peanut", "фъстък"] },
  { code: "TREE_NUTS", en: "Tree nuts", bg: "Ядки", words: ["nuts", "walnut", "hazelnut", "almond", "орехи", "лешници", "бадеми", "кашу"], same: ["nuts"] },
  { code: "SESAME", en: "Sesame", bg: "Сусам", words: ["tahini", "тахан"] },
  { code: "WHEAT_GLUTEN", en: "Wheat and gluten", bg: "Пшеница и глутен", words: ["брашно", "flour"] },
  { code: "FISH", en: "Fish", bg: "Риба", words: [] },
  { code: "SEAFOOD", en: "Seafood", bg: "Морски дарове", words: ["shellfish", "shrimp", "prawns", "mussels", "скариди", "миди", "раци"] },
  { code: "BANANA_AVOCADO_KIWI", en: "Banana, avocado or kiwi", bg: "Банан, авокадо или киви", words: ["fruit", "плодове"] },
  { code: "STRAWBERRIES", en: "Strawberries", bg: "Ягоди", words: ["strawberry", "ягода"], same: ["strawberry", "ягода"] },
  { code: "HONEY_BEE_PRODUCTS", en: "Honey and bee products", bg: "Мед и пчелни продукти", words: ["propolis", "прополис"] },
  { code: "GELATINE", en: "Gelatine", bg: "Желатин", words: ["gelatin"], same: ["gelatin"] },
  { code: "IODINE", en: "Iodine", bg: "Йод", words: ["iodine antiseptic", "povidone", "betadine", "повидон", "бетадин", "браунол"] },
  { code: "IODINATED_CONTRAST", en: "Iodinated contrast", bg: "Йоден контраст", words: ["contrast media", "контрастно вещество", "контрастна материя"] },
  { code: "CHLORHEXIDINE", en: "Chlorhexidine", bg: "Хлорхексидин", words: ["antiseptic", "антисептик"] },
  { code: "NICKEL_METALS", en: "Nickel and metals", bg: "Никел и метали", words: ["jewellery", "бижута"] },
  { code: "BEE_WASP_STINGS", en: "Bee and wasp stings", bg: "Ужилване от пчела или оса", words: ["insect", "насекоми"] },
  { code: "POLLEN", en: "Pollen", bg: "Полени", words: ["hay fever", "grass", "полен", "сенна хрема", "треви"], same: ["полен"] },
  { code: "HOUSE_DUST_MITES", en: "House dust mites", bg: "Домашен прах и акари", words: ["dust"] },
  { code: "ANIMAL_HAIR", en: "Animal hair", bg: "Животински косми", words: ["cat", "dog", "котка", "куче"] },
  { code: "PENICILLINS", drugGroup: true, en: "Penicillins", bg: "Пеницилини", words: [], same: ["penicillin", "пеницилин"] },
  { code: "CEPHALOSPORINS", drugGroup: true, en: "Cephalosporins", bg: "Цефалоспорини", words: [], same: ["cephalosporin", "цефалоспорин"] },
  { code: "NSAIDS", drugGroup: true, en: "NSAIDs", bg: "НСПВС", words: ["anti-inflammatory", "non-steroidal", "противовъзпалителни", "нестероидни", "НСПВП", "НСВП"], same: ["nsaid", "нспвп", "нсвп"] },
  { code: "LOCAL_ANAESTHETICS", drugGroup: true, en: "Local anaesthetics", bg: "Локални анестетици", words: ["local anesthetics", "местни анестетици", "местна упойка"], same: ["local anaesthetic", "local anesthetic", "local anesthetics", "локален анестетик", "местен анестетик", "местни анестетици"] },
  { code: "OPIOIDS", drugGroup: true, en: "Opioids (morphine, codeine)", bg: "Опиоиди (морфин, кодеин)", words: ["opiates", "опиати"], same: ["opioid", "opioids", "opiate", "opiates", "опиоид", "опиоиди", "опиат", "опиати"] },
  { code: "MUSCLE_RELAXANTS", drugGroup: true, en: "Muscle relaxants", bg: "Мускулни релаксанти", words: ["neuromuscular blockers", "миорелаксанти"], same: ["muscle relaxant", "neuromuscular blocker", "neuromuscular blockers", "мускулен релаксант", "миорелаксант", "миорелаксанти"] },
])

const plain = (text: string) => text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ")
const BY_NAME = new Map(COMMON_ALLERGENS.flatMap(item => [item.en, item.bg, ...(item.same ?? [])].map(name => [plain(name), item] as const)))

/** The entry above that a recorded allergy names, in either language: picked, or typed as "пеницилин" or "алергия към пеницилин". */
export function allergenNamed(label: string | null | undefined): Allergen | undefined {
  const text = plain(label ?? "")
  return BY_NAME.get(text) ?? BY_NAME.get(text.replace(/^(алергия към|алергичен към|алергична към|allergy to|allergic to) /, ""))
}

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
  return isTypedMedication(item) && !allergenNamed(item?.label)
}

/** Whether an allergy names latex, which has a question of its own (and a banner in theatre). */
export function namesLatex(label: string | null | undefined): boolean {
  return /латекс|latex/i.test(label ?? "")
}
