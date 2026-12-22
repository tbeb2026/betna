import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { bootstrapAdmin } from "../src/auth/bootstrap-admin";
import { AuthService } from "../src/auth/auth.service";
import { SessionService } from "../src/auth/session.service";
import { StaffInvitationsService } from "../src/auth/staff-invitations.service";
import { NotificationService } from "../src/notifications/notifications.service";

// Refuse shared/production databases. Only our uniquely named schema is removed.
const database = new URL(process.env.STAFF_TEST_DATABASE_URL ?? "postgresql://localhost/missing");
if (!["localhost", "127.0.0.1"].includes(database.hostname) || !database.pathname.startsWith("/betna_staff_test")) {
  throw new Error("STAFF_TEST_DATABASE_URL must point to a local disposable betna_staff_test database");
}
const schema = `staff_test_${randomUUID().replaceAll("-", "")}`;
database.searchParams.set("schema", schema);
const prisma = new PrismaClient({ datasourceUrl: database.toString() });
let created = false;

beforeAll(async () => {
  await prisma.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  created = true;
  // Exact identity/notification migration dependencies, not a full PostGIS test.
  for (const name of [
    "20261107010000_init", "20261107030000_identity_sessions_and_territories",
    "20261108050000_inquiries_notifications", "202611090001_final_review",
    "20261109020000_notification_delivery_claims", "20261109120000_bilingual_notifications",
    "20261109150000_notification_recipient_locale", "20261222000100_staff_access",
  ]) {
    const sql = await readFile(join(__dirname, "migrations", name, "migration.sql"), "utf8");
    // Let PostgreSQL parse complete scripts, including dollar-quoted audit triggers.
    execFileSync("psql", ["--no-psqlrc", "--set", "ON_ERROR_STOP=1", "-h", database.hostname, "-p", database.port || "5432", "-U", decodeURIComponent(database.username), "-d", database.pathname.slice(1)], {
      input: `SET search_path TO "${schema}";\n${sql}`,
      env: { ...process.env, PGPASSWORD: decodeURIComponent(database.password) },
      stdio: ["pipe", "pipe", "pipe"],
    });
  }
  vi.stubEnv("PUBLIC_WEB_URL", "https://betna.example.test");
});


afterAll(async () => {
  if (created) await prisma.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  await prisma.$disconnect();
  vi.unstubAllEnvs();
});

