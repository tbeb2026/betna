import "reflect-metadata";
import { Module, type INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApiApp } from "../src/main";
import { AuthService } from "../src/auth/auth.service";
import { AuthSessionGuard, RolesGuard } from "../src/auth/guards";
import { StaffInvitationsService } from "../src/auth/staff-invitations.service";
import { AcceptStaffInvitationDto, StaffInvitationAcceptanceController, StaffInvitationDto, StaffInvitationListDto, StaffInvitationsController } from "../src/auth/staff-invitations.controller";

const invitations = { list: vi.fn(async () => []), invite: vi.fn(async () => ({ id: "invitation" })), accept: vi.fn(async () => ({ success: true })) };
const auth = { validateSession: async (token: string) => ({ userId: "actor", roles: [token === "temporary" ? "ADMIN" : token], mustChangePassword: token === "temporary" }) };
// Vitest/esbuild does not emit TS decorator type metadata; mirror tsc metadata.
Reflect.defineMetadata("design:paramtypes", [StaffInvitationsService], StaffInvitationsController);
Reflect.defineMetadata("design:paramtypes", [StaffInvitationsService], StaffInvitationAcceptanceController);
Reflect.defineMetadata("design:paramtypes", [AuthService], AuthSessionGuard);
Reflect.defineMetadata("design:paramtypes", [Object, StaffInvitationDto], StaffInvitationsController.prototype, "invite");
Reflect.defineMetadata("design:paramtypes", [StaffInvitationListDto], StaffInvitationsController.prototype, "list");
Reflect.defineMetadata("design:paramtypes", [AcceptStaffInvitationDto], StaffInvitationAcceptanceController.prototype, "accept");

@Module({ controllers: [StaffInvitationsController, StaffInvitationAcceptanceController], providers: [AuthSessionGuard, RolesGuard, { provide: AuthService, useValue: auth }, { provide: StaffInvitationsService, useValue: invitations }] })
class StaffTestModule {}

describe("staff HTTP authorization and validation", () => {
  let app: INestApplication;
  let url: string;
  beforeAll(async () => {
    app = await createApiApp(StaffTestModule);
    await app.listen(0, "127.0.0.1");
    url = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  });
  afterAll(async () => { await app?.close(); });
  const request = (path: string, token?: string, body?: unknown) => fetch(`${url}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  it("denies guests, owners, verifiers and temporary-password admins from staff administration", async () => {
    expect((await request("/admin/staff/invitations")).status).toBe(401);
    for (const role of ["OWNER", "VERIFIER", "temporary"]) expect((await request("/admin/staff/invitations", role)).status).toBe(403);
    expect((await request("/admin/staff/invitations", "ADMIN")).status).toBe(200);
  });
  it("validates role and scope fields before invoking the invitation service", async () => {
    for (const body of [{ email: "staff@example.test", role: "OWNER", territoryIds: [] }, { email: "staff@example.test", role: "VERIFIER", territoryIds: ["not-a-uuid"] }]) {
      expect((await request("/admin/staff/invitations", "ADMIN", body)).status).toBe(400);
    }
    expect(invitations.invite).not.toHaveBeenCalled();
    expect((await request("/admin/staff/invitations", "ADMIN", { email: "staff@example.test", role: "ADMIN", territoryIds: [] })).status).toBe(201);
    expect(invitations.invite).toHaveBeenCalledWith("actor", expect.objectContaining({ role: "ADMIN" }));
  });
  it("validates pagination input and passes a valid cursor to the service", async () => {
    for (const suffix of ["?cursor=bad", "?cursor=", "?cursor=x&cursor=y", "?offset=1"]) {
      expect((await request(`/admin/staff/invitations${suffix}`, "ADMIN")).status).toBe(400);
    }
    const cursor = "00000000-0000-4000-8000-000000000001";
    expect((await request(`/admin/staff/invitations?cursor=${cursor}`, "ADMIN")).status).toBe(200);
    expect(invitations.list).toHaveBeenLastCalledWith(cursor);
    expect((await request(`/admin/staff/invitations?cursor=${cursor}`, "OWNER")).status).toBe(403);
  });
  it("acceptance never accepts role or permission fields from a recipient", async () => {
    const body = { token: "a".repeat(43), firstName: "Test", lastName: "Staff", password: "Test-password-only-123" };
    expect((await request("/auth/staff/accept-invitation", undefined, { ...body, role: "ADMIN" })).status).toBe(400);
    expect(invitations.accept).not.toHaveBeenCalled();
    expect((await request("/auth/staff/accept-invitation", undefined, body)).status).toBe(201);
  });
});
