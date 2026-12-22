import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { getSession } from "../../../../lib/auth";
import { ChangePasswordForm } from "../../../../features/staff/account-forms";

export default async function ChangePasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!await getSession()) redirect(`/${locale}/sign-in`);
  const t = await getTranslations("staff");
  return <section className="auth-page"><div className="auth-card"><h1>{t("changePassword")}</h1><p>{t("changeDescription")}</p><ChangePasswordForm locale={locale} /></div></section>;
}
