import { getTranslations } from "next-intl/server";
import { Link } from "../../../i18n/navigation";
import { getAdminReviewQueue } from "../../../features/verification/verification-data";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "portal.admin" });
  const categoryT = await getTranslations({
    locale,
    namespace: "portal.categories",
  });
  const queueResult = await getAdminReviewQueue();
  const queue = queueResult.inspections;
  return (
    <div className="portal-card admin-overview-card">
      <p className="eyebrow">{t("verificationEyebrow")}</p>
      <h2>{t("reviewQueueTitle")}</h2>
      <p className="form-help">{t("reviewQueueDescription")}</p>
      {queueResult.unavailable ? (
        <p className="form-error">{t("verificationUnavailable")}</p>
      ) : queue.length ? (
        <div className="property-grid admin-queue-grid">
          {queue.map((inspection) => (
            <article
              className="portal-card property-card admin-queue-card"
              key={inspection.id}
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
                    {inspection.status === "DRAFT"
                      ? t("awaitingAssignment")
                      : t("readyForReview")}
                  </p>
                  <h2>{inspection.property?.title ?? inspection.id}</h2>
                </div>
              </div>
              <p className="form-help">
                {inspection.property?.category &&
                categoryT.has(inspection.property.category.toLowerCase())
                  ? categoryT(inspection.property.category.toLowerCase())
                  : t("verificationEyebrow")}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">{t("emptyVerification")}</p>
      )}
      <div className="actions admin-overview-actions">
        <Link className="button primary" href="/admin/verification">
          {t("openVerificationQueue")}
        </Link>
      </div>
    </div>
  );
}
