import { getTranslations } from "next-intl/server";
import { Link } from "../../i18n/navigation";
import { getPublicProperties } from "../../features/search/data";
import { PropertyCard } from "../../features/search/property-card";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("home");
  const feedback = await getTranslations("discoveryFeedback");
  const properties = await getPublicProperties({ locale, limit: "6" }).catch(
    () => null,
  );
  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 id="home-title">{t("title")}</h1>
        <p className="lede">{t("description")}</p>
        <div className="actions">
          <Link className="button primary" href="/search">
            {t("searchCta")}
          </Link>
          <Link className="button secondary" href="/owner">
            {t("ownerCta")}
          </Link>
        </div>
      </section>
      <section className="home-featured" aria-label={t("searchCta")}>
        <h2>{t("searchCta")}</h2>
        {properties === null ? (
          <p role="status">{feedback("description")}</p>
        ) : properties.length ? (
          <div className="property-grid">
            {properties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <p>{feedback("empty")}</p>
        )}
        <Link className="button secondary" href="/search">
          {t("searchCta")}
        </Link>
      </section>
    </>
  );
}
