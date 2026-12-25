import { getTranslations } from "next-intl/server";
import { requireRole } from "../../../lib/auth";
import { Link } from "../../../i18n/navigation";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  await requireRole("ADMIN", locale);
  const t = await getTranslations("portal");
  const staff = await getTranslations("staff");
  return (
    <section className="portal" aria-labelledby="portal-title">
      <p className="eyebrow">Betna</p>
      <h1 id="portal-title">{t("adminTitle")}</h1>
      <p className="lede">{t("adminDescription")}</p>
      <p>
        <Link href="/admin/staff">{staff("title")}</Link>
      </p>
      {children}
    </section>
  );
}
