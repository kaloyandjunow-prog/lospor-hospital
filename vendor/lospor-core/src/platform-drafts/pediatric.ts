import {
  AGENT_CATALOG,
  DRUG_CATALOG,
  drugCatalogAtRelease120,
  FLUID_CATALOG,
  fluidCatalogAtRelease120,
  INFUSION_CATALOG,
  infusionCatalogAtRelease120,
  drugCatalogAtRelease9150,
  fluidCatalogAtRelease9150,
  infusionCatalogAtRelease9150,
  type DrugCatalogEntry,
  type FluidCatalogEntry,
} from "../catalog"
import {
  validateClinicalRulePayload,
  type PediatricDrugPolicyRulePayload,
  type PediatricDrugProfileRulePayload,
  type PediatricFluidProfileRulePayload,
} from "../clinical-rules"
import {
  FLUID_RATE_SLIDER,
  isBloodProductFluid,
  isMaintenanceCompatibleFluid,
} from "../intraop-fluids"
import { PEDIATRIC_SOURCE_REFERENCES } from "../pediatric"
import { createPediatricInfusionProfileSeeds } from "../pediatric-infusion-profiles"
import { createPediatricDrugProfileV2Payloads } from "../pediatric-drug-profiles-v2"
import { createPediatricDrugProfileV3Payloads } from "../pediatric-drug-profiles-v3"
import { createPediatricDrugProfileV4Payloads } from "../pediatric-drug-profiles-v4"
import { createPediatricFentanylV6Payloads } from "../pediatric-drug-profiles-v6"
import {
  LOSPOR_PEDIATRIC_RULESET_KEY,
  LOSPOR_PEDIATRIC_RULESET_NAME,
  LOSPOR_PEDIATRIC_RULESET_VERSION,
  LOSPOR_PEDIATRIC_V2_RULESET_VERSION,
  LOSPOR_PEDIATRIC_V3_RULESET_VERSION,
  LOSPOR_PEDIATRIC_V4_RULESET_VERSION,
  LOSPOR_PEDIATRIC_V5_RULESET_VERSION,
  LOSPOR_PEDIATRIC_V6_RULESET_VERSION,
  PEDIATRIC_MAX_AGE_DAYS_EXCLUSIVE,
  type ClinicalRuleSeed,
  type DrugPolicyOverride,
  type PlatformClinicalDraft,
} from "./types"

const ANTIMICROBIAL_POLICY_RATIONALE =
  "Route alone cannot select a pediatric antimicrobial regimen. Indication, procedure/site, expected pathogens, local resistance, cultures or colonisation, allergy, age or gestation, renal function, infusion timing, redosing and therapeutic drug monitoring may change the regimen. Platform scope therefore provides no antimicrobial autofill or quick-dose pills; an institution may add only an AMS/ID/pharmacy-approved local protocol with provenance and a review date."

const ROUTE_CONFLICT_RATIONALE =
  "The same route has materially different legitimate pediatric regimens. Keep manual entry until the selector can distinguish the required clinical context without guessing."

const PRODUCT_POLICY_RATIONALE =
  "Pediatric authorization, concentration or regimen varies by exact product or jurisdiction. Require the stocked product and an institution-approved formulary rule before exposing a profile."

const SCHEMA_BLOCKED_RATIONALE =
  "Evidence supports pediatric use, but the current route-only profile cannot retain all required age/weight, cumulative-dose, monitoring, paired-drug, formulation or protocol constraints. Keep manual until those constraints are executable and auditable."

