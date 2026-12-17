import { describe, expect, it } from "vitest"
import { EDITABLE_SETTINGS, settingProblem, validSettingValue } from "./maintenance.js"
import { SITE_SETTINGS_SCRIPT, siteSettingsRules } from "./site-settings-script.js"

const { canonicalNetworkList } = siteSettingsRules
const networks = EDITABLE_SETTINGS.find(setting => setting.key === "HOSPITAL_RESEARCH_ALLOWED_CIDRS")!
const email = EDITABLE_SETTINGS.find(setting => setting.key === "AUTH_EMAIL_FROM")!

describe("network lists are written as the host's network-boundaries.py writes them", () => {
  it("matches the Python canonicaliser's own cases", () => {
    // scripts/network-boundaries.test.py
    expect(canonicalNetworkList("fd00:1234::7/64, 10.20.30.7/24 10.20.30.0/24").value).toBe("10.20.30.0/24 fd00:1234::/64")
    expect(canonicalNetworkList("192.168.0.0/16 10.0.0.0/8 172.16.0.0/12").value).toBe("10.0.0.0/8 172.16.0.0/12 192.168.0.0/16")
    for (const bad of ["", "not-a-network", "0.0.0.0/0", "::/0"]) expect(canonicalNetworkList(bad).value).toBeUndefined()
  })

  it("starts each network at its first address, orders them and drops repeats", () => {
    // The list that stopped a real update (1.22.2 -> 1.24.0).
    expect(canonicalNetworkList("192.168.1.0/22 192.168.200.0/24").value).toBe("192.168.0.0/22 192.168.200.0/24")
    expect(canonicalNetworkList("192.168.200.0/24 192.168.0.0/22").value).toBe("192.168.0.0/22 192.168.200.0/24")
    expect(canonicalNetworkList("10.0.0.5").value).toBe("10.0.0.5/32")
    expect(canonicalNetworkList("10.0.0.0/24 10.0.0.9/24").value).toBe("10.0.0.0/24")
    expect(canonicalNetworkList("10.0.0.0/8 10.0.0.0/16").value).toBe("10.0.0.0/8 10.0.0.0/16")
  })

  it("writes IPv6 as Python does", () => {
    expect(canonicalNetworkList("FD00:0:0:0:0:0:0:1/128").value).toBe("fd00::1/128")
    expect(canonicalNetworkList("2001:db8:0:1:0:0:0:0/64").value).toBe("2001:db8:0:1::/64")
    expect(canonicalNetworkList("1:0:0:2:0:0:0:3/128").value).toBe("1:0:0:2::3/128")
    expect(canonicalNetworkList("1:0:0:2:0:0:3:4/128").value).toBe("1::2:0:0:3:4/128")
    expect(canonicalNetworkList("1:2:3:4:5:6:0:8/128").value).toBe("1:2:3:4:5:6:0:8/128")
  })

  it("refuses what Python refuses", () => {
    for (const bad of ["10.0.0.01/24", "256.1.1.1/24", "10.0.0.0/33", "10.0.0.0/x", "1.2.3.4/0", "fd00::/129", "1:2:3:4:5:6:7:8:9"]) {
      expect(canonicalNetworkList(bad).value, bad).toBeUndefined()
    }
  })
})

describe("the settings form refuses what the host would", () => {
  it("names the exact value to write for a non-canonical list", () => {
    const problem = settingProblem(networks, "192.168.1.0/22 192.168.200.0/24")
    expect(problem?.suggest).toBe("192.168.0.0/22 192.168.200.0/24")
    expect(problem?.bg).toContain("192.168.0.0/22 192.168.200.0/24")
    expect(validSettingValue(networks, "192.168.0.0/22 192.168.200.0/24")).toBe(true)
    expect(validSettingValue(networks, "192.168.0.0/22,192.168.200.0/24")).toBe(false)
  })

  it("keeps the other rules it had", () => {
    expect(validSettingValue(email, "lospor@bolnica.bg")).toBe(true)
    expect(settingProblem(email, "lospor")?.bg).toBeTruthy()
    expect(validSettingValue(email, "a$b@bolnica.bg")).toBe(false)
    const window = EDITABLE_SETTINGS.find(setting => setting.kind === "time")!
    expect(validSettingValue(window, "")).toBe(true)
    expect(validSettingValue(window, "24:00")).toBe(false)
  })

  it("serves the same rules to the browser", () => {
    expect(SITE_SETTINGS_SCRIPT).toContain("function siteSettingProblem(")
    expect(SITE_SETTINGS_SCRIPT).toContain('form[data-site-settings]')
    expect(() => new Function(SITE_SETTINGS_SCRIPT)).not.toThrow()
  })
})
