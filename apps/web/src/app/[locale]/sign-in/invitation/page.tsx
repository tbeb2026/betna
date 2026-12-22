import { getTranslations } from "next-intl/server";
import { AcceptInvitationForm } from "../../../../features/staff/account-forms";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function InvitationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("staff");
  return <section className="auth-page"><div className="auth-card"><h1>{t("activate")}</h1><p>{t("acceptDescription")}</p><AcceptInvitationForm locale={locale} /></div></section>;
}
