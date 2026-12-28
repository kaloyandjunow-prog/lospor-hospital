/**
 * The notes of the paediatric infusion profiles, in Bulgarian. A rule keeps its note in English (it is stored and
 * versioned with the rule), so it is translated where it is shown. The texts were read and approved by an
 * anaesthesiologist (2026-12-27). A note written by a hospital or a person is not in the list and is shown as written.
 */
const BG: Readonly<Record<string, string>> = {
  "Use TBW normally. When pediatric obesity has been clinically identified, use McLaren IBW unless this profile states another weight policy.": "Обичайно използвай реалното тегло. При клинично установено затлъстяване при дете използвай идеалното тегло по McLaren, освен ако профилът не посочва друго.",
  "Anaesthesia maintenance profile; not an ICU sedation default.": "За поддържане на анестезия; не е стандартна доза за седация в реанимация.",
  "Rates above 0.4 mg/kg/hr require a high-dose or anaesthetic-setting check.": "Над 0,4 mg/kg/h потвърди, че се търси висока доза или анестезия.",
  "At 50 kg or more, warn when the calculated total exceeds 200 mcg/hr.": "При тегло 50 kg и повече: предупреждение, ако общата доза надхвърли 200 mcg/h.",
  "In obesity use adjusted body weight calculated from McLaren IBW; continuous neuromuscular monitoring is required.": "При затлъстяване използвай коригирано тегло, изчислено от идеалното по McLaren. Нужно е непрекъснато невромускулно мониториране.",
  "Alert above the usual maximum of 0.5 mcg/kg/min; 5 is an exceptional ceiling.": "Предупреждение над обичайния максимум 0,5 mcg/kg/min; 5 е таван само по изключение.",
  "Vasopressor profile only; alert above 0.06 IU/kg/hr. Diabetes-insipidus dosing remains manual.": "Само като вазопресор; предупреждение над 0,06 IU/kg/h. Дозата при безвкусен диабет се въвежда ръчно.",
  "Cap at the lower of 4 mcg/kg/min or 5 mg/hr.": "Таван: по-ниското от 4 mcg/kg/min и 5 mg/h.",
  "Duration alert after 48 hours; no automatic loading dose.": "Предупреждение за продължителност след 48 часа; без автоматична натоварваща доза.",
  "Warn when the calculated initial rate exceeds 120 mg/hr.": "Предупреждение, ако изчислената начална скорост надхвърли 120 mg/h.",
  "Use actual weight even in obesity. Hard cap is the lower of 15 mcg/kg/min or 1200 mg/day.": "Използвай реалното тегло, включително при затлъстяване. Твърд таван: по-ниското от 15 mcg/kg/min и 1200 mg/ден.",
  "Short-acting formulation. 50 mcg/hr is a contextual GI-bleeding warning, not a universal cap.": "Краткодействаща форма. 50 mcg/h е предупреждение при кървене от ГИТ, не общ таван.",
  "Neonate: limit the infusion to 48 hours.": "При новородено: ограничи инфузията до 48 часа.",
  "Under 3 months: limit the infusion to 48 hours.": "Под 3 месеца: ограничи инфузията до 48 часа.",
  "Neonates require the neonatal protocol; legitimate regimens differ materially.": "При новородени е нужен неонатален протокол; приетите схеми се различават съществено.",
  "High-dose alert above 0.3 mcg/kg/min.": "Предупреждение за висока доза над 0,3 mcg/kg/min.",
  "Pediatric safety and efficacy are unestablished; institution or personal protocol required.": "Безопасността и ефикасността при деца не са установени; нужен е болничен или личен протокол.",
  "Use actual/TBW, including obesity, capped at 120 kg.": "Използвай реалното тегло, включително при затлъстяване, най-много 120 kg.",
  "Use actual/TBW up to 120 kg; no automatic loading dose.": "Използвай реалното тегло, най-много 120 kg; без автоматична натоварваща доза.",
  "Alert above 2 mcg/kg/min; the upper bound is a brief-use ceiling.": "Предупреждение над 2 mcg/kg/min; горната граница е само за кратко приложение.",
  "Alert above 2 mcg/kg/min; 10 is a brief-use ceiling.": "Предупреждение над 2 mcg/kg/min; 10 е таван само за кратко приложение.",
  "Pediatric safety and efficacy are unestablished; local protocol required.": "Безопасността и ефикасността при деца не са установени; нужен е местен протокол.",
  "Never flush or interrupt abruptly; the maximum is a soft specialist limit.": "Никога не промивай линията и не спирай рязко; максимумът е ориентировъчна специализирана граница.",
  "IV iloprost is a separate profile from inhaled iloprost; local protocol required.": "Венозният илопрост е отделен профил от инхалаторния; нужен е местен протокол.",
  "Unavailable for new pediatric entries below 1 year.": "Не е достъпен за нови записи при деца под 1 година.",
  "Off-label and sparsely evidenced; 15 mg/hr is a soft absolute warning.": "Извън одобрените показания, с оскъдни данни; 15 mg/h е ориентировъчна граница за предупреждение.",
  "Direct entry above 40 remains possible. Titrate to aPTT or anti-Xa; no universal cap.": "Въвеждане над 40 остава възможно. Титрирай по aPTT или anti-Xa; няма универсален таван.",
  "ECMO/VAD, VTE/HIT, catheterisation and bypass rates are not interchangeable. Use actual/TBW and reduce for renal impairment.": "Скоростите при ECMO/VAD, ВТЕ/HIT, катетеризация и байпас не са взаимозаменяеми. Използвай реалното тегло и намали при бъбречно увреждане.",
  "Alert above 2 mcg/kg/min. Dose must follow aPTT and hepatic function; no validated pediatric hard maximum.": "Предупреждение над 2 mcg/kg/min. Дозата следва aPTT и чернодробната функция; няма валидиран твърд максимум при деца.",
  "Use only in a clinically applicable obstetric context. Unit and rate depend on the institution's obstetric regimen.": "Само при подходящ акушерски контекст. Единицата и скоростта зависят от акушерската схема на болницата.",
  "Never automatically add a bolus. Soft absolute warning above 5 IU/hr.": "Никога не добавяй автоматично болус. Ориентировъчно предупреждение над 5 IU/h.",
  "Neonatal hard maximum 0.4 mg/kg/hr.": "Твърд максимум при новородени 0,4 mg/kg/h.",
  "Soft alert above 0.5 mg/kg/hr; hard maximum 1 mg/kg/hr.": "Предупреждение над 0,5 mg/kg/h; твърд максимум 1 mg/kg/h.",
  "Central line only. Neonatal protocol required.": "Само през централен път. Нужен е неонатален протокол.",
  "Central line only; off-label/PICU profile. Use actual-weight bands.": "Само през централен път; извън одобрените показания, за детска реанимация. Използвай групите по реално тегло.",
  "Central line only; off-label/PICU profile. Hard absolute maximum 2 mg/hr.": "Само през централен път; извън одобрените показания, за детска реанимация. Твърд максимум 2 mg/h.",
  "Not authorised for children; institution or personal protocol required.": "Не е разрешен за деца; нужен е болничен или личен протокол.",
  "Neonates and infants need a lower rate and respiratory monitoring.": "Новородените и кърмачетата се нуждаят от по-ниска скорост и дихателно наблюдение.",
  "Paediatric dosing is not established; local protocol required.": "Дозировката при деца не е установена; нужен е местен протокол.",
  "Local protocol required.": "Нужен е местен протокол.",
  "Check the maximum rate for the line (peripheral or central).": "Провери максималната скорост за пътя (периферен или централен).",
  "Central line preferred.": "За предпочитане през централен път.",
  "Dose by body surface area or local protocol.": "Дозирай по телесна повърхност или по местен протокол.",
}

/** Some profiles end with this one after their own note. */
const WEIGHT_NOTE = Object.keys(BG)[0]!

/** A profile's note in the language of the screen; one that is not from the built-in profiles comes back unchanged. */
export function infusionAdvisoryText(advisory: string | null | undefined, locale: string): string | undefined {
  const text = advisory?.trim()
  if (!text) return undefined
  if (!locale.startsWith("bg")) return text
  const whole = BG[text]
  if (whole) return whole
  const own = text.endsWith(WEIGHT_NOTE) ? BG[text.slice(0, -WEIGHT_NOTE.length).trim()] : undefined
  return own ? `${own} ${BG[WEIGHT_NOTE]}` : text
}