const PEDIATRIC_SOURCE_REFS: Readonly<Record<string, readonly string[]>> = {
  "Etomidate": ["https://www.medicines.org.uk/emc/product/15214/smpc"],
  "Ondansetron": ["https://www.medicines.org.uk/emc/product/8482/smpc"],
  "Methohexital": [
    "https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=eccd8340-ead3-4363-8902-0c19d33aa2ac&version=17",
  ],
  "Chlorphenamine / Chlorpheniramine": [
    "https://www.medicines.org.uk/emc/product/10595/smpc",
  ],
  "Propofol": ["https://www.medicines.org.uk/emc/product/5492/smpc"],
  "Ketamine": ["https://www.medicines.org.uk/emc/product/2420/smpc"],
  "Thiopental / Thiopentone": ["https://www.medicines.org.uk/emc/product/9376/smpc"],
  "Midazolam": ["https://www.medicines.org.uk/emc/product/13192/smpc"],
  "Diazepam": ["https://www.medicines.org.uk/emc/product/6274/smpc"],
  "Fentanyl": ["https://www.medicines.org.uk/emc/product/3387/smpc"],
  "Morphine": ["https://www.medicines.org.uk/emc/product/3576/smpc"],
  "Sufentanil": [
    "https://www.bfarm.de/DE/Arzneimittel/Zulassung/Arzneimittel-fuer-Kinder/Empfehlungen/Fach-und-Gebrauchsinformationen/sufentanil.html",
  ],
  "Remifentanil": ["https://www.medicines.org.uk/emc/product/795/smpc"],
  "Alfentanil": ["https://www.medicines.org.uk/emc/product/6427/smpc"],
  "Pethidine / Meperidine": ["https://www.medicines.org.uk/emc/product/6596/smpc"],
  "Paracetamol / Acetaminophen": ["https://www.medicines.org.uk/emc/product/15148/smpc"],
  "Ibuprofen": ["https://www.medicines.org.uk/emc/product/4560/smpc"],
  "Metoclopramide": ["https://www.medicines.org.uk/emc/product/6283/smpc"],
  "Droperidol": [
    "https://www.medicines.org.uk/emc/product/7310/smpc",
    "https://www.ashp.org/-/media/assets/policy-guidelines/docs/endorsed-documents/endorsed-documents-fourth-consensus-guidelines-postop-nausea-vomiting.ashx?la=en",
  ],
  "Succinylcholine / Suxamethonium": ["https://www.medicines.org.uk/emc/product/5189/smpc"],
  "Rocuronium": ["https://www.medicines.org.uk/emc/product/10504/smpc"],
  "Cisatracurium": ["https://www.medicines.org.uk/emc/product/12629/smpc"],
  "Atracurium": ["https://www.medicines.org.uk/emc/product/12628/smpc"],
  "Vecuronium": ["https://www.medicines.org.uk/emc/product/14772/smpc"],
  "Sugammadex": ["https://www.medicines.org.uk/emc/product/100727/smpc"],
  "Neostigmine": ["https://www.medicines.org.uk/emc/product/6268/smpc"],
  "Glycopyrrolate": ["https://www.medicines.org.uk/emc/product/3389/smpc"],
  "Flumazenil": ["https://www.medicines.org.uk/emc/product/6300/smpc"],
  "Promethazine": ["https://www.medicines.org.uk/emc/product/1100/smpc"],
  "Remimazolam": ["https://www.medicines.org.uk/emc/product/12746/smpc"],
  "Clonidine": ["https://www.medicines.org.uk/emc/product/100410/smpc"],
  "Palonosetron": ["https://www.medicines.org.uk/emc/product/12627/smpc"],
  "Tropisetron": ["https://www.medsafe.govt.nz/Profs/datasheet/t/tropisetronaftinj.pdf"],
  "Cyclizine": ["https://www.medicines.org.uk/emc/product/9275/smpc"],
  "Fosaprepitant": ["https://www.medicines.org.uk/emc/product/5947/smpc"],
  "Dimenhydrinate": [
    "https://dailymed.nlm.nih.gov/dailymed/getFile.cfm?setid=bc71539e-1a33-4709-8a24-c2894e8dbc1c&type=pdf",
  ],
  "Ketorolac": ["https://www.medicines.org.uk/emc/product/14193/smpc"],
  "Diclofenac": ["https://www.medicines.org.uk/emc/product/1043/smpc"],
  "Dexketoprofen": ["https://cima.aemps.es/cima/dochtml/ft/64888/FT_64888.html"],
  "Ketoprofen": ["https://cima.aemps.es/cima/dochtml/ft/55857/FichaTecnica_55857.html"],
  "Parecoxib": ["https://www.medicines.org.uk/emc/product/1606/smpc"],
  "Lornoxicam": ["https://cima.aemps.es/cima/dochtml/ft/78274/FT_78274.html"],
  "Tenoxicam": [
    "https://ndi.fda.moph.go.th/uploads/drug_detail_corporation/doc/word/1163/9bd4a015f166f3eafec737266142a742-a1.pdf",
  ],
  "Nefopam": ["https://www.medicines.org.uk/emc/product/15926/smpc"],
  "Metamizole": [
    "https://www.ema.europa.eu/en/documents/referral/metamizole-article-31-referral-annex-iii_en.pdf",
    "https://www.anm.ro/_/_RCP/RCP_12649_14.11.19.pdf",
  ],
  "Haloperidol": ["https://www.medicines.org.uk/emc/product/101458/smpc"],
  "Granisetron": ["https://www.medicines.org.uk/emc/product/6423/smpc"],
  "Buprenorphine": [
    "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=23aa1bb3-cecf-4e62-29bb-48488bb66fc3",
  ],
  "Diamorphine": ["https://www.medicines.org.uk/emc/product/1466/smpc"],
  "Hydromorphone": [
    "https://medikamente.basg.gv.at/documents/135565__DOTC_FACH_INFO.pdf",
    "https://www.medicines.org.uk/emc/product/7685/smpc",
  ],
  "Oxycodone": ["https://www.medicines.org.uk/emc/product/12680/smpc"],
  "Methadone": ["https://www.medicines.org.uk/emc/product/3578/smpc"],
  "Nalbuphine": [
    "https://www.ema.europa.eu/en/documents/psusa/nalbuphine-cmdh-scientific-conclusions-grounds-variation-amendments-product-information-timetable-implementation-ema-94832-2024_en.pdf",
  ],
  "Butorphanol": [
    "https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=9822ca3f-aee2-46e5-8a96-495400e65d10",
  ],
  "Hydroxocobalamin": ["https://www.medicines.org.uk/emc/product/4786/smpc"],
  "Glucagon": ["https://www.medicines.org.uk/emc/product/1289/smpc"],
  "Sildenafil": ["https://www.medicines.org.uk/emc/product/2850/smpc"],
  "Norepinephrine / Noradrenaline": ["https://www.medicines.org.uk/emc/product/5353/smpc"],
  "Vasopressin": ["https://www.medicines.org.uk/emc/product/10362/smpc"],
  "Nitroglycerin / Glyceryl trinitrate": ["https://www.medicines.org.uk/emc/product/100623/smpc"],
  "Protamine": ["https://www.medicines.org.uk/emc/product/8/smpc"],
  "Prothrombin complex concentrate 4-factor": ["https://www.medicines.org.uk/emc/product/6354/smpc"],
  "Esmolol": ["https://www.medicines.org.uk/emc/product/3057/smpc"],
  "Labetalol": ["https://www.medicines.org.uk/emc/product/10155/smpc"],
  "Metoprolol": ["https://www.medicines.org.uk/emc/product/866/smpc"],
  "Diltiazem": [
    "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5e36488b-8f2d-4dc9-b803-af1829e6fdd0",
  ],
  "Terlipressin": ["https://www.medicines.org.uk/emc/product/101175/smpc"],
  "Octreotide": ["https://www.medicines.org.uk/emc/product/376/smpc"],
  "Levosimendan": ["https://spc.fimea.fi/indox/nam/html/nam/humspc/2/23533602.pdf"],
  "Bivalirudin": ["https://www.medicines.org.uk/emc/product/100183/smpc"],
  "Tenecteplase": ["https://www.medicines.org.uk/emc/product/15859/smpc"],
  "Galantamine": ["https://www.anm.ro/_/_RCP/RCP_13381_07.08.20.pdf"],
}

