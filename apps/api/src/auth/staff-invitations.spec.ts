import { beforeEach, describe, expect, it, vi } from "vitest";
import { StaffInvitationsService } from "./staff-invitations.service";
import { AuthService } from "./auth.service";

function store() {
  const admin = { id: "admin", status: "ACTIVE", mustChangePassword: false, roles: [{ role: { name: "ADMIN" } }] };
  const invite = { id: "invite", email: "staff@example.test", role: "VERIFIER", territoryIds: ["territory"], locale: "en", invitedBy: "admin", expiresAt: new Date(Date.now() + 86400000), acceptedAt: null, revokedAt: null };
  const tx = {
    $executeRaw: vi.fn(),
    user: { findUnique: vi.fn(async () => admin), findFirst: vi.fn(async () => null), create: vi.fn(async ({ data }: any) => ({ id: "staff", ...data })) },
    territory: { count: vi.fn(async () => 1) },
    role: { upsert: vi.fn(async () => ({ id: "role" })) },
    staffInvitation: { findUnique: vi.fn(async () => invite), create: vi.fn(async ({ data }: any) => ({ id: "invite", ...data })), updateMany: vi.fn(async () => ({ count: 1 })) },
    notification: { create: vi.fn() }, auditEvent: { create: vi.fn() },
  };
  const prisma = { ...tx, $transaction: (fn: any) => fn(tx) } as any;
  return { tx, invite, admin, service: new StaffInvitationsService(prisma) };
}

describe("staff invitations", () => {
  it("returns bounded pages with a continuation cursor and no extra row", async () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({ id: `invitation-${i}` }));
    const findMany = vi.fn(async () => rows);
    const service = new StaffInvitationsService({ staffInvitation: { findMany } } as any);
    const page = await service.list();
    expect(page).toEqual({ items: rows.slice(0, 100), nextCursor: "invitation-99" });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 101, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }));
    findMany.mockResolvedValue([]);
    expect(await service.list()).toEqual({ items: [], nextCursor: null });
  });
  it("rejects malformed and missing pagination cursors", async () => {
    const service = new StaffInvitationsService({ staffInvitation: { findUnique: async () => null, findMany: async () => [] } } as any);
    await expect(Promise.resolve().then(() => service.list("bad-cursor"))).rejects.toMatchObject({ status: 400 });
    await expect(Promise.resolve().then(() => service.list("00000000-0000-4000-8000-000000000001"))).rejects.toMatchObject({ status: 400 });
  });
  beforeEach(() => { vi.stubEnv("PUBLIC_WEB_URL", "https://betna.example.test"); });
  const input = { email: " Staff@Example.test ", role: "VERIFIER" as const, territoryIds: ["territory"], locale: "en" as const };
  it("queues an expiring invitation atomically with only its hash in the invitation record", async () => {
    const { service, tx } = store();
    const result = await service.invite("admin", input);
    const data = (tx.staffInvitation.create.mock.calls[0] as any)[0].data;
    const queued = (tx.notification.create.mock.calls[0] as any)[0].data;
    expect(data).toMatchObject({ email: "staff@example.test", role: "VERIFIER", territoryIds: ["territory"] });
    expect(data.expiresAt.getTime() - Date.now()).toBeGreaterThan(86390000);
    expect(data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(queued.body).toMatch(/https:\/\/betna.example.test\/en\/sign-in\/invitation#token=[\w-]{43}/);
    expect(queued.status).toBe("QUEUED");
    expect(JSON.stringify(result)).not.toContain(data.tokenHash);
    expect(result).not.toHaveProperty("token");
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });
  it("rejects owners, suspended admins, and admins awaiting password change", async () => {
    for (const patch of [{ roles: [{ role: { name: "OWNER" } }] }, { status: "SUSPENDED" }, { mustChangePassword: true }]) {
      const { service, tx, admin } = store(); Object.assign(admin, patch);
      await expect(service.invite("admin", input)).rejects.toMatchObject({ status: 403 });
      expect(tx.staffInvitation.create).not.toHaveBeenCalled();
    }
  });
  it("requires known territories for verifiers and rejects unsupported roles/admin territory scope", async () => {
    const { service, tx } = store();
    await expect(service.invite("admin", { ...input, territoryIds: [] })).rejects.toThrow();
    await expect(service.invite("admin", { ...input, role: "OWNER" } as any)).rejects.toThrow();
    await expect(service.invite("admin", { ...input, role: "ADMIN" })).rejects.toThrow();
    tx.territory.count.mockResolvedValue(0);
    await expect(service.invite("admin", input)).rejects.toThrow();
    expect(tx.staffInvitation.create).not.toHaveBeenCalled();
  });
  it("does not invite/promote an existing account", async () => {
    const { service, tx } = store(); tx.user.findFirst.mockResolvedValue({ id: "owner" } as never);
    await expect(service.invite("admin", input)).rejects.toMatchObject({ status: 409 });
    expect(tx.staffInvitation.create).not.toHaveBeenCalled();
  });
  it("accepts a valid invitation with its persisted scope, verifies email, and stores a password hash", async () => {
    const { service, tx } = store();
    expect(await service.accept({ token: "a".repeat(43), password: "Test-only-staff-password", firstName: "Staff", lastName: "Member" })).toEqual({ success: true });
    const data = (tx.user.create.mock.calls[0] as any)[0].data;
    expect(data).toMatchObject({ email: "staff@example.test", emailVerified: true, status: "ACTIVE", mustChangePassword: false, territoryAssignments: { create: [{ territoryId: "territory" }] } });
    expect(await AuthService.verifyPassword("Test-only-staff-password", data.passwordHash)).toBe(true);
    expect((tx.staffInvitation.updateMany.mock.calls[0] as any)[0].where).toMatchObject({ acceptedAt: null, revokedAt: null, expiresAt: { gt: expect.any(Date) } });
  });
  it("rejects expired, accepted and revoked invitations without creating users", async () => {
    for (const patch of [{ expiresAt: new Date(0) }, { acceptedAt: new Date() }, { revokedAt: new Date() }]) {
      const { service, tx, invite } = store(); Object.assign(invite, patch);
      await expect(service.accept({ token: "a".repeat(43), password: "Test-only-staff-password", firstName: "Staff", lastName: "Member" })).rejects.toThrow();
      expect(tx.user.create).not.toHaveBeenCalled();
    }
  });
  it("rejects a concurrent loser or a no-longer-authorized inviter", async () => {
    const { service, tx } = store(); tx.staffInvitation.updateMany.mockResolvedValue({ count: 0 });
    const input = { token: "a".repeat(43), password: "Test-only-staff-password", firstName: "Staff", lastName: "Member" };
    await expect(service.accept(input)).rejects.toThrow();
    expect(tx.user.create).not.toHaveBeenCalled();
    const other = store(); other.admin.status = "SUSPENDED";
    await expect(other.service.accept(input)).rejects.toThrow();
    expect(other.tx.user.create).not.toHaveBeenCalled();
  });
  it("revokes only pending invitations and records the actor", async () => {
    const { service, tx } = store();
    await service.revoke("admin", "invite");
    expect(tx.staffInvitation.updateMany).toHaveBeenCalledWith({ where: { id: "invite", acceptedAt: null, revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    expect(tx.auditEvent.create).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: "admin", action: "STAFF_INVITATION_REVOKED" }) });
  });
});
