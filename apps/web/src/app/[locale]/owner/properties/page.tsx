import { Link } from "../../../../i18n/navigation";
import { getOwnerProperties } from "../../../../features/properties/owner-properties";
import { OwnerPropertyActions } from "../../../../features/properties/owner-property-actions";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

type OwnerProperty = {
  id: string;
  title: string;
  status: string;
  city?: { name: string };
  publicLocationLabel?: string;
  offerings?: Array<{
    mode: string;
    currency: string;
    basePrice: number | string;
  }>;
};

export default async function OwnerPropertiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "portal.ownerListings",
  });
  const statusT = await getTranslations({
    locale,
    namespace: "portal.statuses",
  });
  const properties = await getOwnerProperties<OwnerProperty>();
  return (
    <div className="portal-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t("eyebrow")}</p>
          <h2>{t("title")}</h2>
        </div>
        <Link className="button primary" href="/owner/properties/new">
          {t("listPlace")}
        </Link>
      </div>
      {properties.length === 0 ? (
        <p className="form-help">{t("empty")}</p>
      ) : (
        <div className="property-grid owner-property-grid">
          {properties.map((property) => (
            <article
              className="portal-card property-card owner-property-card"
              key={property.id}
            >
              <div
                className="property-card-media owner-property-card-media"
                aria-hidden="true"
              >
                <span>Betna</span>
              </div>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    {statusT.has(property.status)
                      ? statusT(property.status)
                      : statusT("UNPUBLISHED")}
                  </p>
                  <h2>{property.title}</h2>
                </div>
              </div>
              <p className="form-help">
                {property.city?.name ??
                  property.publicLocationLabel ??
                  t("managedLocation")}
              </p>
              <div className="property-card-meta">
                <strong>
                  {property.offerings?.[0]
                    ? `${property.offerings[0].currency} ${Number(property.offerings[0].basePrice).toLocaleString()}`
                    : t("priceOnRequest")}
                </strong>
                <span>
                  {property.offerings?.[0]?.mode === "LONG_TERM"
                    ? t("longTerm")
                    : t("shortStay")}
                </span>
              </div>
              <OwnerPropertyActions
                propertyId={property.id}
                status={property.status}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
