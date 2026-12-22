import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requireRole } from "../../../../lib/auth";
import { createApiClient } from "../../../../lib/api-client";
import { InvitationForm, RevokeInvitationForm, type StaffTerritory } from "../../../../features/staff/invitation-form";

type Invitation = { id: string; email: string; role: string; expiresAt: string; acceptedAt?: string; revokedAt?: string; territoryIds: string[] };

export default async function StaffPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ cursor?: string }> }) {
  const { locale } = await params;
  const { cursor } = await searchParams;
  const session = await requireRole("ADMIN", locale);
  const t = await getTranslations("staff");
  const api = createApiClient({ token: session.token });
  const [page, territories] = await Promise.all([api.get<{ items: Invitation[]; nextCursor: string | null }>(`/admin/staff/invitations${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`), api.get<StaffTerritory[]>("/admin/staff/territories")]);
  const invitations = page.items;
  return <div className="portal-card"><h2>{t("title")}</h2><p>{t("description")}</p>
    <InvitationForm locale={locale} territories={territories} />
    <h3>{t("recentInvitations")}</h3><p className="form-help">{t("resendHelp")}</p>
    {!invitations.length ? <p>{t("empty")}</p> : invitations.map((invitation) => {
      const status = invitation.acceptedAt ? "accepted" : invitation.revokedAt ? "revoked" : new Date(invitation.expiresAt) <= new Date() ? "expired" : "pending";
      return <article className="property-list-item" key={invitation.id}><div><h4>{invitation.email}</h4>
        <p>{t(invitation.role === "ADMIN" ? "admin" : "verifier")} · {t(status)}</p>
        {invitation.territoryIds.length ? <p>{invitation.territoryIds.map((id) => territories.find((territory) => territory.id === id)?.name ?? id).join(", ")}</p> : null}
      </div>{status === "pending" ? <RevokeInvitationForm id={invitation.id} locale={locale} /> : null}</article>;
    })}
    <nav aria-label={t("invitationPages")} className="portal-actions">
      {cursor ? <Link href={`/${locale}/admin/staff`}>{t("newestInvitations")}</Link> : null}
      {page.nextCursor ? <Link href={`/${locale}/admin/staff?cursor=${encodeURIComponent(page.nextCursor)}`}>{t("olderInvitations")}</Link> : null}
    </nav>
  </div>;
}
