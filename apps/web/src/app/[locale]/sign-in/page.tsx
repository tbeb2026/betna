import { getTranslations } from "next-intl/server";
import { AuthForm } from "./auth-form";
import { Link } from "../../../i18n/navigation";

export default async function SignInPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ passwordChanged?: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("auth");
  const home = await getTranslations("home");
  const staff = await getTranslations("staff");
  const changed = (await searchParams).passwordChanged === "1";
  return (
    <section className="auth-page" aria-labelledby="sign-in-title">
      <div className="auth-card">
        <p className="eyebrow">Betna</p>
        <h1 id="sign-in-title">{t("title")}</h1>
        <p className="lede">{t("description")}</p>
        {changed ? <p role="status">{staff("passwordChanged")}</p> : null}
        <p><Link href="/search">{home("searchCta")}</Link></p>
        <AuthForm locale={locale} labels={{ emailLabel: t("emailLabel"), passwordLabel: t("passwordLabel"), submit: t("submit"), working: t("working"), otpTitle: t("otpTitle"), phoneLabel: t("phoneLabel"), otpCodeLabel: t("otpCodeLabel"), requestOtp: t("requestOtp"), verifyOtp: t("verifyOtp") }} />
        <p className="form-help"><Link href="/sign-in/onboarding">{t("onboardingTitle")}</Link></p>
      </div>
    </section>
  );
}
