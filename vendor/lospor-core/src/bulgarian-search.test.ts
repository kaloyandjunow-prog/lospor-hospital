import { describe, expect, it } from "vitest"
import { caseMatchesQuery, catalogueNameMatches, diagnosisSynonymCodes, DIAGNOSIS_SYNONYMS, MEDICINE_SYNONYMS, PROCEDURE_SYNONYMS, soundOfName, soundScore, synonymKey } from "./bulgarian-search"
import { searchMedications } from "./medications"
import { searchIcd10, searchProcedures } from "./search"
import { icd10Rows } from "./vocabulary/icd10"
import { medicationRows } from "./vocabulary/medications"
import { procedureRows } from "./vocabulary/procedures"

describe("finding a case in a list", () => {
  const item = { texts: ["Тонзилектомия и аденоидектомия", null, "AB-12"], procedureGroups: ["Tonsilectomy and adenoidectomy"], diagnosisCodes: ["J35.1"] }
  it("finds it by its text and by everyday names", () => {
    expect(caseMatchesQuery("ab-12", item)).toBe(true)
    expect(caseMatchesQuery("сливици", item)).toBe(true)
    expect(caseMatchesQuery("сливи", { texts: [], procedureGroups: item.procedureGroups })).toBe(true)
    expect(caseMatchesQuery("сливици", { texts: [], diagnosisCodes: ["J35.1"] })).toBe(true)
    expect(caseMatchesQuery("апендицит", item)).toBe(false)
    expect(caseMatchesQuery("  ", item)).toBe(true)
  })
})

describe("searching in Bulgarian", () => {
  it.each([
    ["пеницилин", /penicillin/i], ["аналгин", /analgin/i], ["метформин", /metformin/i], ["еналаприл", /enalapril/i], ["бисопролол", /bisoprolol/i],
    ["бизопролол", /bisoprolol/i], ["аспирин", /aspirin/i], ["фентанил", /fentanyl/i], ["цефтриаксон", /ceftriaxon/i], ["хлорхексидин", /chlorhexidin/i],
    ["ксарелто", /xarelto/i], ["синтром", /sintrom/i], ["морфин", /morphin/i],
  ])("%s finds the medicine", (query, expected) => {
    const rows = searchMedications(medicationRows(), query)
    expect(rows.length).toBeGreaterThan(0)
    expect(`${rows[0]!.name} ${rows[0]!.inn}`).toMatch(expected)
  })

  it.each([["ХОББ", "J44"], ["copd", "J44"], ["АХ", "I10"], ["ИБС", "I25"], ["хбн", "N18"], ["ХСН", "I50"]])("%s means its diagnosis first", (query, code) => {
    expect(searchIcd10(icd10Rows(), query, "bg")[0]!.code).toBe(code)
  })

  it.each(["секцио", "секцио цезарея", "sectio", "caesarean", "цезарово сечение"])("%s finds the caesarean first", query => {
    expect(searchProcedures(procedureRows(), query)[0]!.group).toBe("Cesarean section")
  })

  it("an abbreviation shows only what it means, not words with those letters", () => {
    expect(searchProcedures(procedureRows(), "тур").map(row => row.group)).toEqual(["Prostate and seminal vesicle procedures (excluding prostatectomy)", "Prostatectomy"])
  })

  it("the lists point only at rows that exist, and no word is on two lines", () => {
    const codes = new Set(icd10Rows().map(row => row.code)), groups = new Set(procedureRows().map(row => row.group)), atc = new Set(medicationRows().map(row => row.atc))
    expect(DIAGNOSIS_SYNONYMS.flatMap(entry => entry.codes).filter(code => !codes.has(code))).toEqual([])
    expect(PROCEDURE_SYNONYMS.flatMap(entry => entry.groups).filter(group => !groups.has(group))).toEqual([])
    expect(MEDICINE_SYNONYMS.flatMap(entry => entry.atc).filter(code => !atc.has(code))).toEqual([])
    for (const list of [DIAGNOSIS_SYNONYMS, PROCEDURE_SYNONYMS, MEDICINE_SYNONYMS]) {
      const words = list.flatMap(entry => entry.words.map(synonymKey))
      expect(words.filter((word, index) => words.indexOf(word) !== index)).toEqual([])
    }
  })

  it.each([
    ["захарен диабет тип 2", "E11"], ["миокарден инфаркт", "I21"], ["ожирение", "E66"], ["хипотиреоза", "E03"], ["хемодиализа", "Z99.2"], ["чернодробна цироза", "K74.6"],
    ["мозъчен тумор", "D43.2"], ["субдурален хематом", "I62.0"], ["фрактура на бедрената шийка", "S72.0"], ["счупване бедрена шийка", "S72.0"], ["миома", "D25"],
    ["рак на гърдата", "C50"], ["карцином на дебело черво", "C18"], ["рак простата", "C61"], ["политравма", "T07"], ["крипторхизъм", "Q53"], ["аденоидна вегетация", "J35.2"],
    ["обструктивна сънна апнея", "G47.3"], ["анемия", "D64.9"],
  ])("%s finds the diagnosis first", (query, code) => {
    expect(searchIcd10(icd10Rows(), query, "bg")[0]!.code).toBe(code)
  })

  it("a name still being typed already shows its diagnosis or operation", () => {
    expect(searchIcd10(icd10Rows(), "миокарден инф", "bg")[0]!.code).toBe("I21")
    expect(searchIcd10(icd10Rows(), "ожир", "bg")[0]!.code).toBe("E66")
    expect(searchProcedures(procedureRows(), "обрязв")[0]!.group).toBe("Circumcision")
    expect(diagnosisSynonymCodes("ожи")).toEqual([])
  })

  it.each([["циркумцизио", "Circumcision"], ["херния", "Abdominal wall repair (including hernia)"], ["менискус", "Joint tissue excision (excluding discectomy)"], ["миома", "Female upper genital tract excision"]])("%s finds the operation first", (query, group) => {
    expect(searchProcedures(procedureRows(), query)[0]!.group).toBe(group)
  })

  it("leaves a search in Latin letters alone", () => {
    expect(soundScore("fentanyl", "Fentanyl")).toBeNull()
    expect(soundOfName("Fentanyl")).toBe(soundOfName("фентанил"))
  })

  it("finds a chart medicine by its Bulgarian name", () => {
    expect(catalogueNameMatches("фентанил", "Fentanyl")).toBe(true)
    expect(catalogueNameMatches("магнезиев", "Magnesium sulfate")).toBe(true)
    expect(catalogueNameMatches("пропофол", "Fentanyl")).toBe(false)
  })
})

describe("one gallstone or many", () => {
  it.each(["камък в жлъчката", "камъни в жлъчката", "камък в жлъчния мехур"])("%s finds gallstone disease", query => {
    expect(diagnosisSynonymCodes(query)[0]).toBe("K80")
  })
})

describe("the abbreviations the clinical lead corrected", () => {
  it("finds the aortic valve by АоС and АоИ, and embolism by БТЕ only", () => {
    expect(diagnosisSynonymCodes("АоС")).toEqual(["I35.0"])
    expect(diagnosisSynonymCodes("аои")).toEqual(["I35.1"])
    expect(diagnosisSynonymCodes("БТЕ")[0]).toBe("I26")
    expect(diagnosisSynonymCodes("АС")).toEqual([])
    expect(diagnosisSynonymCodes("БЕ")).toEqual([])
  })
})
