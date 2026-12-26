"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "../../components/ui/dialog";
import { readActionError } from "../../lib/action-errors";
import { Select } from "../../components/ui/select";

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

export function isDirectApprovalResult(value: unknown): value is {
  inspectionStatus: "APPROVED";
  propertyStatus: "VERIFIED";
} {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return result.inspectionStatus === "APPROVED" && result.propertyStatus === "VERIFIED";
}

export function AdminReviewActions({
  inspectionId,
  status = "READY_FOR_REVIEW",
  verifierId,
  eligibleVerifiers = [],
  onSuccess,
}: {
  inspectionId: string;
  status?: string;
  verifierId?: string | null;
  eligibleVerifiers?: EligibleVerifier[];
  onSuccess?: (message: string) => void;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"success" | "error" | "info">("info");
  const [selectedVerifierId, setSelectedVerifierId] = useState(verifierId ?? "");
  const [assignedVerifierId, setAssignedVerifierId] = useState(verifierId ?? "");
  const [busy, setBusy] = useState(false);
  const [directReason, setDirectReason] = useState("");
  const [directApprovalOpen, setDirectApprovalOpen] = useState(false);
  const directApprovalTriggerRef = useRef<HTMLButtonElement>(null);
  const t = useTranslations("portal.reviewActions");

  function showMessage(nextMessage: string, kind: "success" | "error" | "info") {
    setMessage(nextMessage);
    setMessageKind(kind);
  }

  function renderMessage() {
    if (!message) return null;
    return (
      <span
        className={messageKind === "error" ? "form-error" : messageKind === "success" ? "form-success" : "form-help"}
        role={messageKind === "error" ? "alert" : "status"}
        aria-live="polite"
      >
        {message}
      </span>
    );
  }

  async function assign() {
    if (!selectedVerifierId) return;
    setBusy(true);
    showMessage(t("saving"), "info");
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
        throw new Error(await readActionError(response, response.status === 401 || response.status === 403 ? t("unauthorized") : t("failed")));
      }
      setAssignedVerifierId(selectedVerifierId);
      showMessage(t("assigned"), "success");
      router.refresh();
    } catch (error) {
      showMessage(error instanceof Error ? error.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function review(decision: "APPROVED" | "REJECTED") {
    if (status !== "READY_FOR_REVIEW") return;
    setBusy(true);
    showMessage(t("saving"), "info");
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
        throw new Error(await readActionError(response, response.status === 401 || response.status === 403 ? t("unauthorized") : t("failed")));
      }
      showMessage(decision === "APPROVED" ? t("approved") : t("rejected"), "success");
      router.refresh();
    } catch (error) {
      showMessage(error instanceof Error ? error.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function directApprove() {
    const reason = directReason.trim();
    if (!canSubmitDirectApproval(reason, busy, status)) return;
    setDirectApprovalOpen(false);
    setBusy(true);
    showMessage(t("saving"), "info");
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
        throw new Error(await readActionError(response, response.status === 401 || response.status === 403 ? t("unauthorized") : t("directApprovalFailed")));
      }
      const result = await response.json().catch(() => null);
      if (!isDirectApprovalResult(result)) {
        throw new Error(t("approvalUnconfirmed"));
      }
      const confirmation = t("directApproved");
      if (onSuccess) onSuccess(confirmation);
      else showMessage(confirmation, "success");
      router.refresh();
    } catch (error) {
      showMessage(error instanceof Error ? error.message : t("directApprovalFailed"), "error");
    } finally {
      setBusy(false);
    }
  }

  if (status === "DRAFT") {
    const assigned = eligibleVerifiers.find((verifier) => verifier.id === assignedVerifierId);
    return (
      <div className="actions">
        <label htmlFor={`verifier-${inspectionId}`}>{t("verifierLabel")}</label>
        <Select
          id={`verifier-${inspectionId}`}
          value={selectedVerifierId}
          disabled={busy || eligibleVerifiers.length === 0}
          ariaLabel={t("verifierLabel")}
          options={[{ value: "", label: t("selectVerifier") }, ...eligibleVerifiers.map((verifier) => ({ value: verifier.id, label: verifier.name }))]}
          onChange={setSelectedVerifierId}
        />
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
        {renderMessage()}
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
      {renderMessage()}
    </div>
  );
}
