"use client";

import { ModeSwitch } from "./mode-switch";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Select } from "../../components/ui/select";

export type SearchFilterValues = { country?: string; city?: string; category?: string; minPrice?: string; maxPrice?: string; mode?: string };

export function Filters({ locale, values }: { locale: string; values: SearchFilterValues }) {
  const t = useTranslations("search.filters");
  const [country, setCountry] = useState(values.country ?? "");
  const [category, setCategory] = useState(values.category ?? "");
  return (
    <form className="search-filters" action={`/${locale}/search`} method="get" aria-label={t("ariaLabel")}>
      <label>{t("country")}<Select name="country" value={country} onChange={setCountry} ariaLabel={t("country")} options={[{ value: "", label: t("everyCountry") }, { value: "KE", label: t("kenya") }, { value: "UG", label: t("uganda") }]} /></label>
      <label>{t("city")}<input name="city" defaultValue={values.city ?? ""} placeholder={t("cityPlaceholder")} /></label>
      <label>{t("category")}<Select name="category" value={category} onChange={setCategory} ariaLabel={t("category")} options={[{ value: "", label: t("everyCategory") }, { value: "residential", label: t("residential") }, { value: "land", label: t("land") }, { value: "commercial", label: t("commercial") }]} /></label>
      <label>{t("minimumPrice")}<input name="minPrice" inputMode="decimal" type="number" min="0" defaultValue={values.minPrice ?? ""} /></label>
      <label>{t("maximumPrice")}<input name="maxPrice" inputMode="decimal" type="number" min="0" defaultValue={values.maxPrice ?? ""} /></label>
      <ModeSwitch value={values.mode} />
      <button className="button primary" type="submit">{t("apply")}</button>
    </form>
  );
}
