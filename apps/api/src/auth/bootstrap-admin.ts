import type { PrismaClient } from "@prisma/client";
import { AuthService } from "./auth.service";

/** Explicit operator command only. Never run automatically on API startup. */
export async function bootstrapAdmin(prisma: PrismaClient, env: Record<string, string | undefined>): Promise<"created" | "skipped"> {
  const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || email.length > 320 || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Set a valid BOOTSTRAP_ADMIN_EMAIL");
  if (!password || password.trim().length < 16 || password.length > 200) throw new Error("Set BOOTSTRAP_ADMIN_PASSWORD to a unique 16–200 character secret");
  const passwordHash = await AuthService.hashPassword(password);
  return prisma.$transaction(async (tx) => {
    // Serialize competing deployment commands before checking the marker/admin.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(221222001)`;
    if (await tx.adminBootstrap.findUnique({ where: { id: "initial-admin" } })) return "skipped";
    if (await tx.user.count({ where: { roles: { some: { role: { name: "ADMIN" } } } } })) return "skipped";
    if (await tx.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } })) throw new Error("That email already belongs to an account; bootstrap will not promote it");
    const role = await tx.role.upsert({ where: { name: "ADMIN" }, create: { name: "ADMIN" }, update: {} });
    const user = await tx.user.create({ data: {
      email, passwordHash, firstName: "Initial", lastName: "Administrator", status: "ACTIVE",
      emailVerified: true, mustChangePassword: true, roles: { create: { roleId: role.id } },
    } });
    await tx.adminBootstrap.create({ data: { id: "initial-admin", adminId: user.id } });
    await tx.auditEvent.create({ data: { actorId: user.id, action: "ADMIN_BOOTSTRAPPED", entityType: "User", entityId: user.id } });
    return "created";
  });
}
