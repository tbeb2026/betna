"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "../../i18n/navigation";
import {
  canSubmitOwnerProperty,
  ownerPropertySubmitPath,
} from "./owner-property-actions-utils";

export {
  canSubmitOwnerProperty,
  ownerPropertySubmitPath,
} from "./owner-property-actions-utils";

type OwnerPropertyActionsProps = {
  propertyId: string;
  status: string;
};

export function OwnerPropertyActions({
  propertyId,
  status,
}: OwnerPropertyActionsProps) {
  const router = useRouter();
  const t = useTranslations("portal.ownerListings");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (["REJECTED", "FRAUD_REVIEW"].includes(status)) return null;

  const editLabel =
    status === "DRAFT"
      ? t("editDraft")
      : status === "PAUSED"
        ? t("renewListing")
        : t("requestEdit");

  async function submit() {
    if (!canSubmitOwnerProperty(status) || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/bff${ownerPropertySubmitPath(propertyId)}`,
        {
          method: "POST",
          headers: { Accept: "application/json" },
        },
      );
      const body = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!response.ok) throw new Error(body?.message || t("submitFailed"));
      setMessage(t("submitted"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("submitFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="property-card-actions">
      <Link
        className="button secondary"
        href={`/owner/properties/${propertyId}/edit`}
      >
        {editLabel}
      </Link>
      {canSubmitOwnerProperty(status) ? (
        <button
          className="button primary"
          type="button"
          disabled={busy}
          onClick={() => void submit()}
        >
          {busy ? t("submitting") : t("submitForReview")}
        </button>
      ) : null}
      {message ? (
        <span className="form-help" role="status" aria-live="polite">
          {message}
        </span>
      ) : null}
    </div>
  );
}
