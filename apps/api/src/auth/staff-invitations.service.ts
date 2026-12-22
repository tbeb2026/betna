import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuthService } from "./auth.service";

type InviteInput = { email: string; role: "ADMIN" | "VERIFIER"; territoryIds: string[]; locale?: "en" | "ti" };
type AcceptInput = { token: string; password: string; firstName: string; lastName: string };
const publicFields = { id: true, email: true, role: true, territoryIds: true, locale: true, expiresAt: true, acceptedAt: true, revokedAt: true, createdAt: true } as const;

@Injectable()
export class StaffInvitationsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(cursor?: string) {
    let where: Prisma.StaffInvitationWhereInput = {};
    if (cursor !== undefined) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cursor)) throw new BadRequestException("Invalid invitation cursor");
      const anchor = await this.prisma.staffInvitation.findUnique({ where: { id: cursor }, select: { id: true, createdAt: true } });
      if (!anchor) throw new BadRequestException("Unknown invitation cursor");
      where = { OR: [{ createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } }] };
    }
    const rows = await this.prisma.staffInvitation.findMany({ where, select: publicFields, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 101 });
    return { items: rows.slice(0, 100), nextCursor: rows.length > 100 ? rows[99].id : null };
  }

  territories() {
    return this.prisma.territory.findMany({ select: { id: true, name: true, country: { select: { name: true } } }, orderBy: { name: "asc" } });
  }

  async invite(actorId: string, input: InviteInput) {
    const email = input.email.trim().toLowerCase();
    if (email.length > 320 || !/^\S+@\S+\.\S+$/.test(email)) throw new BadRequestException("A valid email is required");
    const territoryIds = [...new Set(input.territoryIds)];
    this.validateScope(input.role, territoryIds);
    const locale = input.locale === "ti" ? "ti" : "en";
    const origin = this.webOrigin();
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return this.prisma.$transaction(async (tx) => {
      await this.assertAdmin(tx, actorId);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${email}))`;
      await this.assertNewEmail(tx, email);
      await this.assertTerritories(tx, territoryIds);
      // Re-inviting is the resend path; all older links become invalid.
      await tx.staffInvitation.updateMany({ where: { email, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      const invitation = await tx.staffInvitation.create({ data: { email, role: input.role, territoryIds, locale, tokenHash: this.hash(token), invitedBy: actorId, expiresAt }, select: publicFields });
      const link = `${origin}/${locale}/sign-in/invitation#token=${token}`;
      const content = locale === "ti"
        ? { subject: "ናብ ቤትና ዝተላእከ ዕድመ", body: `ናብ ቤትና ከም ${input.role} ተዓዲምካ። ኣካውንትካ ንምኽፋት፦ ${link}\nእዚ መላግቦ ድሕሪ 24 ሰዓታት ይውዳእ። እዚ ዕድመ እንተዘይተጸበኻዮ ኣይትጠቐመሉ።` }
        : { subject: "Your Betna staff invitation", body: `You have been invited to Betna as ${input.role}. Set up your account: ${link}\nThis link expires in 24 hours. If you did not expect this invitation, ignore it.` };
      // Persist delivery in the SAME transaction. The existing retry worker sends it.
      // The queued email contains the link; never include it in API responses/logs.
      await tx.notification.create({ data: { idempotencyKey: `staff-invitation:${invitation.id}`, event: "STAFF_INVITED", channel: "EMAIL", status: "QUEUED", recipientEmail: email, recipientLocale: locale, ...content } });
      await tx.auditEvent.create({ data: { actorId, action: "STAFF_INVITED", entityType: "StaffInvitation", entityId: invitation.id, metadata: { role: input.role, territoryIds } } });
      // Explicit projection also prevents accidental exposure by test/adaptor stores.
      return { id: invitation.id, email, role: input.role, territoryIds, expiresAt };
    });
  }

  async revoke(actorId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertAdmin(tx, actorId);
      const result = await tx.staffInvitation.updateMany({ where: { id, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      if (result.count !== 1) throw new ConflictException("Invitation is no longer pending");
      await tx.auditEvent.create({ data: { actorId, action: "STAFF_INVITATION_REVOKED", entityType: "StaffInvitation", entityId: id } });
      return { success: true };
    });
  }

  async accept(input: AcceptInput) {
    if (!/^[\w-]{43}$/.test(input.token) || input.password.trim().length < 12 || input.password.length > 200 || !input.firstName.trim() || !input.lastName.trim() || input.firstName.length > 100 || input.lastName.length > 100) {
      throw new BadRequestException("Valid invitation, name, and a password of 12–200 characters are required");
    }
    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.staffInvitation.findUnique({ where: { tokenHash: this.hash(input.token) } });
      const now = new Date();
      if (!invitation || invitation.acceptedAt || invitation.revokedAt || invitation.expiresAt <= now) throw new BadRequestException("Invitation is invalid or expired");
      await this.assertAdmin(tx, invitation.invitedBy);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${invitation.email}))`;
      await this.assertNewEmail(tx, invitation.email);
      const territoryIds = Array.isArray(invitation.territoryIds) ? invitation.territoryIds.filter((id): id is string => typeof id === "string") : [];
      this.validateScope(invitation.role, territoryIds);
      await this.assertTerritories(tx, territoryIds);
      const claimed = await tx.staffInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { acceptedAt: new Date() } });
      if (claimed.count !== 1) throw new BadRequestException("Invitation is invalid or expired");
      const passwordHash = await AuthService.hashPassword(input.password);
      const role = await tx.role.upsert({ where: { name: invitation.role }, create: { name: invitation.role }, update: {} });
      const user = await tx.user.create({ data: {
        email: invitation.email, passwordHash, firstName: input.firstName.trim(), lastName: input.lastName.trim(),
        emailVerified: true, status: "ACTIVE", mustChangePassword: false, preferredLocale: invitation.locale,
        roles: { create: { roleId: role.id } }, territoryAssignments: { create: territoryIds.map((territoryId) => ({ territoryId })) },
      } });
      await tx.auditEvent.create({ data: { actorId: user.id, action: "STAFF_INVITATION_ACCEPTED", entityType: "StaffInvitation", entityId: invitation.id, metadata: { role: invitation.role } } });
      return { success: true };
    });
  }

  private validateScope(role: string, ids: string[]) {
    if (!["ADMIN", "VERIFIER"].includes(role) || (role === "VERIFIER" && !ids.length) || (role === "ADMIN" && ids.length) || ids.length > 100) {
      throw new BadRequestException("Choose Admin with no territory limits, or Verifier with assigned territories");
    }
  }
  private async assertTerritories(tx: Prisma.TransactionClient, ids: string[]) {
    if (ids.length && await tx.territory.count({ where: { id: { in: ids } } }) !== ids.length) throw new BadRequestException("Unknown territory");
  }
  private async assertNewEmail(tx: Prisma.TransactionClient, email: string) {
    if (await tx.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } })) throw new ConflictException("An account already uses this email; invitations cannot change existing access");
  }
  private async assertAdmin(tx: Prisma.TransactionClient, id: string) {
    const user = await tx.user.findUnique({ where: { id }, include: { roles: { include: { role: true } } } });
    if (!user || user.status !== "ACTIVE" || user.mustChangePassword || !user.roles.some((r) => r.role.name === "ADMIN")) throw new ForbiddenException("An active administrator is required");
  }
  private hash(token: string) { return createHash("sha256").update(token).digest("hex"); }
  private webOrigin() {
    const url = new URL(process.env.PUBLIC_WEB_URL ?? "");
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/" || (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
      throw new BadRequestException("PUBLIC_WEB_URL must be the trusted HTTPS app origin");
    }
    return url.origin;
  }
}
