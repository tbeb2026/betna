import { AdminReviewQueue } from "../../../../features/verification/admin-review-queue";
import {
  getAdminReviewQueue,
  getEligibleVerifiers,
} from "../../../../features/verification/verification-data";
import { getSession } from "../../../../lib/auth";
import { getTranslations } from "next-intl/server";

export default async function AdminVerificationPage({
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
  const [queueResult, session] = await Promise.all([
    getAdminReviewQueue(),
    getSession(),
  ]);
  const queue = queueResult.inspections;
  const eligibleByInspection = new Map(
    await Promise.all(
      queue
        .filter((inspection) => inspection.status === "DRAFT")
        .map(
          async (inspection) =>
            [inspection.id, await getEligibleVerifiers(inspection.id)] as const,
        ),
    ),
  );
  return (
    <div className="portal-card">
      <p className="eyebrow">{t("verificationEyebrow")}</p>
      <h2>{t("verificationTitle")}</h2>
      <p className="form-help">{t("verificationDescription")}</p>
      {queueResult.unavailable ? (
        <p className="form-error">{t("verificationUnavailable")}</p>
      ) : queue.length ? (
        <AdminReviewQueue
          awaitingLabel={t("awaitingAssignment")}
          readyLabel={t("readyForReview")}
          items={queue.map((inspection) => ({
            ...inspection,
            categoryLabel:
              inspection.property?.category &&
              categoryT.has(inspection.property.category.toLowerCase())
                ? categoryT(inspection.property.category.toLowerCase())
                : t("verificationEyebrow"),
            eligibleVerifiers: eligibleByInspection.get(inspection.id) ?? [],
          }))}
        />
      ) : (
        <p className="form-help">{t("emptyVerification")}</p>
      )}
    </div>
  );
}