const ANTIMICROBIAL_SOURCE_REFS = [
  "https://www.childrens.health.qld.gov.au/__data/assets/pdf_file/0036/176895/gdl-01064.pdf",
  "https://www.nice.org.uk/guidance/ng125/chapter/recommendations",
  "https://www.gov.uk/government/publications/antimicrobial-stewardship-start-smart-then-focus/start-smart-then-focus-antimicrobial-stewardship-toolkit-for-inpatient-care-settings",
  "https://www.who.int/publications/i/item/9789240062382",
] as const

const DRUG_POLICY_OVERRIDES = new Map<string, DrugPolicyOverride>()

function assignDrugPolicy(names: readonly string[], override: DrugPolicyOverride): void {
  for (const name of names) DRUG_POLICY_OVERRIDES.set(name, override)
}

assignDrugPolicy(
  ["Ondansetron", "Chlorphenamine / Chlorpheniramine"],
  {
    disposition: "AUTOFILL_PROFILE",
    rationaleEn: "The approved platform ruleset provides a route-only starting profile from official product information.",
  },
)

assignDrugPolicy([
  "Propofol",
  "Ketamine",
  "Thiopental / Thiopentone",
  "Midazolam",
  "Diazepam",
  "Fentanyl",
  "Morphine",
  "Sufentanil",
  "Remifentanil",
  "Alfentanil",
  "Pethidine / Meperidine",
  "Promethazine",
  "Succinylcholine / Suxamethonium",
  "Rocuronium",
  "Vecuronium",
  "Cisatracurium",
  "Atracurium",
  "Pancuronium",
  "Mivacurium",
  "Glycopyrrolate",
  "Atropine",
  "Naloxone",
  "Hydrocortisone",
  "Methylprednisolone",
  "Furosemide",
  "Levetiracetam",
  "Phenobarbital",
  "Phenytoin",
  "Digoxin",
  "Verapamil",
  "Ephedrine",
  "Metaraminol",
  "Propranolol",
  "Regular insulin / Actrapid",
  "Potassium chloride",
  "Potassium phosphate",
  "Sodium phosphate",
  "Sodium chloride hypertonic (3%)",
  "Valproic acid",
  "Milrinone",
  "Methylene blue",
  "Acetylcysteine",
  "Unfractionated heparin",
  "Vitamin K / Phytomenadione",
  "Fibrinogen concentrate",
  "Activated factor VII / Eptacog alfa",
  "Alteplase",
], {
  disposition: "MANUAL_NO_PROFILE",
  rationaleEn: ROUTE_CONFLICT_RATIONALE,
})

