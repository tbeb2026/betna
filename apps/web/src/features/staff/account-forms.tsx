"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "../../i18n/navigation";
import { acceptInvitation, changePassword } from "./actions";

export function ChangePasswordForm({ locale }: { locale: string }) {
  const t = useTranslations("staff");
  const [state, action, pending] = useActionState(changePassword, {});
  return <form className="auth-form" action={action}>
    <input type="hidden" name="locale" value={locale} />
    <label>{t("currentPassword")}<input type="password" name="currentPassword" autoComplete="current-password" required maxLength={200} readOnly={pending} /></label>
    <label>{t("newPassword")}<input type="password" name="newPassword" autoComplete="new-password" required minLength={12} maxLength={200} readOnly={pending} /></label>
    <label>{t("confirmPassword")}<input type="password" name="confirmPassword" autoComplete="new-password" required minLength={12} maxLength={200} readOnly={pending} /></label>
    <p className="form-help">{t("passwordHelp")}</p>
    <button className="button primary" disabled={pending}>{pending ? t("working") : t("changePassword")}</button>
    {state.message ? <p role="alert">{state.message}</p> : null}
  </form>;
}

export function AcceptInvitationForm({ locale }: { locale: string }) {
  const t = useTranslations("staff");
  const auth = useTranslations("auth");
  const [token, setToken] = useState<string | null>(null);
  const [state, action, pending] = useActionState(acceptInvitation, {});
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    setToken(/^[\w-]{43}$/.test(value) ? value : "");
    // Do not keep the invitation in navigation history or pass it to the server URL.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  if (state.success) return <><p role="status">{state.message}</p><Link href="/sign-in">{t("continueSignIn")}</Link></>;
  if (token === null) return <p role="status">{t("working")}</p>;
  if (!token) return <p role="alert">{t("missingLink")}</p>;
  return <form className="auth-form" action={action}>
    <input type="hidden" name="locale" value={locale} /><input type="hidden" name="token" value={token} />
    <label>{auth("firstNameLabel")}<input name="firstName" autoComplete="given-name" required maxLength={100} readOnly={pending} /></label>
    <label>{auth("lastNameLabel")}<input name="lastName" autoComplete="family-name" required maxLength={100} readOnly={pending} /></label>
    <label>{t("newPassword")}<input type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={200} readOnly={pending} /></label>
    <label>{t("confirmPassword")}<input type="password" name="confirmPassword" autoComplete="new-password" required minLength={12} maxLength={200} readOnly={pending} /></label>
    <p className="form-help">{t("passwordHelp")}</p>
    <button className="button primary" disabled={pending}>{pending ? t("working") : t("activate")}</button>
    {state.message ? <p role="alert">{state.message}</p> : null}
  </form>;
}
