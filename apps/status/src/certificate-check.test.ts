import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { checkHospitalCertificate } from "./maintenance.js"

// Real certificates, made here with openssl so no private key is kept in the
// repository: root A signs an intermediate that signs the leaf; root B signs
// nothing of ours.
const openssl = (() => {
  try {
    execFileSync("openssl", ["version"], { stdio: "ignore" })
    return true
  } catch {
    return false
  }
})()

let dir = ""
const read = (name: string) => readFileSync(join(dir, name), "utf8")
const run = (...args: string[]) => execFileSync("openssl", args, { cwd: dir, stdio: "ignore", env: { ...process.env, MSYS_NO_PATHCONV: "1" } })

beforeAll(() => {
  if (!openssl) return
  dir = mkdtempSync(join(tmpdir(), "lospor-certificate-"))
  writeFileSync(join(dir, "ca.ext"), "basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\n")
  writeFileSync(join(dir, "leaf.ext"), "subjectAltName=DNS:clinical.example.org,DNS:research.example.org\n")
  for (const root of ["rootA", "rootB"]) {
    run("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "3650", "-subj", `/CN=Test ${root}`,
      "-keyout", `${root}.key`, "-out", `${root}.pem`, "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign")
  }
  run("req", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=Test Intermediate", "-keyout", "inter.key", "-out", "inter.csr")
  run("x509", "-req", "-in", "inter.csr", "-CA", "rootA.pem", "-CAkey", "rootA.key", "-CAcreateserial", "-days", "3000", "-extfile", "ca.ext", "-out", "inter.pem")
  run("req", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=clinical.example.org", "-keyout", "leaf.key", "-out", "leaf.csr")
  run("x509", "-req", "-in", "leaf.csr", "-CA", "inter.pem", "-CAkey", "inter.key", "-CAcreateserial", "-days", "200", "-extfile", "leaf.ext", "-out", "leaf.pem")
  run("pkey", "-in", "leaf.key", "-aes256", "-passout", "pass:secret-pass", "-out", "leaf-encrypted.key")
  run("req", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=other", "-keyout", "other.key", "-out", "other.csr")
})

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
})

const domains = ["clinical.example.org", "research.example.org"]
const check = (overrides: Partial<Parameters<typeof checkHospitalCertificate>[0]> = {}) => checkHospitalCertificate({
  chain: read("leaf.pem") + read("inter.pem"),
  key: read("leaf.key"),
  authority: read("rootA.pem"),
  domains,
  now: Date.now(),
  maxBytes: 32768,
  ...overrides,
})

describe.skipIf(!openssl)("checkHospitalCertificate", () => {
  it("accepts a chain to the root given, with its key, covering both addresses", () => {
    const result = check()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.names).toEqual(domains)
    expect(result.issuer).toBe("Test Intermediate")
    expect(result.proposal.content.split("\n")[0]).toBe("LOSPOR-HOSPITAL-CERTIFICATE-PROPOSAL-V1")
    expect(result.proposal.content).toContain("#chain\n-----BEGIN CERTIFICATE-----")
    // A pattern, not the header itself: the distribution boundary refuses any file holding a key header.
    expect(result.proposal.content).toMatch(/#key\n-{5}BEGIN PRIVATE KEY-{5}\n/)
    expect(result.proposal.content.endsWith("-----END CERTIFICATE-----\n")).toBe(true)
  })

  it("opens a password-protected key with its password and sends it to the host without one", () => {
    expect(check({ key: read("leaf-encrypted.key") })).toMatchObject({ ok: false, problem: "key-password" })
    expect(check({ key: read("leaf-encrypted.key"), keyPassword: "wrong" })).toMatchObject({ ok: false, problem: "key-password" })
    const opened = check({ key: read("leaf-encrypted.key"), keyPassword: "secret-pass" })
    expect(opened.ok).toBe(true)
    if (opened.ok) expect(opened.proposal.content).not.toContain("ENCRYPTED")
  })

  it("says exactly what is wrong, and builds nothing", () => {
    expect(check({ key: read("other.key") })).toMatchObject({ ok: false, problem: "key-mismatch" })
    expect(check({ authority: read("rootB.pem") })).toMatchObject({ ok: false, problem: "untrusted" })
    // Without the intermediate the leaf does not lead to root A.
    expect(check({ chain: read("leaf.pem") })).toMatchObject({ ok: false, problem: "untrusted" })
    expect(check({ chain: "not a certificate" })).toMatchObject({ ok: false, problem: "chain-unreadable" })
    expect(check({ key: "not a key" })).toMatchObject({ ok: false, problem: "key-unreadable" })
    expect(check({ authority: read("rootA.pem") + read("rootB.pem") })).toMatchObject({ ok: false, problem: "authority-unreadable" })
    expect(check({ now: Date.now() + 180 * 86_400_000 })).toMatchObject({ ok: false, problem: "expiring" })
    expect(check({ now: Date.now() - 86_400_000 })).toMatchObject({ ok: false, problem: "not-yet-valid" })
    expect(check({ domains: ["clinical.example.org", "research.other.org"] })).toMatchObject({ ok: false, problem: "names", missing: ["research.other.org"] })
    expect(check({ maxBytes: 1000 })).toMatchObject({ ok: false, problem: "too-large" })
  })
})
