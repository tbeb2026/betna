"use client";

import { FormEvent, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { getApiBaseUrl } from "../../lib/api-client";
import { readActionError } from "../../lib/action-errors";
import { Select } from "../../components/ui/select";

export function GuestInquiryForm({
  propertyId,
  offeringId,
  defaultMode = "SHORT_STAY",
  offerings,
  onModeChange,
}: {
  propertyId: string;
  offeringId?: string;
  defaultMode?: "SHORT_STAY" | "LONG_TERM";
  offerings?: Array<{ id?: string; mode: string }>;
  onModeChange?: (mode: "SHORT_STAY" | "LONG_TERM") => void;
}) {
  const t = useTranslations("publicInquiry");
  const locale = useLocale();
  const [status, setStatus] = useState("");
  const [reference, setReference] = useState("");
  const [selectedMode, setMode] = useState(defaultMode);
  const mode = onModeChange ? defaultMode : selectedMode;
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const element = event.currentTarget;
    setReference("");
    setStatus(t("sending"));
    const form = new FormData(element);
    const payload = {
      propertyId,
      offeringId: offerings?.find((offering) => offering.mode === mode)?.id ?? offeringId,
      mode,
      name: form.get("name"),
      email: form.get("email"),
      phone: form.get("phone"),
      message: form.get("message"),
      startDate: form.get("startDate") || undefined,
      endDate: form.get("endDate") || undefined,
      guests: form.get("guests") ? Number(form.get("guests")) : undefined,
      locale,
      honeypot: form.get("website") || undefined,
    };
    try {
      const response = await fetch(`${getApiBaseUrl()}/public/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(await readActionError(response, t("sendFailed")));
      const body = await response.json().catch(() => ({}));
      setReference(body.inquiry?.reference ?? "");
      setStatus(body.reviewExpectation ?? t("sent"));
      element.reset();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("sendFailed"));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="portal-card inquiry-form" onSubmit={submit} aria-labelledby="guest-inquiry-title">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h2 id="guest-inquiry-title">{t("title")}</h2>
      <p className="form-help">{t("description")}</p>
      <div className="form-grid">
        <label>{t("name")}<input name="name" required autoComplete="name" /></label>
        <label>{t("email")}<input name="email" type="email" required autoComplete="email" /></label>
        <label>{t("phone")}<input name="phone" required autoComplete="tel" /></label>
        <label>{t("mode")}<Select name="mode" value={mode} ariaLabel={t("mode")} disabled={busy} onChange={(value) => { const next = value as typeof mode; setMode(next); onModeChange?.(next); }} options={[...((!offerings || offerings.some((item) => item.mode === "SHORT_STAY")) ? [{ value: "SHORT_STAY", label: t("shortStay") }] : []), ...((!offerings || offerings.some((item) => item.mode === "LONG_TERM")) ? [{ value: "LONG_TERM", label: t("longTerm") }] : [])]} /></label>
        <label>{t("startDate")}<input name="startDate" type="date" /></label>
        {mode === "SHORT_STAY" ? <><label>{t("endDate")}<input name="endDate" type="date" /></label>
        <label>{t("guests")}<input name="guests" type="number" min="1" max="100" /></label></> : null}
        <label className="honeypot" aria-hidden="true">{t("website")}<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label>{t("message")}<textarea name="message" required rows={4} placeholder={t("messagePlaceholder")} /></label>
      <button className="button primary" type="submit" disabled={busy}>{busy ? t("sending") : t("submit")}</button>
      <p className="form-help" role="status" aria-live="polite">{reference ? `${t("reference", { reference })} ` : ""}{status}</p>
    </form>
  );
}