assignDrugPolicy([
  "Etomidate",
  "Methohexital",
  "Paracetamol / Acetaminophen",
  "Metoclopramide",
  "Droperidol",
  "Sugammadex",
  "Neostigmine",
  "Flumazenil",
  "Bupivacaine",
  "Levobupivacaine",
  "Ropivacaine",
  "Mepivacaine",
  "Prilocaine",
  "Chloroprocaine",
  "Tetracaine / Amethocaine",
  "Hydroxocobalamin",
  "Glucagon",
  "Sildenafil",
], {
  disposition: "SCHEMA_BLOCKED",
  rationaleEn: SCHEMA_BLOCKED_RATIONALE,
})

assignDrugPolicy([
  "Ibuprofen",
  "Dimenhydrinate",
  "Ketorolac",
  "Ketoprofen",
  "Nefopam",
  "Metamizole",
  "Buprenorphine",
  "Diamorphine",
  "Hydromorphone",
  "Oxycodone",
  "Nalbuphine",
], {
  disposition: "FORMULARY_REQUIRED",
  rationaleEn: PRODUCT_POLICY_RATIONALE,
})

assignDrugPolicy([
  "Remimazolam",
  "Clonidine",
  "Palonosetron",
  "Tropisetron",
  "Cyclizine",
  "Fosaprepitant",
  "Diclofenac",
  "Dexketoprofen",
  "Parecoxib",
  "Lornoxicam",
  "Tenoxicam",
  "Haloperidol",
  "Granisetron",
  "Methadone",
  "Butorphanol",
  "Norepinephrine / Noradrenaline",
  "Vasopressin",
  "Nitroglycerin / Glyceryl trinitrate",
  "Protamine",
  "Prothrombin complex concentrate 4-factor",
  "Esmolol",
  "Labetalol",
  "Metoprolol",
  "Diltiazem",
  "Terlipressin",
  "Octreotide",
  "Levosimendan",
  "Bivalirudin",
  "Tenecteplase",
  "Galantamine",
], {
  disposition: "EXCLUDED",
  rationaleEn: "No platform pediatric perioperative profile is supported by the cited product information. An institution may revisit only with an exact locally authorized product and governance review.",
})

function policySeedForDrug(entry: typeof DRUG_CATALOG[number]): ClinicalRuleSeed {
  const isAntimicrobial = entry.category === "Antimicrobials often given intraoperatively"
  const isObstetric = entry.category === "Obstetric uterotonics / tocolytics"
    || entry.name === "Methylergometrine"
  const sourceRefs = isAntimicrobial
    ? [...ANTIMICROBIAL_SOURCE_REFS]
    : [...(PEDIATRIC_SOURCE_REFS[entry.name] ?? [])]
  const override = isAntimicrobial
    ? {
        disposition: "FORMULARY_REQUIRED" as const,
        rationaleEn: ANTIMICROBIAL_POLICY_RATIONALE,
      }
    : isObstetric
      ? {
          disposition: "EXCLUDED" as const,
          rationaleEn: "Obstetric-only agent; excluded from the pediatric platform selector unless a separate pediatric indication and product are reviewed.",
        }
      : DRUG_POLICY_OVERRIDES.get(entry.name) ?? {
          disposition: "MANUAL_NO_PROFILE" as const,
          rationaleEn: "Approved for manual documentation without a platform dose profile; no dose is inferred where the route-only model cannot preserve the required clinical context.",
        }
  const payload: PediatricDrugPolicyRulePayload = {
    kind: "PEDIATRIC_DRUG_POLICY",
    medicationKey: entry.name,
    labelEn: entry.name,
    labelBg: entry.name,
    inn: null,
    category: entry.category,
    disposition: override.disposition,
    reviewStatus: "APPROVED",
    rationaleEn: override.rationaleEn,
    rationaleBg: null,
  }
  return { payload, sourceRefs }
}

function parsedPediatricProfile(
  input: Omit<PediatricDrugProfileRulePayload, "availability" | "unit" | "routeUnits" | "profile"> & {
    availability?: PediatricDrugProfileRulePayload["availability"]
    profile: unknown
  },
): PediatricDrugProfileRulePayload {
  const parsed = validateClinicalRulePayload({
    availability: "AUTO",
    ...input,
    unit: null,
    routeUnits: {},
  })
  if (!parsed.valid || parsed.value.kind !== "PEDIATRIC_DRUG_PROFILE") {
    const detail = parsed.valid
      ? "Unexpected rule kind"
      : parsed.issues.map(issue => `${issue.field}: ${issue.message}`).join("; ")
    throw new Error(`Invalid pediatric platform profile for ${input.medicationKey}: ${detail}`)
  }
  return parsed.value
}

