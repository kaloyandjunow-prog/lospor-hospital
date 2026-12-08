import http from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { fetchCentralCapabilities } from "./central-client"

let server: http.Server
let baseUrl = ""
let endless = false

beforeAll(async () => {
  Object.assign(process.env, {
    LOSPOR_DEPLOYMENT_MODE: "hospital",
    HOSPITAL_CENTRAL_INSECURE_TEST: "true",
    HOSPITAL_SITE_SIGNING_PRIVATE_KEY_FILE: "private.pem",
    HOSPITAL_SITE_SIGNING_PUBLIC_KEY_FILE: "public.pem",
    HOSPITAL_WORKER_TOKEN: "worker-token-long-enough-for-test",
  })
  server = http.createServer((request, response) => {
    if (!endless) {
      response.writeHead(200, { "content-type": "application/json" })
      response.end(JSON.stringify({ contract: "2.9.3" }))
      return
    }
    // An answer that never ends: the client has to be the one to stop.
    response.writeHead(200, { "content-type": "application/json" })
    const chunk = Buffer.alloc(1024 * 1024, "a")
    const timer = setInterval(() => {
      if (response.destroyed) clearInterval(timer)
      else response.write(chunk)
    }, 1)
    response.on("close", () => clearInterval(timer))
  })
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise(resolve => server.close(resolve))
})

describe("Central answers", () => {
  it("reads an ordinary one", async () => {
    await expect(fetchCentralCapabilities(baseUrl)).resolves.toEqual({ contract: "2.9.3" })
  })

  it("stops reading one that grows past any real answer", async () => {
    endless = true
    await expect(fetchCentralCapabilities(baseUrl)).rejects.toThrow(/too large/)
  })
})
