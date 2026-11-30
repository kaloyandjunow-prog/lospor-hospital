import { afterEach, describe, expect, it, vi } from "vitest"

// The Hospital's support configuration is server-only; the route is read here as a function.
vi.mock("server-only", () => ({}))

import { GET } from "./route"

const original = process.env.LOSPOR_CLOCK_TIMEZONE

afterEach(() => {
  if (original === undefined) delete process.env.LOSPOR_CLOCK_TIMEZONE
  else process.env.LOSPOR_CLOCK_TIMEZONE = original
})

describe("what the API declares to its clients about the clock (10.9.0)", () => {
  it("names the hospital's zone, so every client starts a case in it", async () => {
    process.env.LOSPOR_CLOCK_TIMEZONE = "Europe/Sofia"
    const body = await (await GET()).json()
    expect(body.clock).toEqual({ zone: "Europe/Sofia" })
  })

  it("names none on serverless, where a case is in its device's zone", async () => {
    delete process.env.LOSPOR_CLOCK_TIMEZONE
    const body = await (await GET()).json()
    expect(body.clock).toEqual({ zone: null })
  })

  it("keeps the rest of the contract the clients read", async () => {
    const body = await (await GET()).json()
    expect(body.apiVersion).toBe("1")
    expect(body.compatibilityPaths.canonical).toBe("/v1")
    expect(body.features.idempotentEvents).toBe(true)
  })
})
