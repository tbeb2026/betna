import { describe, expect, it, vi } from "vitest";
import { bootstrapAdmin } from "./bootstrap-admin";
import { AuthService } from "./auth.service";
import { AuthSessionGuard, AllowPasswordChange } from "./guards";
import { SessionService } from "./session.service";

function bootstrapStore(existingAdmin = false, existingEmail = false, completed = false) {
  const created: any[] = [];
  const tx = {
    $executeRaw: vi.fn(),
    adminBootstrap: { findUnique: vi.fn(async () => completed ? { id: "initial-admin" } : null), create: vi.fn() },
    user: {
      count: vi.fn(async () => existingAdmin ? 1 : 0),
      findFirst: vi.fn(async () => existingEmail ? { id: "existing" } : null),
      create: vi.fn(async ({ data }: any) => { created.push(data); return { id: "admin-1", ...data }; }),
    },
    role: { upsert: vi.fn(async () => ({ id: "role-admin" })) },
    auditEvent: { create: vi.fn() },
  };
  return { tx, created, prisma: { $transaction: (fn: any) => fn(tx) } as any };
}

const secrets = { BOOTSTRAP_ADMIN_EMAIL: " Admin@Example.test ", BOOTSTRAP_ADMIN_PASSWORD: "Test-only-long-passphrase-42" };

describe("first administrator", () => {
  it("creates a verified admin with a hashed temporary password and a durable one-time marker", async () => {
    const { prisma, tx, created } = bootstrapStore();
    expect(await bootstrapAdmin(prisma, secrets)).toBe("created");
    expect(created[0]).toMatchObject({ email: "admin@example.test", emailVerified: true, mustChangePassword: true, roles: { create: { roleId: "role-admin" } } });
    expect(created[0].passwordHash).not.toBe(secrets.BOOTSTRAP_ADMIN_PASSWORD);
    expect(await AuthService.verifyPassword(secrets.BOOTSTRAP_ADMIN_PASSWORD, created[0].passwordHash)).toBe(true);
    expect(tx.adminBootstrap.create).toHaveBeenCalledWith({ data: { id: "initial-admin", adminId: "admin-1" } });
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });
  it.each([[true, false], [false, true]])("never creates or resets an admin when existing=%s completed=%s", async (existing, completed) => {
    const { prisma, created } = bootstrapStore(existing, false, completed);
    expect(await bootstrapAdmin(prisma, secrets)).toBe("skipped");
    expect(created).toHaveLength(0);
  });
  it("refuses to promote an existing email account", async () => {
    const { prisma, created } = bootstrapStore(false, true);
    await expect(bootstrapAdmin(prisma, secrets)).rejects.toThrow(/already/i);
    expect(created).toHaveLength(0);
  });
  it.each([{}, { ...secrets, BOOTSTRAP_ADMIN_PASSWORD: "short" }, { ...secrets, BOOTSTRAP_ADMIN_EMAIL: "invalid" }])("fails closed for missing/invalid credentials", async (env) => {
    const { prisma, created } = bootstrapStore();
    await expect(bootstrapAdmin(prisma, env)).rejects.toThrow();
    expect(created).toHaveLength(0);
  });
});

describe("mandatory password change", () => {
  const session = { id: "session", userId: "admin-1", roles: ["ADMIN"], territoryIds: [], mustChangePassword: true };
  function context(handler: object) {
    const request = { headers: { authorization: "Bearer temporary-session" } };
    return { getHandler: () => handler, getClass: () => class Controller {}, switchToHttp: () => ({ getRequest: () => request }) } as any;
  }
  it("blocks protected API actions until the password is changed", async () => {
    const guard = new AuthSessionGuard({ validateSession: async () => session } as any);
    await expect(guard.canActivate(context(() => {}))).rejects.toMatchObject({ status: 403 });
  });
  it("permits only explicitly marked password-change/session endpoints", async () => {
    const handler = () => {};
    AllowPasswordChange()(handler);
    const guard = new AuthSessionGuard({ validateSession: async () => session } as any);
    expect(await guard.canActivate(context(handler))).toBe(true);
  });
  it("replaces the temporary password and revokes all existing sessions atomically", async () => {
    const passwordHash = await AuthService.hashPassword(secrets.BOOTSTRAP_ADMIN_PASSWORD);
    const tx = {
      user: { findUnique: vi.fn(async () => ({ id: "admin-1", status: "ACTIVE", passwordHash })), updateMany: vi.fn(async () => ({ count: 1 })) },
      authSession: { updateMany: vi.fn() }, auditEvent: { create: vi.fn() },
    };
    const auth = new AuthService({ $transaction: (fn: any) => fn(tx) } as any);
    await auth.changePassword("admin-1", secrets.BOOTSTRAP_ADMIN_PASSWORD, "New-test-only-password-43");
    const updated = tx.user.updateMany.mock.calls[0] as any;
    expect(updated[0].data.mustChangePassword).toBe(false);
    expect(await AuthService.verifyPassword("New-test-only-password-43", updated[0].data.passwordHash)).toBe(true);
    expect(tx.authSession.updateMany).toHaveBeenCalledWith({ where: { userId: "admin-1", revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    await expect(auth.changePassword("admin-1", "wrong-password", "New-test-only-password-43")).rejects.toThrow();
    await expect(auth.changePassword("admin-1", secrets.BOOTSTRAP_ADMIN_PASSWORD, secrets.BOOTSTRAP_ADMIN_PASSWORD)).rejects.toThrow();
    expect(tx.user.updateMany).toHaveBeenCalledTimes(1);
  });

  it("rejects a login using the retired password even when its session is created after password rotation", async () => {
    const user = { id: "admin", status: "ACTIVE", emailVerified: true, mustChangePassword: true, passwordVersion: 0,
      passwordHash: await AuthService.hashPassword(secrets.BOOTSTRAP_ADMIN_PASSWORD), roles: [{ role: { name: "ADMIN" } }], territoryAssignments: [] };
    let stored: any;
    const prisma: any = {
      user: {
        findUnique: async () => structuredClone(user),
        updateMany: async ({ data }: any) => { Object.assign(user, { ...data, passwordVersion: user.passwordVersion + (data.passwordVersion?.increment ?? 0) }); return { count: 1 }; },
      },
      authSession: {
        create: async ({ data }: any) => { stored = data; },
        findUnique: async () => stored ? { ...stored, user: structuredClone(user) } : null,
        updateMany: async () => { if (stored) stored.revokedAt = new Date(); return { count: stored ? 1 : 0 }; },
        update: async ({ data }: any) => { Object.assign(stored, data); },
      },
      auditEvent: { create: async () => ({}) },
      $transaction: (fn: any) => fn(prisma),
    };
    const sessions = new SessionService(prisma);
    let resume!: () => void;
    let reached!: () => void;
    const paused = new Promise<void>((resolve) => { reached = resolve; });
    const gate = new Promise<void>((resolve) => { resume = resolve; });
    const originalCreate = sessions.create.bind(sessions);
    vi.spyOn(sessions, "create").mockImplementation(async (...args) => { reached(); await gate; return originalCreate(...args); });
    const auth = new AuthService(prisma, undefined, sessions);
    const login = auth.signInWithPassword("admin@example.test", secrets.BOOTSTRAP_ADMIN_PASSWORD);
    await paused;
    await auth.changePassword("admin", secrets.BOOTSTRAP_ADMIN_PASSWORD, "Replacement-test-password-43");
    resume();
    const result = await login;
    await expect(sessions.validate(result.session.token)).rejects.toThrow("Session is no longer valid");
  });
});
