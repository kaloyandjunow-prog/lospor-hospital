/**
 * The site settings' value rules and their browser script (1.24.1).
 *
 * The rules are plain JavaScript in one string, as the Unusual readings arithmetic is: the server runs them to accept
 * or refuse a change, and the browser runs the same text while the value is typed, so the page can never call a value
 * fine that the server then refuses. Status serves the browser part as /status/site-settings.js (script-src 'self').
 *
 * A network list must be written exactly as the host's scripts/network-boundaries.py writes it, because every update
 * checks it that way (validate-caddy-config.sh): each network from its first address, IPv4 before IPv6, in address
 * order, each once, separated by one space. An equivalent spelling (192.168.1.0/22 for 192.168.0.0/22) was saved,
 * worked, and then stopped a real appliance's next update. So it is refused here, with the exact value to write.
 */

export const SITE_SETTINGS_RULES_SOURCE = String.raw`
var SITE_EMAIL = /^[A-Za-z0-9.!#%&*+/=?^_${"`"}{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/
// The same text the server keeps: one space between words, no space at either end.
function siteSettingText(value) { return String(value).trim().replace(/\s+/g, " ") }
function parseIpv4(text) {
  var parts = text.split(".")
  if (parts.length !== 4) return null
  var value = 0n
  for (var i = 0; i < 4; i++) {
    if (!/^(0|[1-9][0-9]{0,2})$/.test(parts[i])) return null
    var octet = Number(parts[i])
    if (octet > 255) return null
    value = value * 256n + BigInt(octet)
  }
  return value
}
function parseIpv6(text) {
  if (!/^[0-9A-Fa-f:.]+$/.test(text)) return null
  var halves = text.split("::")
  if (halves.length > 2) return null
  function groups(part) {
    if (part === "") return []
    var list = part.split(":")
    var out = []
    for (var i = 0; i < list.length; i++) {
      var item = list[i]
      if (i === list.length - 1 && item.indexOf(".") >= 0) {
        var four = parseIpv4(item)
        if (four === null) return null
        out.push(Number(four >> 16n), Number(four & 0xffffn))
      } else {
        if (!/^[0-9A-Fa-f]{1,4}$/.test(item)) return null
        out.push(parseInt(item, 16))
      }
    }
    return out
  }
  var head = groups(halves[0])
  var tail = halves.length === 2 ? groups(halves[1]) : []
  if (head === null || tail === null) return null
  var all
  if (halves.length === 2) {
    if (head.length + tail.length > 7) return null
    all = head.concat(new Array(8 - head.length - tail.length).fill(0), tail)
  } else {
    if (head.length !== 8) return null
    all = head
  }
  var value = 0n
  for (var j = 0; j < 8; j++) value = value * 65536n + BigInt(all[j])
  return value
}
function formatIpv4(value) {
  var parts = []
  for (var i = 3; i >= 0; i--) parts.push(String(Number((value >> BigInt(i * 8)) & 255n)))
  return parts.join(".")
}
// As Python's ipaddress writes it: lower-case groups without leading zeros, the longest run of two or more zero
// groups (the first, on a tie) written as "::".
function formatIpv6(value) {
  var groups = []
  for (var i = 7; i >= 0; i--) groups.push(Number((value >> BigInt(i * 16)) & 0xffffn))
  var bestStart = -1, bestLength = 0, start = -1
  for (var j = 0; j <= 8; j++) {
    if (j < 8 && groups[j] === 0) { if (start < 0) start = j; continue }
    if (start >= 0) {
      var length = j - start
      if (length > bestLength && length > 1) { bestStart = start; bestLength = length }
      start = -1
    }
  }
  var text = groups.map(function (group) { return group.toString(16) })
  if (bestStart < 0) return text.join(":")
  var left = text.slice(0, bestStart).join(":")
  var right = text.slice(bestStart + bestLength).join(":")
  return left + "::" + right
}
// One network as Python's ip_network(token, strict=False) reads it, or null.
function parseNetwork(token) {
  var slash = token.indexOf("/")
  var address = slash < 0 ? token : token.slice(0, slash)
  var prefixText = slash < 0 ? null : token.slice(slash + 1)
  var version = address.indexOf(":") >= 0 ? 6 : 4
  var value = version === 4 ? parseIpv4(address) : parseIpv6(address)
  if (value === null) return null
  var bits = version === 4 ? 32 : 128
  var prefix = bits
  if (prefixText !== null) {
    if (!/^[0-9]{1,3}$/.test(prefixText)) return null
    prefix = Number(prefixText)
    if (prefix > bits) return null
  }
  var hostBits = BigInt(bits - prefix)
  var network = (value >> hostBits) << hostBits
  return { version: version, network: network, prefix: prefix }
}
// The canonical list, or why there is none: { value } or { problem: "empty" | "malformed" | "world" | "many", token }.
function canonicalNetworkList(raw) {
  var tokens = String(raw).split(/[\s,]+/).filter(Boolean)
  if (tokens.length === 0) return { problem: "empty" }
  if (tokens.length > 32) return { problem: "many" }
  var seen = {}
  var networks = []
  for (var i = 0; i < tokens.length; i++) {
    var network = parseNetwork(tokens[i])
    if (network === null) return { problem: "malformed", token: tokens[i] }
    if (network.prefix === 0) return { problem: "world", token: tokens[i] }
    var text = (network.version === 4 ? formatIpv4(network.network) : formatIpv6(network.network)) + "/" + network.prefix
    if (seen[text]) continue
    seen[text] = true
    network.text = text
    networks.push(network)
  }
  networks.sort(function (a, b) {
    if (a.version !== b.version) return a.version - b.version
    if (a.network !== b.network) return a.network < b.network ? -1 : 1
    return a.prefix - b.prefix
  })
  return { value: networks.map(function (network) { return network.text }).join(" ") }
}
// What is wrong with a value of this kind, in both languages, or null. suggest: the value to write instead.
function siteSettingProblem(kind, raw) {
  var value = siteSettingText(raw)
  if (value.length > 300 || /["'\\${"`"}$\p{Cc}]/u.test(value)) {
    return { en: "Quotation marks, backslashes, backticks and $ are not allowed.", bg: "Не се допускат кавички, обратна наклонена черта, ${"`"} и $." }
  }
  switch (kind) {
    case "locale": return value === "bg" || value === "en" ? null : { en: "Choose a language.", bg: "Изберете език." }
    case "email": return SITE_EMAIL.test(value) ? null : { en: "Not an e-mail address, for example lospor@hospital.bg.", bg: "Не е имейл адрес, например lospor@bolnica.bg." }
    case "optional-email": return value === "" || SITE_EMAIL.test(value) ? null : { en: "Leave it empty, or write an e-mail address.", bg: "Оставете празно или въведете имейл адрес." }
    case "name": return /^[\p{L}\p{N} .,&()-]{1,64}$/u.test(value) ? null
      : { en: "Letters, digits, spaces and . , & ( ) -, up to 64 characters.", bg: "Букви, цифри, интервали и . , & ( ) -, до 64 знака." }
    case "support":
      return value === "" || (/^https:\/\/[^\s@/]+(\/\S*)?$/.test(value)) || (value.indexOf("mailto:") === 0 && SITE_EMAIL.test(value.slice(7))) ? null
        : { en: "Leave it empty, or write an https:// address or mailto: and an e-mail address.", bg: "Оставете празно или въведете https:// адрес или mailto: и имейл адрес." }
    case "cidrs": {
      var list = canonicalNetworkList(value)
      if (list.problem === "empty") return { en: "At least one network is needed, for example 192.168.0.0/24.", bg: "Нужна е поне една мрежа, например 192.168.0.0/24." }
      if (list.problem === "many") return { en: "At most 32 networks.", bg: "Най-много 32 мрежи." }
      if (list.problem === "malformed") return { en: "Not a network: " + list.token + ". For example 192.168.0.0/24.", bg: "Не е мрежа: " + list.token + ". Например 192.168.0.0/24." }
      if (list.problem === "world") return { en: "A network that covers the whole internet is not allowed: " + list.token, bg: "Не се допуска мрежа, която обхваща целия интернет: " + list.token }
      if (list.value !== value) {
        return {
          en: "Write it exactly like this, as the update checks it: " + list.value,
          bg: "Запишете го точно така, както го проверява обновяването: " + list.value,
          suggest: list.value,
        }
      }
      return null
    }
    case "supply": return value === "connected" || value === "offline" ? null : { en: "Choose the update route.", bg: "Изберете начина на обновяване." }
    case "time": return value === "" || /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value) ? null : { en: "A time as HH:MM.", bg: "Час във вида ЧЧ:ММ." }
    case "timezone": return value === "" || (/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)+$/.test(value) && value.length <= 64) ? null
      : { en: "Choose a time zone from the list.", bg: "Изберете часова зона от списъка." }
    case "reboot-policy": return value === "" || value === "manual" || value === "window" ? null : { en: "Choose an option.", bg: "Изберете вариант." }
    case "update-policy": return value === "" || value === "manual" || value === "automatic" ? null : { en: "Choose an option.", bg: "Изберете вариант." }
  }
  return { en: "Unknown setting.", bg: "Непозната настройка." }
}
`

export type SettingProblem = { en: string; bg: string; suggest?: string }

type SiteSettingsRules = {
  siteSettingProblem: (kind: string, value: string) => SettingProblem | null
  canonicalNetworkList: (value: string) => { value?: string; problem?: string; token?: string }
  siteSettingText: (value: string) => string
}

export const siteSettingsRules: SiteSettingsRules = new Function(
  `${SITE_SETTINGS_RULES_SOURCE}\nreturn { siteSettingProblem: siteSettingProblem, canonicalNetworkList: canonicalNetworkList, siteSettingText: siteSettingText }`,
)() as SiteSettingsRules

/**
 * While a value is typed: the problem under its field, the canonical network list offered as one click, and the
 * review button off until every field is right. The server checks everything again.
 */
const SITE_SETTINGS_CLIENT_SOURCE = String.raw`
(function () {
  var form = document.querySelector("form[data-site-settings]")
  if (!form) return
  var bg = (document.documentElement.lang || "bg") !== "en"
  var submit = form.querySelector("button[type=submit]")
  var fields = Array.prototype.slice.call(form.querySelectorAll("[data-setting-kind]"))
  function check(field) {
    var problem = siteSettingProblem(field.getAttribute("data-setting-kind"), field.value)
    var note = document.getElementById(field.id + "-problem")
    if (!note) return !problem
    note.textContent = ""
    if (problem) {
      note.appendChild(document.createTextNode(bg ? problem.bg : problem.en))
      if (problem.suggest) {
        var use = document.createElement("button")
        use.type = "button"
        use.className = "secondary field-fix"
        use.textContent = bg ? "Използване на тази стойност" : "Use this value"
        use.addEventListener("click", function () { field.value = problem.suggest; run(); field.focus() })
        note.appendChild(document.createTextNode(" "))
        note.appendChild(use)
      }
      note.hidden = false
      field.setAttribute("aria-invalid", "true")
    } else {
      note.hidden = true
      field.removeAttribute("aria-invalid")
    }
    return !problem
  }
  function run() {
    var good = true
    for (var i = 0; i < fields.length; i++) if (!check(fields[i])) good = false
    if (submit) submit.disabled = !good
  }
  for (var i = 0; i < fields.length; i++) {
    fields[i].addEventListener("input", run)
    fields[i].addEventListener("change", run)
  }
  run()
})()
`

export const SITE_SETTINGS_SCRIPT = SITE_SETTINGS_RULES_SOURCE + SITE_SETTINGS_CLIENT_SOURCE