function pediatricAutofillSeeds(): ClinicalRuleSeed[] {
  const profiles: Array<{ payload: PediatricDrugProfileRulePayload; sourceRefs: string[] }> = [
    {
      payload: parsedPediatricProfile({
        kind: "PEDIATRIC_DRUG_PROFILE",
        medicationKey: "Ondansetron",
        labelEn: "Ondansetron",
        labelBg: "Ondansetron",
        inn: "ondansetron",
        category: "Acid suppression / aspiration prophylaxis / GI adjuncts",
        minimumAgeDays: 30.436875,
        maximumAgeDaysExclusive: PEDIATRIC_MAX_AGE_DAYS_EXCLUSIVE,
        profile: {
          routes: ["IV"],
          defaultRoute: "IV",
          min: 0,
          max: 4,
          step: 0.1,
          quickValues: [],
          unit: "mg",
          doseCalc: { perKg: 0.1, basis: "TBW", roundTo: 0.1, cap: 4 },
          concentrationOptions: ["2 mg/mL"],
          concentrationUnit: "MG_PER_ML",
          defaultConcentration: "2 mg/mL",
          hint: "Perioperative PONV draft; treatment evidence is absent below 2 years.",
        },
      }),
      sourceRefs: [...(PEDIATRIC_SOURCE_REFS.Ondansetron ?? [])],
    },
    {
      payload: parsedPediatricProfile({
        kind: "PEDIATRIC_DRUG_PROFILE",
        medicationKey: "Chlorphenamine / Chlorpheniramine",
        labelEn: "Chlorphenamine / Chlorpheniramine",
        labelBg: "Chlorphenamine / Chlorpheniramine",
        inn: "chlorphenamine",
        category: "Anaphylaxis / allergy adjuncts",
        minimumAgeDays: 30.436875,
        maximumAgeDaysExclusive: 365.2425,
        profile: {
          routes: ["IV", "IM", "SC"],
          defaultRoute: "IV",
          min: 0,
          max: 20,
          step: 0.1,
          quickValues: [],
          unit: "mg",
          doseCalc: { perKg: 0.25, basis: "TBW", roundTo: 0.1 },
          concentrationOptions: ["1 mg/mL", "10 mg/mL"],
          concentrationUnit: "MG_PER_ML",
          defaultConcentration: "1 mg/mL",
        },
      }),
      sourceRefs: [...(PEDIATRIC_SOURCE_REFS["Chlorphenamine / Chlorpheniramine"] ?? [])],
    },
    {
      payload: parsedPediatricProfile({
        kind: "PEDIATRIC_DRUG_PROFILE",
        medicationKey: "Chlorphenamine / Chlorpheniramine",
        labelEn: "Chlorphenamine / Chlorpheniramine",
        labelBg: "Chlorphenamine / Chlorpheniramine",
        inn: "chlorphenamine",
        category: "Anaphylaxis / allergy adjuncts",
        minimumAgeDays: 365.2425,
        maximumAgeDaysExclusive: PEDIATRIC_MAX_AGE_DAYS_EXCLUSIVE,
        profile: {
          routes: ["IV", "IM", "SC"],
          defaultRoute: "IV",
          min: 0,
          max: 20,
          step: 0.1,
          quickValues: [],
          unit: "mg",
          doseCalc: { perKg: 0.2, basis: "TBW", roundTo: 0.1 },
          concentrationOptions: ["10 mg/mL"],
          concentrationUnit: "MG_PER_ML",
          defaultConcentration: "10 mg/mL",
        },
      }),
      sourceRefs: [...(PEDIATRIC_SOURCE_REFS["Chlorphenamine / Chlorpheniramine"] ?? [])],
    },
  ]
  return profiles
}

function parsedPediatricFluidProfile(
  input: Omit<PediatricFluidProfileRulePayload, "unit" | "routeUnits" | "profile"> & {
    profile: unknown
  },
): PediatricFluidProfileRulePayload {
  const parsed = validateClinicalRulePayload({ ...input, unit: null, routeUnits: {} })
  if (!parsed.valid || parsed.value.kind !== "PEDIATRIC_FLUID_PROFILE") {
    const detail = parsed.valid
      ? "Unexpected rule kind"
      : parsed.issues.map(issue => `${issue.field}: ${issue.message}`).join("; ")
    throw new Error(`Invalid pediatric platform fluid profile for ${input.itemKey}: ${detail}`)
  }
  return parsed.value
}

/**
 * The pediatric fluid draft is a selector contract, not a product-specific
 * dosing protocol. It keeps the catalog's bag-entry surface intact while
 * adding the reviewed Rate mode. Only maintenance-compatible crystalloids
 * carry a 4/2/1 calculation marker; special fluids remain manual in Rate mode
 * and blood products remain volume-only.
 */
/**
 * Blood products by weight (v4, 10.2.0): red cells and plasma 15 mL/kg,
 * platelets 10 mL/kg, cryoprecipitate 5 mL/kg, by actual weight. Earlier
 * editions offered the adult bag volumes.
 */
const V4_BLOOD_PRODUCT_ML_PER_KG: Readonly<Record<string, number>> = {
  "Packed red blood cells (PRBC)": 15,
  "Fresh frozen plasma (FFP)": 15,
  "Platelets": 10,
  "Cryoprecipitate": 5,
}

