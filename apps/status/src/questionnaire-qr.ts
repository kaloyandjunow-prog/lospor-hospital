import QRCode from "qrcode"
import { escapeHtml } from "./util.js"
import { localize, type StatusLocale } from "./locale.js"

/** Only the questionnaire's own address is drawn: anything else in the view is not a ward code. */
const WARD_ADDRESS = /^https:\/\/questionnaire\.lospor\.org\/#1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/

export function isQuestionnaireWardUrl(value: unknown): value is string {
  return typeof value === "string" && value.length <= 300 && WARD_ADDRESS.test(value)
}

/**
 * The ward's QR code as SVG (1.24.0), drawn here: the address is never sent to a QR service. Drawn as one path in
 * whole units, so it prints sharp at any size.
 */
export function questionnaireQrSvg(url: string, size: number): string | null {
  if (!isQuestionnaireWardUrl(url)) return null
  try {
    const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" })
    const quiet = 4
    const side = modules.size + quiet * 2
    let path = ""
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x + quiet} ${y + quiet}h1v1h-1z`
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img"><rect width="${side}" height="${side}" fill="#ffffff"/><path d="${path}" fill="#000000"/></svg>`
  } catch {
    return null
  }
}

/** The sheet printed for the ward: the code, the address, and what to do, in Bulgarian and English. */
export function renderQuestionnairePoster(url: string | null, locale: StatusLocale): string {
  const svg = url ? questionnaireQrSvg(url, 420) : null
  const body = svg
    ? `<main class="poster"><h1>Въпросник преди анестезия</h1><p class="lead">Сканирайте кода с телефона си и отговорете на въпросите преди прегледа при анестезиолога.</p><div class="code" aria-label="QR код">${svg}</div><ol><li>Отворете камерата на телефона и я насочете към кода.</li><li>Отговорете на въпросите. Нищо не се изпраща: отговорите остават на вашия телефон.</li><li>На прегледа покажете кода, който телефонът ви дава накрая. Лекарят го сканира.</li></ol><p class="en">Questionnaire before anaesthesia: scan the code with your phone, answer the questions, and show the code your phone gives you at the end to the anaesthetist. Nothing is sent anywhere.</p><p class="address">${escapeHtml(url ?? "")}</p><p class="no-print"><button type="button" data-print>${localize(locale, "Print", "Печат")}</button></p></main>`
    : `<main class="poster"><p>${localize(locale, "The patient questionnaire is off. Turn it on under Preoperative form → Sections → Patient questionnaire.", "Въпросникът за пациента е изключен. Включва се от „Предоперативна бланка“ → „Раздели“ → „Въпросник за пациента“.")}</p></main>`
  return `<!doctype html><html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Въпросник преди анестезия</title><style>
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;background:#fff}
.poster{max-width:180mm;margin:0 auto;padding:12mm 8mm;text-align:center}
h1{font-size:30pt;margin:0 0 6mm}.lead{font-size:16pt;margin:0 0 8mm}
.code svg{width:110mm;height:110mm}
ol{text-align:left;font-size:14pt;line-height:1.5;margin:8mm auto;max-width:150mm}
.en{font-size:12pt;color:#333;max-width:150mm;margin:0 auto 6mm}.address{font-size:12pt;word-break:break-all;color:#333}
button{font-size:14pt;padding:3mm 8mm;cursor:pointer}
@media print{.no-print{display:none}@page{size:A4;margin:10mm}}
</style><script src="/status/questionnaire-print.js" defer></script></head><body>${body}</body></html>`
}

/** The print button; a same-origin file because Status sends script-src 'self'. */
export const QUESTIONNAIRE_PRINT_SCRIPT = `document.querySelectorAll("[data-print]").forEach(button => button.addEventListener("click", () => window.print()));`
