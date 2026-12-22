"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PropertyOfferings } from "./property-offerings";
import type { PublicProperty } from "./property-card";
import { GuestInquiryForm } from "../inquiries/guest-inquiry-form";

export function PropertyRentalPanel({ property }: { property: Pick<PublicProperty, "id" | "offerings"> }) {
  const t = useTranslations("publicProperty");
  const [mode, setMode] = useState<"SHORT_STAY" | "LONG_TERM">(property.offerings[0]?.mode === "LONG_TERM" ? "LONG_TERM" : "SHORT_STAY");
  return <>
    <section aria-labelledby="property-offerings"><h2 id="property-offerings">{t("rentalOptions")}</h2>
      <PropertyOfferings offerings={property.offerings} mode={mode} onModeChange={(next) => setMode(next === "LONG_TERM" ? "LONG_TERM" : "SHORT_STAY")} />
    </section>
    <GuestInquiryForm propertyId={property.id} offerings={property.offerings} defaultMode={mode} onModeChange={setMode} />
  </>;
}