/** Fluids a child is given as a bolus: v6 starts them at 10 mL/kg, never above an adult bag of 500 mL. */
const V6_BOLUS_FLUIDS: ReadonlySet<string> = new Set([
  "Saline", "Lactated Ringer's / Hartmann's", "Plasma-Lyte", "Ringer's acetate", "Ringer's solution", "Gelatin 4%", "Albumin 5%",
])

/**
 * A v5 fluid rule as v6 has it: no adult 500 mL to start from. Balanced crystalloids, saline, gelatin and albumin 5%
 * start at 10 mL/kg; glucose and the special fluids start empty. Blood products already go by weight.
 */
function pediatricFluidV6(payload: PediatricFluidProfileRulePayload): PediatricFluidProfileRulePayload {
  if (payload.category === "Blood products") return payload
  const { suggestedVolume: _adult, ...profile } = payload.profile
  void _adult
  const bolus = V6_BOLUS_FLUIDS.has(payload.itemKey)
  return parsedPediatricFluidProfile({
    ...payload,
    profile: bolus
      ? { ...profile, step: 5, quickValues: [10, 20, 50, 100, 250, 500], doseCalc: { perKg: 10, basis: "TBW" as const, roundTo: 5, cap: 500 }, hint: "10 mL/kg" }
      : profile,
  })
}

function pediatricFluidSeeds(fluids: readonly FluidCatalogEntry[] = FLUID_CATALOG, edition: "v1" | "v2" | "v3" | "v4" = "v3"): ClinicalRuleSeed[] {
  return fluids.map(entry => {
    const perKg = edition === "v4" ? V4_BLOOD_PRODUCT_ML_PER_KG[entry.name] : undefined
    const identity = {
      name: entry.name,
      category: entry.category,
      concentration: entry.profile.defaultConcentration,
    }
    const bloodProduct = isBloodProductFluid(identity)
    const maintenanceCompatible = isMaintenanceCompatibleFluid(identity)
    const payload = parsedPediatricFluidProfile({
      kind: "PEDIATRIC_FLUID_PROFILE",
      itemKey: entry.name,
      labelEn: entry.name,
      labelBg: entry.name,
      category: entry.category,
      minimumAgeDays: 0,
      maximumAgeDaysExclusive: PEDIATRIC_MAX_AGE_DAYS_EXCLUSIVE,
      profile: {
        ...entry.profile,
        ...(perKg == null ? {} : { doseCalc: { perKg, basis: "TBW" as const, roundTo: 5 }, suggestedVolume: undefined, hint: `${perKg} mL/kg` }),
        fluidEntryModes: bloodProduct ? ["VOLUME"] : ["VOLUME", "RATE"],
        defaultFluidEntryMode: bloodProduct ? "VOLUME" : "RATE",
        ...(bloodProduct
          ? {}
          : {
              fluidRate: {
                ...FLUID_RATE_SLIDER,
                ...(entry.profile.fluidRate?.suggestedMlPerKgPerHour != null
                  ? { suggestedMlPerKgPerHour: entry.profile.fluidRate.suggestedMlPerKgPerHour }
                  : {}),
                ...(maintenanceCompatible
                  ? { calculation: "HOLLIDAY_SEGAR_4_2_1" as const }
                  : {}),
              },
            }),
      },
    })
    return {
      payload,
      sourceRefs: maintenanceCompatible
        ? [PEDIATRIC_SOURCE_REFERENCES.NICE_NG29.url]
        : [],
    }
  })
}

// checkedSeed lived here as a validating constructor, but every seed builder
// now calls validateClinicalRulePayload inline (policySeedForDrug,
// pediatricAutofillSeeds, pediatricFluidSeeds), so nothing referenced it. The
// validation itself is unaffected -- this was a superseded helper, not a gap.

export function createLosporPediatricPlatformDraft(): PlatformClinicalDraft {
  // v1 is history, superseded by v2 in 1.2.0: built from the catalogues as they were then.
  const drugPolicies = drugCatalogAtRelease120().map(policySeedForDrug)
  const rules = [
    ...drugPolicies,
    ...pediatricAutofillSeeds(),
    ...createPediatricInfusionProfileSeeds(infusionCatalogAtRelease120(), "v2"),
    ...pediatricFluidSeeds(fluidCatalogAtRelease120(), "v1"),
  ]
  const pending = drugPolicies.filter(seed =>
    seed.payload.kind === "PEDIATRIC_DRUG_POLICY"
    && seed.payload.reviewStatus !== "APPROVED",
  ).length
  return {
    id: "lospor-pediatrics-v1",
    key: LOSPOR_PEDIATRIC_RULESET_KEY,
    name: LOSPOR_PEDIATRIC_RULESET_NAME,
    description: "Platform-wide pediatric drug, infusion and fluid rules. Drug runtime profiles are emitted only when the route-only model can preserve the approved constraints; other drugs remain safely manual, local-formulary, schema-blocked or excluded as reviewed. The infusion matrix covers every canonical infusion with age/weight-specific AUTO, MANUAL, LOCAL or HIDDEN behavior. Fluid profiles preserve the canonical bag surface and add the approved pediatric Rate behavior. Institution and personal rulesets may override the platform layer through the normal hierarchy.",
    clinicalMode: "PEDIATRIC",
    version: LOSPOR_PEDIATRIC_RULESET_VERSION,
    publishable: pending === 0,
    blockers: pending === 0
      ? []
      : [`${pending} pediatric drug policies still require clinical governance approval`],
    rules,
  }
}

