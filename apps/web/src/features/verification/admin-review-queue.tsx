"use client";

import { useState } from "react";
import { AdminReviewActions, EligibleVerifier } from "./admin-review-actions";
import { VerificationInspection } from "./verification-data";

export type AdminReviewQueueItem = VerificationInspection & {
  categoryLabel: string;
  eligibleVerifiers: EligibleVerifier[];
};

export function AdminReviewQueue({
  items,
  awaitingLabel,
  readyLabel,
  emptyLabel,
  unavailable = false,
  unavailableLabel,
}: {
  items: AdminReviewQueueItem[];
  awaitingLabel: string;
  readyLabel: string;
  emptyLabel: string;
  unavailable?: boolean;
  unavailableLabel: string;
}) {
  const [resultMessage, setResultMessage] = useState("");

  return (
    <>
      {resultMessage ? (
        <p className="form-success" role="status" aria-live="polite">
          {resultMessage}
        </p>
      ) : null}
      {unavailable ? (
        <p className="form-error" role="alert">
          {unavailableLabel}
        </p>
      ) : items.length ? (
        <div className="property-list">
          {items.map((inspection) => (
            <article className="property-list-item" key={inspection.id}>
              <div>
                <p className="eyebrow">
                  {inspection.status === "DRAFT" ? awaitingLabel : readyLabel}
                </p>
                <h3>{inspection.property?.title ?? inspection.id}</h3>
                <p className="form-help">{inspection.categoryLabel}</p>
              </div>
              <AdminReviewActions
                inspectionId={inspection.id}
                status={inspection.status}
                verifierId={inspection.verifierId}
                eligibleVerifiers={inspection.eligibleVerifiers}
                onSuccess={setResultMessage}
              />
            </article>
          ))}
        </div>
      ) : (
        <p className="form-help">{emptyLabel}</p>
      )}
    </>
  );
}
