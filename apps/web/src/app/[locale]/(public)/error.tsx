"use client";

import { useTranslations } from "next-intl";

export default function PublicError({ reset }: { reset: () => void }) {
  const t = useTranslations("discoveryFeedback");
  return <section className="portal-card" role="alert">
    <h1>{t("unavailable")}</h1><p>{t("description")}</p>
    <button type="button" className="button primary" onClick={reset}>{t("retry")}</button>
  </section>;
}
