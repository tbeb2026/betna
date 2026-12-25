"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "../../components/ui/dialog";

export type EligibleVerifier = {
  id: string;
  name: string;
  email?: string | null;
};

export function canAssignInspection(
  status: string,
  eligibleVerifiers: EligibleVerifier[],
) {
  return status === "DRAFT" && eligibleVerifiers.length > 0;
}

export function canSubmitDirectApproval(
  reason: string,
  busy: boolean,
  status: string,
) {
  return status === "DRAFT" && !busy && Boolean(reason.trim());
}

export function assignmentPath(inspectionId: string) {
  return `/verification/inspections/${encodeURIComponent(inspectionId)}/assign`;
}

export function directApprovalPath(inspectionId: string) {
  return `/verification/inspections/${encodeURIComponent(inspectionId)}/direct-approve`;
}

export function AdminReviewActions({
  inspectionId,
  status = "READY_FOR_REVIEW",
  verifierId,
  eligibleVerifiers = [],
}: {
  inspectionId: string;
  status?: string;
  verifierId?: string | null;
  eligibleVerifiers?: EligibleVerifier[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [selectedVerifierId, setSelectedVerifierId] = useState(verifierId ?? "");
  const [assignedVerifierId, setAssignedVerifierId] = useState(verifierId ?? "");
  const [busy, setBusy] = useState(false);
  const [directReason, setDirectReason] = useState("");
  const [directApprovalOpen, setDirectApprovalOpen] = useState(false);
  const directApprovalTriggerRef = useRef<HTMLButtonElement>(null);
  const t = useTranslations("portal.reviewActions");

  async function assign() {
    if (!selectedVerifierId) return;
    setBusy(true);
    setMessage(t("saving"));
    try {
      const response = await fetch(`/api/bff${assignmentPath(inspectionId)}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ verifierId: selectedVerifierId }),
      });
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? t("unauthorized")
            : t("failed"),
        );
      }
      setAssignedVerifierId(selectedVerifierId);
      setMessage(t("assigned"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  async function review(decision: "APPROVED" | "REJECTED") {
    if (status !== "READY_FOR_REVIEW") return;
    setBusy(true);
    setMessage(t("saving"));
    try {
      const response = await fetch(
        `/api/bff/verification/inspections/${encodeURIComponent(inspectionId)}/review`,
        {
          method: "PATCH",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ decision }),
        },
      );
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? t("unauthorized")
            : t("failed"),
        );
      }
      setMessage(decision === "APPROVED" ? t("approved") : t("rejected"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  async function directApprove() {
    const reason = directReason.trim();
    if (!canSubmitDirectApproval(reason, busy, status)) return;
    setDirectApprovalOpen(false);
    setBusy(true);
    setMessage(t("saving"));
    try {
      const response = await fetch(`/api/bff${directApprovalPath(inspectionId)}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason }),
      });
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? t("unauthorized")
            : t("failed"),
        );
      }
      setMessage(t("directApproved"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  if (status === "DRAFT") {
    const assigned = eligibleVerifiers.find((verifier) => verifier.id === assignedVerifierId);
    return (
      <div className="actions">
        <label htmlFor={`verifier-${inspectionId}`}>{t("verifierLabel")}</label>
        <select
          id={`verifier-${inspectionId}`}
          value={selectedVerifierId}
          disabled={busy || eligibleVerifiers.length === 0}
          onChange={(event) => setSelectedVerifierId(event.target.value)}
        >
          <option value="">{t("selectVerifier")}</option>
          {eligibleVerifiers.map((verifier) => (
            <option key={verifier.id} value={verifier.id}>
              {verifier.name}
            </option>
          ))}
        </select>
        <button
          className="button primary"
          type="button"
          disabled={busy || !canAssignInspection(status, eligibleVerifiers) || !selectedVerifierId}
          onClick={() => void assign()}
        >
          {busy ? t("saving") : assigned ? t("reassign") : t("assign")}
        </button>
        {eligibleVerifiers.length === 0 ? (
          <span className="form-help">{t("noEligibleVerifiers")}</span>
        ) : null}
        {assigned ? <span className="form-help">{t("assignedTo", { name: assigned.name })}</span> : null}
        <div className="admin-direct-approval">
          <div>
            <strong>{t("directReasonLabel")}</strong>
            <p className="form-help">{t("directApprovalDescription")}</p>
          </div>
          <button
            ref={directApprovalTriggerRef}
            className="button secondary"
            type="button"
            disabled={busy}
            onClick={() => setDirectApprovalOpen(true)}
          >
            {t("directApprove")}
          </button>
        </div>
        <span className="form-help" role="status" aria-live="polite">{message}</span>
        <ConfirmDialog
          open={directApprovalOpen}
          title={t("directApprovalTitle")}
          description={t("directApprovalConfirm")}
          cancelLabel={t("directApprovalCancel")}
          confirmLabel={t("directApprovalConfirmButton")}
          closeLabel={t("closeDialog")}
          busyLabel={t("saving")}
          busy={busy}
          confirmDisabled={!directReason.trim()}
          onClose={() => setDirectApprovalOpen(false)}
          onConfirm={() => void directApprove()}
          restoreFocusRef={directApprovalTriggerRef}
        >
          <label htmlFor={`direct-reason-${inspectionId}`}>{t("directReasonLabel")}</label>
          <textarea
            id={`direct-reason-${inspectionId}`}
            value={directReason}
            maxLength={4000}
            disabled={busy}
            placeholder={t("directReasonPlaceholder")}
            onChange={(event) => setDirectReason(event.target.value)}
            required
            data-dialog-autofocus
          />
          {!directReason.trim() ? <span className="form-error">{t("directReasonRequired")}</span> : null}
        </ConfirmDialog>
      </div>
    );
  }

  if (status !== "READY_FOR_REVIEW") return null;

  return (
    <div className="actions">
      <button className="button primary" type="button" disabled={busy} onClick={() => void review("APPROVED")}>
        {t("approve")}
      </button>
      <button className="button secondary" type="button" disabled={busy} onClick={() => void review("REJECTED")}>
        {t("reject")}
      </button>
      <span className="form-help" role="status" aria-live="polite">{message}</span>
    </div>
  );
}