/**
 * Full pediatric v2 snapshot. Unlike v1, every canonical drug is represented
 * only by executable PEDIATRIC_DRUG_PROFILE bands. AUTO, MANUAL, LOCAL and
 * HIDDEN are therefore edited through the same route/concentration/dose
 * surface, and legacy policy/dose rows cannot diverge from the runtime model.
 * Pediatric infusion and fluid behavior is copied unchanged from v1.
 */
/** The v2-model rules (full drug profiles, infusion matrix, fluids) built from the given catalogues. */
function pediatricProfileRules(
  drugs: readonly DrugCatalogEntry[],
  infusions: readonly { name: string }[],
  fluids: readonly FluidCatalogEntry[],
  edition: "v2" | "v3" | "v4",
): ClinicalRuleSeed[] {
  const sourceRefsByMedication = new Map(
    drugs.map(entry => {
      const policy = policySeedForDrug(entry)
      return [entry.name, policy.sourceRefs] as const
    }),
  )
  const payloads = edition === "v4"
    ? createPediatricDrugProfileV4Payloads(drugs)
    : edition === "v3" ? createPediatricDrugProfileV3Payloads(drugs) : createPediatricDrugProfileV2Payloads(drugs, edition)
  const drugProfiles = payloads.map(payload => ({
    payload,
    sourceRefs: [...(sourceRefsByMedication.get(payload.medicationKey) ?? [])],
  }))
  return [
    ...drugProfiles,
    ...createPediatricInfusionProfileSeeds(infusions, edition),
    ...pediatricFluidSeeds(fluids, edition),
  ]
}

export function createLosporPediatricV2Draft(): PlatformClinicalDraft {
  return {
    id: "lospor-pediatrics-v2",
    key: LOSPOR_PEDIATRIC_RULESET_KEY,
    name: "LOSPOR pediatric drugs profile",
    description: "Platform-wide pediatric drug, infusion and fluid rules using one full drug-profile model. Every canonical drug has editable AUTO, MANUAL, LOCAL or HIDDEN age/weight bands with the same routes, concentration/formulation controls, quick-dose pills, slider and direct-entry behavior used by adult profiles. The approved pediatric infusion matrix and fluid entry/rate behavior are preserved unchanged from v1. Institution and personal rulesets may override the platform layer through the normal hierarchy.",
    clinicalMode: "PEDIATRIC",
    version: LOSPOR_PEDIATRIC_V2_RULESET_VERSION,
    publishable: true,
    blockers: [],
    // As released in 1.2.0; see release-1-2-0.ts.
    rules: pediatricProfileRules(drugCatalogAtRelease120(), infusionCatalogAtRelease120(), fluidCatalogAtRelease120(), "v2"),
  }
}

/**
 * Pediatric v3: the v2 model over the catalogues as released in 9.15.0 --
 * drugs in their corrected groups, plain Ringer and mannitol 20%
 * (2026-10-18). Released and fingerprinted; see release-9-15-0.ts.
 */
export function createLosporPediatricV3Draft(): PlatformClinicalDraft {
  return {
    id: "lospor-pediatrics-v3",
    key: LOSPOR_PEDIATRIC_RULESET_KEY,
    name: "LOSPOR pediatric drugs profile",
    description: "Pediatric v2 rules over the current catalogues: drugs in their corrected pharmacological groups (with the colour of the group), plain Ringer added, and mannitol offered at 10, 15 and 20%. Every paediatric drug and infusion band that offered no suggestion now suggests a dose or starting rate with a slider range and quick pills; antimicrobials get a range only and protamine a range without a dose. Bands with no paediatric use are hidden for children only: ibuprofen under 3 months, fosaprepitant under 6 months, chlorphenamine and the propofol infusion under 1 month, nimodipine under 1 month, IM diazepam, obstetric drugs under 12 years, spinal-catheter infusions and lidocaine neuraxial infusions. Spinal doses follow weight. Fluid behaviour is unchanged from v2. Institution and personal rulesets may override the platform layer through the normal hierarchy.",
    clinicalMode: "PEDIATRIC",
    version: LOSPOR_PEDIATRIC_V3_RULESET_VERSION,
    publishable: true,
    blockers: [],
    rules: pediatricProfileRules(drugCatalogAtRelease9150(), infusionCatalogAtRelease9150(), fluidCatalogAtRelease9150(), "v3"),
  }
}

