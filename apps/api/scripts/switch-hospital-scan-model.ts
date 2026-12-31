import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { Prisma, PrismaClient } from "../src/generated/prisma/client"
import { switchScanModelOnce } from "../src/lib/hospital/scan-model-switch"

async function main(): Promise<void> {
  if (process.argv.slice(2).join(" ") !== "--apply") throw new Error("Refusing to write without explicit --apply.")
  if (process.env.LOSPOR_DEPLOYMENT_MODE !== "hospital") throw new Error("HOSPITAL_DEPLOYMENT_REQUIRED")
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error("DATABASE_URL is required")
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) } satisfies Prisma.PrismaClientOptions)
  try {
    console.log(JSON.stringify(await switchScanModelOnce(prisma)))
  } finally {
    await prisma.$disconnect()
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
