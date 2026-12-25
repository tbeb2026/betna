"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { inviteStaff, revokeInvitation } from "./actions";
import { Select } from "../../components/ui/select";

export type StaffTerritory = { id: string; name: string; country: { name: string } };

export function InvitationForm({ locale, territories }: { locale: string; territories: StaffTerritory[] }) {
  const t = useTranslations("staff");
  const [role, setRole] = useState("VERIFIER");
  const [selected, setSelected] = useState<string[]>([]);
  const [state, action, pending] = useActionState(inviteStaff, {});
  return <form className="auth-form" action={action}>
    <input type="hidden" name="locale" value={locale} />
    <label>{t("email")}<input type="email" name="email" autoComplete="email" required maxLength={320} readOnly={pending} /></label>
    <label>{t("role")}<Select name="role" value={role} onChange={setRole} ariaLabel={t("role")} disabled={pending} options={[{ value: "VERIFIER", label: t("verifier") }, { value: "ADMIN", label: t("admin") }]} /></label>
    {role === "VERIFIER" ? <fieldset disabled={pending}><legend>{t("territories")}</legend>
      {territories.map((territory) => <label className="check-label" key={territory.id}><input type="checkbox" name="territoryIds" value={territory.id} checked={selected.includes(territory.id)} onChange={(event) => setSelected(event.target.checked ? [...selected, territory.id] : selected.filter((id) => id !== territory.id))} />{territory.name} — {territory.country.name}</label>)}
      <p className="form-help">{territories.length ? t("verifierHelp") : t("noTerritories")}</p>
    </fieldset> : <p className="form-help">{t("adminWarning")}</p>}
    <button className="button primary" disabled={pending || (role === "VERIFIER" && !selected.length)}>{pending ? t("working") : t("sendInvitation")}</button>
    {state.message ? <p role={state.success ? "status" : "alert"}>{state.message}</p> : null}
  </form>;
}

export function RevokeInvitationForm({ id, locale }: { id: string; locale: string }) {
  const t = useTranslations("staff");
  const [state, action, pending] = useActionState(revokeInvitation, {});
  return <form action={action}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="locale" value={locale} />
    <button className="button secondary" disabled={pending}>{pending ? t("working") : t("revoke")}</button>
    {state.message ? <p role="alert">{state.message}</p> : null}
  </form>;
}
