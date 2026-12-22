"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { signOut } from "../../app/[locale]/sign-in/actions";

export function SignOutButton({ locale }: { locale: string }) {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(signOut, {});
  return <form action={action}>
    <input type="hidden" name="locale" value={locale} />
    <button type="submit" className="button secondary" disabled={pending}>{t("signOut")}</button>
    {state.message ? <p role="alert">{state.message}</p> : null}
  </form>;
}