/**
 * Pediatric v4 (10.2.0): the v3 model over the current catalogues, with the
 * doses SPS relies on.
 */
/** One agent's paediatric rule: its range, step and quick buttons at every age, as they were before they were rules. */
function pediatricAgentSeeds(): ClinicalRuleSeed[] {
  return AGENT_CATALOG.map(entry => {
    const parsed = validateClinicalRulePayload({
      kind: "PEDIATRIC_AGENT_PROFILE",
      itemKey: entry.label,
      labelEn: entry.label,
      labelBg: entry.label,
      minimumAgeDays: 0,
      maximumAgeDaysExclusive: PEDIATRIC_MAX_AGE_DAYS_EXCLUSIVE,
      profile: entry.profile,
    })
    if (!parsed.valid || parsed.value.kind !== "PEDIATRIC_AGENT_PROFILE") {
      const detail = parsed.valid ? "Unexpected rule kind" : parsed.issues.map(issue => `${issue.field}: ${issue.message}`).join("; ")
      throw new Error(`Invalid pediatric agent profile for ${entry.label}: ${detail}`)
    }
    return { payload: parsed.value, sourceRefs: [] }
  })
}

/**
 * Pediatric v5 (10.7.0): v4, and each inhaled agent's range, step and quick
 * buttons as a rule of its own, the same values as the adult rules. v4 is
 * released and fingerprinted: nothing here reaches it.
 */
export function createLosporPediatricV5Draft(): PlatformClinicalDraft {
  const v4 = createLosporPediatricV4Draft()
  return {
    ...v4,
    id: "lospor-pediatrics-v5",
    description: `${v4.description} v5 adds the inhaled agents' range, step and quick buttons as rules.`,
    version: LOSPOR_PEDIATRIC_V5_RULESET_VERSION,
    rules: [...v4.rules, ...pediatricAgentSeeds()],
  }
}

/**
 * The paediatric v6 rules: v5, with fentanyl from birth (see
 * pediatric-drug-profiles-v6). Every other rule is v5's own. v5 is released and
 * fingerprinted: nothing here reaches it.
 */
export function createLosporPediatricV6Draft(): PlatformClinicalDraft {
  const v5 = createLosporPediatricV5Draft()
  let replaced = false
  const rules = v5.rules.flatMap((rule): ClinicalRuleSeed[] => {
    if (rule.payload.kind === "PEDIATRIC_FLUID_PROFILE") return [{ ...rule, payload: pediatricFluidV6(rule.payload) }]
    if (rule.payload.kind !== "PEDIATRIC_DRUG_PROFILE" || rule.payload.medicationKey !== "Fentanyl") return [rule]
    if (replaced) return []
    replaced = true
    return createPediatricFentanylV6Payloads().map(payload => ({ payload, sourceRefs: [...rule.sourceRefs] }))
  })
  if (!replaced) throw new Error("Pediatric v5 has no fentanyl rule for v6 to replace")
  return {
    ...v5,
    id: "lospor-pediatrics-v6",
    description: `${v5.description} v6 gives fentanyl from birth (it started at 1 year): 1 mcg/kg IV or IM, with a slider from 1 mcg to 3 mcg/kg. Fluids no longer start at an adult 500 mL: balanced crystalloids, saline, gelatin and albumin 5% start at 10 mL/kg (at most 500 mL), the others empty.`,
    version: LOSPOR_PEDIATRIC_V6_RULESET_VERSION,
    rules,
  }
}

export function createLosporPediatricV4Draft(): PlatformClinicalDraft {
  return {
    id: "lospor-pediatrics-v4",
    key: LOSPOR_PEDIATRIC_RULESET_KEY,
    name: "LOSPOR pediatric drugs profile",
    description: "Pediatric v3 rules over the current catalogues, with the doses SPS relies on: hydrocortisone 4 mg/kg (never above 100 mg) at every age, furosemide 1 mg/kg capped at 40 mg, sugammadex up to 2,000 mg for rescue reversal, adrenaline IM 10 mcg/kg capped at 500 mcg, salbutamol inhaled in single 0.1 mg puffs beside the nebulised doses, and blood products by weight (red cells and plasma 15 mL/kg, platelets 10 mL/kg, cryoprecipitate 5 mL/kg). Glucose is one fluid offered at 5, 10, 20 and 40%, and lipid emulsion 20% has a starting infusion rate. Every other profile is unchanged from v3.",
    clinicalMode: "PEDIATRIC",
    version: LOSPOR_PEDIATRIC_V4_RULESET_VERSION,
    publishable: true,
    blockers: [],
    rules: pediatricProfileRules(DRUG_CATALOG, INFUSION_CATALOG, FLUID_CATALOG, "v4"),
  }
}