it("migrates staff storage and serializes bootstrap, password rotation, invitation acceptance and revocation", async () => {
  const env = { BOOTSTRAP_ADMIN_EMAIL: "first-admin@example.test", BOOTSTRAP_ADMIN_PASSWORD: "Test-only-temporary-password-42" };
  expect((await Promise.all([bootstrapAdmin(prisma, env), bootstrapAdmin(prisma, env)])).sort()).toEqual(["created", "skipped"]);
  expect(await prisma.user.count()).toBe(1);
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: env.BOOTSTRAP_ADMIN_EMAIL } });
  const sessions = new SessionService(prisma as never);
  const auth = new AuthService(prisma as never, undefined, sessions);
  const initial = await auth.signInWithPassword(env.BOOTSTRAP_ADMIN_EMAIL, env.BOOTSTRAP_ADMIN_PASSWORD);
  expect((await sessions.validate(initial.session.token)).mustChangePassword).toBe(true);
  await auth.changePassword(admin.id, env.BOOTSTRAP_ADMIN_PASSWORD, "Test-only-new-password-43");
  await expect(sessions.validate(initial.session.token)).rejects.toThrow();
  const signedIn = await auth.signInWithPassword(env.BOOTSTRAP_ADMIN_EMAIL, "Test-only-new-password-43");
  expect((await sessions.validate(signedIn.session.token)).mustChangePassword).toBe(false);
  const lateOldLogin = await sessions.create(admin.id, ["ADMIN"], [], admin.passwordVersion);
  await expect(sessions.validate(lateOldLogin.token)).rejects.toThrow("Session is no longer valid");
  expect(await bootstrapAdmin(prisma, env)).toBe("skipped");
  await expect(auth.signInWithPassword(env.BOOTSTRAP_ADMIN_EMAIL, env.BOOTSTRAP_ADMIN_PASSWORD)).rejects.toThrow();

  const country = await prisma.country.create({ data: { code: "KE", name: "Kenya", currency: "KES" } });
  const territory = await prisma.territory.create({ data: { countryId: country.id, name: "Nairobi", slug: "nairobi" } });
  const staff = new StaffInvitationsService(prisma as never);
  const invitation = await staff.invite(admin.id, { email: "verifier@example.test", role: "VERIFIER", territoryIds: [territory.id] });
  const mail = await prisma.notification.findUniqueOrThrow({ where: { idempotencyKey: `staff-invitation:${invitation.id}` } });
  const token = mail.body!.match(/#token=([\w-]{43})/)![1];
  const input = { token, password: "Test-staff-password-44", firstName: "Test", lastName: "Verifier" };
  const results = await Promise.allSettled([staff.accept(input), staff.accept(input)]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
  const verifier = await auth.signInWithPassword("verifier@example.test", input.password);
  expect(verifier.session.roles).toEqual(["VERIFIER"]);
  expect(verifier.session.territoryIds).toEqual([territory.id]);
  await expect(staff.invite(admin.id, { email: "VERIFIER@example.test", role: "ADMIN", territoryIds: [] })).rejects.toThrow();

  const cancelled = await staff.invite(admin.id, { email: "cancelled@example.test", role: "ADMIN", territoryIds: [] });
  const cancelledMail = await prisma.notification.findUniqueOrThrow({ where: { idempotencyKey: `staff-invitation:${cancelled.id}` } });
  await staff.revoke(admin.id, cancelled.id);
  await expect(staff.accept({ ...input, token: cancelledMail.body!.match(/#token=([\w-]{43})/)![1] })).rejects.toThrow();
  expect(await prisma.user.count({ where: { email: "cancelled@example.test" } })).toBe(0);
  expect(await prisma.auditEvent.count({ where: { action: "STAFF_INVITATION_ACCEPTED" } })).toBe(1);
});

it("pages tied timestamps without losing older invitations when a new invitation arrives", async () => {
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "first-admin@example.test" } });
  const rows = Array.from({ length: 101 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    email: `page-${index}@example.test`, role: "ADMIN", invitedBy: admin.id,
    tokenHash: randomUUID(), expiresAt: new Date("2031-01-01"), createdAt: new Date("2030-01-01"),
  }));
  await prisma.staffInvitation.createMany({ data: rows });
  const service = new StaffInvitationsService(prisma as never);
  const first = await service.list();
  expect(first.items).toHaveLength(100);
  expect(first.items[0].id).toBe("00000000-0000-4000-8000-000000000101");
  expect(first.nextCursor).toBe("00000000-0000-4000-8000-000000000002");
  expect(first.items[0]).not.toHaveProperty("tokenHash");
  await prisma.staffInvitation.create({ data: { ...rows[0], id: randomUUID(), tokenHash: randomUUID(), createdAt: new Date("2030-02-01") } });
  const second = await service.list(first.nextCursor!);
  expect(second.items[0].id).toBe("00000000-0000-4000-8000-000000000001");
  expect(second.nextCursor).toBeNull();
  expect(second.items.some((item) => first.items.some((prior) => prior.id === item.id))).toBe(false);
  await service.revoke(admin.id, second.items[0].id);
  expect((await service.list(first.nextCursor!)).items[0].revokedAt).not.toBeNull();
});

it("cancels real queued revoked/replaced invitations and rechecks failed deliveries", async () => {
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "first-admin@example.test" } });
  const service = new StaffInvitationsService(prisma as never);
  const old = await service.invite(admin.id, { email: "replacement@example.test", role: "ADMIN", territoryIds: [] });
  const current = await service.invite(admin.id, { email: "replacement@example.test", role: "ADMIN", territoryIds: [] });
  const send = vi.fn(async () => { throw new Error("provider unavailable"); });
  const worker = new NotificationService(prisma as never, [{ channel: "EMAIL", send }]);
  await worker.retryFailed();
  expect(send).toHaveBeenCalledTimes(1);
  expect((await prisma.notification.findUniqueOrThrow({ where: { idempotencyKey: `staff-invitation:${old.id}` } })).status).toBe("CANCELLED");
  expect((await prisma.notification.findUniqueOrThrow({ where: { idempotencyKey: `staff-invitation:${current.id}` } })).status).toBe("FAILED");
  await service.revoke(admin.id, current.id);
  await worker.retryFailed(100, new Date(Date.now() + 60000));
  expect(send).toHaveBeenCalledTimes(1);
  expect((await prisma.notification.findUniqueOrThrow({ where: { idempotencyKey: `staff-invitation:${current.id}` } })).status).toBe("CANCELLED");
});
