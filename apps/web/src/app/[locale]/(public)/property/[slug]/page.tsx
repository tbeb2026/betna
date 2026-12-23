import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicProperty } from "../../../../../features/search/data";
import { Link } from "../../../../../i18n/navigation";
import { PropertyRentalPanel } from "../../../../../features/search/property-rental-panel";
import { jsonLd, siteUrl } from "../../../../../features/search/seo";
import { ContactButtons } from "../../../../../features/inquiries/contact-buttons";
import { getTranslations } from "next-intl/server";

function canonical(locale: string, slug: string) {
  return `${siteUrl}/${locale}/property/${encodeURIComponent(slug)}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "errors" });
  const property = await getPublicProperty(slug, locale);
  if (!property) return { title: `${t("notFound")} | Betna` };
  const resolvedLocale = property.locale ?? "en";
  const languages = Object.fromEntries(
    (property.availableLocales ?? ["en"]).map((item) => [
      item,
      canonical(item, slug),
    ]),
  );
  return {
    title: `${property.title} | Betna`,
    description: property.description,
    alternates: { canonical: canonical(resolvedLocale, slug), languages },
    openGraph: {
      title: property.title,
      description: property.description,
      url: canonical(resolvedLocale, slug),
      type: "website",
    },
  };
}

export default async function PropertyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "publicProperty" });
  const property = await getPublicProperty(slug, locale);
  if (!property) notFound();
  const categoryKey = property.category.toLowerCase();
  const category = t.has(`categories.${categoryKey}`)
    ? t(`categories.${categoryKey}`)
    : t("verifiedPlace");
  const badgeKey = String(
    property.verification?.badge ?? "VERIFIED_BY_BETNA",
  ).toUpperCase();
  const badge = t.has(`badges.${badgeKey}`)
    ? t(`badges.${badgeKey}`)
    : t("verifiedByBetna");
  return (
    <article className="property-detail">
      {jsonLd({
        "@context": "https://schema.org",
        "@type": "LodgingBusiness",
        name: property.title,
        description: property.description,
        url: canonical(property.locale ?? "en", slug),
        address: {
          "@type": "PostalAddress",
          addressLocality: property.location.city,
          addressCountry: property.location.country,
        },
      })}
      <Link href="/search" className="back-link">
        ← {t("backToDiscovery")}
      </Link>
      <p className="eyebrow">{category}</p>
      <h1>{property.title}</h1>
      <p className="property-location">
        {property.location.label} · {property.location.city}
      </p>
      <div
        className="map-summary"
        data-latitude={property.location.latitude}
        data-longitude={property.location.longitude}
      >
        {t("approximateLocation", { label: property.location.label })}
      </div>
      <p className="property-description">{property.description}</p>
      <div className="property-grid">
        {property.media
          .filter((media) => media.url)
          .map((media) => (
            <img
              className="property-detail-media"
              key={media.id}
              src={media.url}
              alt={property.title}
              loading="lazy"
            />
          ))}
      </div>
      <section aria-labelledby="property-verification">
        <h2 id="property-verification">{t("verification")}</h2>
        <p>
          {badge}. {t("protectedAddress")}
        </p>
      </section>
      <ContactButtons
        propertyId={property.id}
        propertyTitle={property.title}
        betnaPhone={process.env.NEXT_PUBLIC_BETNA_WHATSAPP ?? ""}
        betnaEmail={process.env.BETNA_INQUIRY_EMAIL}
      />
      <PropertyRentalPanel property={property} />
    </article>
  );
}
