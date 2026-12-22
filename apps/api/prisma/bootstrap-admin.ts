import "reflect-metadata";
import { PrismaClient } from "@prisma/client";
import { bootstrapAdmin } from "../src/auth/bootstrap-admin";

const prisma = new PrismaClient();
async function main() {
  try {
    const result = await bootstrapAdmin(prisma, process.env);
    console.info(result === "created" ? "Initial admin created. Sign in and change the temporary password." : "Bootstrap skipped: an administrator or bootstrap marker already exists. No credentials changed.");
  } catch {
    // Do not print database errors that may embed secrets or account data.
    console.error("Admin bootstrap failed. Check database migrations, unique email, and required bootstrap secrets (password: 16–200 characters). No existing account is promoted or reset.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
void main();
